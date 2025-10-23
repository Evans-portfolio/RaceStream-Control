// socketHandlers.js - Handles all Socket.IO events for real-time functionality

const config = require('../config/config');
const { getInstance: getRaceState } = require('../models/RaceState');
const PersistenceManager = require('./persistence');

let io = null;
let timerBroadcastInterval = null;
let onRaceStateChangeCallback = null; // Callback for race state changes

// Helper function to save state after important changes
function saveState() {
    const raceState = getRaceState();
    const state = raceState.serialize();
    PersistenceManager.save(state);
}

// Helper function to notify about race state changes
function notifyRaceStateChange() {
    if (onRaceStateChangeCallback) {
        onRaceStateChangeCallback();
    }
}

// Set callback for race state changes (used by server for smart auto-save)
function setRaceStateChangeCallback(callback) {
    onRaceStateChangeCallback = callback;
}

// Initialize Socket.IO handlers
function init(socketIO) {
    io = socketIO;
    
    io.on('connection', (socket) => {
        console.log(`Client connected: ${socket.id}`);
        
        // Track authentication status
        socket.isAuthenticated = false;
        socket.userRole = null;
        socket.currentRoom = null;
        socket.editingRaceId = null; // Track which race this socket is editing

        // Authentication handlers
        socket.on('authenticate', handleAuthentication);
        
        // Room management
        socket.on('join-room', handleJoinRoom);
        socket.on('leave-room', handleLeaveRoom);
        
        // Race management events (authenticated only)
        socket.on('create-race', handleCreateRace);
        socket.on('delete-race', handleDeleteRace);
        socket.on('start-race', handleStartRace);
        socket.on('end-race', handleEndRace);
        socket.on('set-race-mode', handleSetRaceMode);
        socket.on('record-lap', handleRecordLap);
        
        // Edit race events
        socket.on('start-edit-race', handleStartEditRace);
        socket.on('update-race-name', handleUpdateRaceName);
        socket.on('update-race-driver', handleUpdateRaceDriver);
        socket.on('add-race-driver', handleAddRaceDriver);
        socket.on('remove-race-driver', handleRemoveRaceDriver);
        socket.on('save-race-edit', handleSaveRaceEdit);
        socket.on('cancel-race-edit', handleCancelRaceEdit);
        
        // Data requests
        socket.on('get-race-state', handleGetRaceState);
        socket.on('get-system-info', handleGetSystemInfo);
        
        // Disconnect handling
        socket.on('disconnect', handleDisconnect);
        
        // Error handling
        socket.on('error', (error) => {
            console.error(`Socket error from ${socket.id}:`, error);
        });
    });

    // Start timer broadcast
    startTimerBroadcast();
    
    console.log('Socket.IO handlers initialized');
}

// Authentication handler
function handleAuthentication(data) {
    const socket = this;
    
    try {
        const { interface: interfaceName, accessKey } = data;
        
        if (!interfaceName || !accessKey) {
            socket.emit('auth-failure', { message: 'Interface and access key required' });
            return;
        }
        
        // Check access key based on interface
        let isValidKey = false;
        let userRole = null;
        
        switch (interfaceName) {
            case 'front-desk':
                isValidKey = accessKey === config.ACCESS_KEYS.RECEPTIONIST;
                userRole = 'receptionist';
                break;
            case 'race-control':
                isValidKey = accessKey === config.ACCESS_KEYS.SAFETY;
                userRole = 'safety-official';
                break;
            case 'lap-line-tracker':
                isValidKey = accessKey === config.ACCESS_KEYS.OBSERVER;
                userRole = 'observer';
                break;
            default:
                socket.emit('auth-failure', { message: 'Invalid interface' });
                return;
        }
        
        if (isValidKey) {
            socket.isAuthenticated = true;
            socket.userRole = userRole;
            socket.interfaceName = interfaceName;
            
            console.log(`Authentication successful: ${socket.id} as ${userRole}`);
            socket.emit('auth-success', { role: userRole });
        } else {
            console.log(`Authentication failed: ${socket.id} for ${interfaceName}`);
            // Server waits 500ms before responding to incorrect access key
            setTimeout(() => {
                socket.emit('auth-failure', { message: 'Invalid access key' });
            }, config.AUTH_DELAY_MS);
        }
    } catch (error) {
        console.error('Authentication error:', error);
        socket.emit('auth-failure', { message: 'Authentication error' });
    }
}

// Room management
function handleJoinRoom(roomName) {
    const socket = this;
    
    try {
        // Leave current room if any
        if (socket.currentRoom) {
            socket.leave(socket.currentRoom);
        }
        
        // Join new room
        socket.join(roomName);
        socket.currentRoom = roomName;
        
        console.log(`${socket.id} joined room: ${roomName}`);
        
        // Send initial state to the new client
        const raceState = getRaceState();
        socket.emit('race-state-update', raceState.getState());
        
    } catch (error) {
        console.error('Join room error:', error);
        socket.emit('error', { message: 'Failed to join room' });
    }
}

function handleLeaveRoom(roomName) {
    const socket = this;
    
    try {
        socket.leave(roomName);
        if (socket.currentRoom === roomName) {
            socket.currentRoom = null;
        }
        console.log(`${socket.id} left room: ${roomName}`);
    } catch (error) {
        console.error('Leave room error:', error);
    }
}

// Race management handlers
function handleCreateRace(data) {
    const socket = this;
    
    try {
        // Check authentication
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }
        
        const raceState = getRaceState();
        const newRace = raceState.createRace(data);
        
        // Save state after creating race
        saveState();
        
        // Broadcast state update to all clients
        broadcastRaceStateUpdate();
        
        socket.emit('race-created', { race: newRace.toJSON() });
        console.log(`Race created by ${socket.id}: ${newRace.name}`);
        
    } catch (error) {
        console.error('Create race error:', error);
        socket.emit('error', { message: error.message || 'Failed to create race' });
    }
}

function handleDeleteRace(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }
        
        const raceState = getRaceState();
        raceState.deleteRace(data.raceId);
        
        // Save state after deleting race
        saveState();
        
        broadcastRaceStateUpdate();
        
        socket.emit('race-deleted', { raceId: data.raceId });
        console.log(`Race deleted by ${socket.id}: ${data.raceId}`);
        
    } catch (error) {
        console.error('Delete race error:', error);
        socket.emit('error', { message: error.message || 'Failed to delete race' });
    }
}

function handleStartRace() {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'safety-official') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }
        
        const raceState = getRaceState();
        const startedRace = raceState.startRace();
        
        // Mark race as started
        startedRace.start();
        
        // Save state after starting race
        saveState();
        
        // Notify about race state change (triggers smart auto-save)
        notifyRaceStateChange();
        
        broadcastRaceStateUpdate();
        
        // Broadcast specific race started event
        io.emit('race-started', { race: startedRace.toJSON() });
        
        console.log(`Race started by ${socket.id}: ${startedRace.name}`);
        
    } catch (error) {
        console.error('Start race error:', error);
        socket.emit('error', { message: error.message || 'Failed to start race' });
    }
}

function handleEndRace() {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'safety-official') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }
        
        const raceState = getRaceState();
        
        // Verify race is in finish mode
        if (raceState.mode !== config.RACE_MODES.FINISH) {
            socket.emit('error', { message: 'Can only end race in finish mode' });
            return;
        }
        
        // FIRST: Change race mode to DANGER (red flag)
        // This signals that the track is safe and staff can work on it
        console.log('Changing race mode to DANGER before ending session');
        const previousMode = raceState.mode;
        raceState.mode = config.RACE_MODES.DANGER;
        
        // Broadcast mode change to all clients
        io.to('race-flags').emit('mode-changed', { mode: config.RACE_MODES.DANGER });
        io.to('race-control').emit('mode-changed', { mode: config.RACE_MODES.DANGER });
        io.to('leader-board').emit('mode-changed', { mode: config.RACE_MODES.DANGER });
        io.to('lap-line-tracker').emit('mode-changed', { mode: config.RACE_MODES.DANGER });
        io.to('next-race').emit('mode-changed', { mode: config.RACE_MODES.DANGER });
        io.to('race-countdown').emit('mode-changed', { mode: config.RACE_MODES.DANGER });
        
        console.log(`Race mode changed: ${previousMode} â†’ ${config.RACE_MODES.DANGER}`);
        
        // Check if this was an auto-finished race
        const autoFinished = raceState._autoFinished || false;
        
        // THEN: End the race session (mode stays DANGER)
        const result = raceState.endRace(autoFinished);
        
        // Reset auto-finish flag
        raceState._autoFinished = false;
        
        const endedRace = result.race;
        
        // Mark race as ended
        endedRace.end();
        
        // Save state after ending race
        saveState();
        
        // Notify about race state change (triggers smart auto-save)
        notifyRaceStateChange();
        
        broadcastRaceStateUpdate();
        
        // Broadcast specific race ended event with autoFinished flag
        io.emit('race-ended', { 
            race: endedRace.toJSON(), 
            autoFinished: result.autoFinished 
        });
        
        console.log(`Race ended by ${socket.id}: ${endedRace.name}${result.autoFinished ? ' (auto-finished)' : ''}`);
        
    } catch (error) {
        console.error('End race error:', error);
        socket.emit('error', { message: error.message || 'Failed to end race' });
    }
}

function handleSetRaceMode(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'safety-official') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }
        
        const raceState = getRaceState();
        const result = raceState.setRaceMode(data.mode);
        
        // If mode didn't actually change (duplicate request), skip broadcasting
        if (result.oldMode === result.newMode) {
            console.log(`Race mode already set to ${result.newMode} by ${socket.id}, ignoring duplicate request`);
            return;
        }
        
        // Save state after mode change
        saveState();
        
        broadcastRaceStateUpdate();
        
        // Broadcast specific mode change event
        io.emit('race-mode-changed', { 
            mode: data.mode, 
            oldMode: result.oldMode,
            newMode: result.newMode
        });
        
        socket.emit('mode-changed', { mode: data.mode });
        
        console.log(`Race mode changed by ${socket.id}: ${result.oldMode} â†’ ${result.newMode}`);
        
    } catch (error) {
        console.error('Set race mode error:', error);
        socket.emit('error', { message: error.message || 'Failed to change race mode' });
    }
}

function handleRecordLap(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'observer') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }
        
        const raceState = getRaceState();
        const lapResult = raceState.recordLap(data.carNumber);
        
        // Save state after recording lap (important timing data)
        saveState();
        
        broadcastRaceStateUpdate();
        
        // Send confirmation back to the observer
        socket.emit('lap-recorded', {
            carNumber: data.carNumber,
            lapTime: lapResult.lapTime,
            driver: lapResult.driver.toJSON()
        });
        
        // Broadcast lap recorded event to leaderboards
        io.to(config.SOCKET_ROOMS.LEADER_BOARD).emit('lap-updated', {
            carNumber: data.carNumber,
            lapTime: lapResult.lapTime,
            driver: lapResult.driver.toJSON()
        });
        
        console.log(`Lap recorded by ${socket.id}: Car ${data.carNumber}, Time: ${lapResult.lapTime}ms`);
        
    } catch (error) {
        console.error('Record lap error:', error);
        socket.emit('error', { message: error.message || 'Failed to record lap' });
    }
}

function handleGetRaceState() {
    const socket = this;
    
    try {
        const raceState = getRaceState();
        socket.emit('race-state-update', raceState.getState());
    } catch (error) {
        console.error('Get race state error:', error);
        socket.emit('error', { message: 'Failed to get race state' });
    }
}

function handleDisconnect() {
    const socket = this;
    console.log(`Client disconnected: ${socket.id}`);
    
    // Auto-cancel race editing if this socket was editing a race
    if (socket.editingRaceId) {
        try {
            const raceState = getRaceState();
            const race = raceState.getRaceById(socket.editingRaceId);
            
            if (race && race.isEditing) {
                race.stopEditing();
                saveState(); // Save state after auto-canceling edit
                broadcastRaceStateUpdate();
                console.log(`ðŸ”„ Auto-cancelled race edit for "${race.name}" due to disconnect (${socket.id})`);
            }
        } catch (error) {
            console.error('Error auto-canceling race edit on disconnect:', error);
        }
    }
    
    if (socket.currentRoom) {
        socket.leave(socket.currentRoom);
    }
}

// Broadcast race state to all connected clients
function broadcastRaceStateUpdate() {
    try {
        const raceState = getRaceState();
        const stateData = raceState.getState();
        
        // Broadcast to all clients
        io.emit('race-state-update', stateData);
        
    } catch (error) {
        console.error('Broadcast state update error:', error);
    }
}

// Timer broadcast system
function startTimerBroadcast() {
    // Clear any existing interval
    if (timerBroadcastInterval) {
        clearInterval(timerBroadcastInterval);
    }
    
    // Broadcast timer updates every second
    timerBroadcastInterval = setInterval(() => {
        try {
            const raceState = getRaceState();
            const timer = raceState.updateTimer();
            
            if (timer && timer.remainingTime !== undefined) {
                // Broadcast timer update to all clients
                io.emit('timer-update', {
                    remainingTime: timer.remainingTime,
                    startTime: timer.startTime,
                    durationMs: timer.durationMs
                });
                
                // If mode changed (auto-finish), broadcast mode change event
                // Only broadcast once by checking _autoFinishBroadcasted flag
                if (timer.modeChanged && !raceState._autoFinishBroadcasted) {
                    console.log('Auto-finish detected - broadcasting mode change event');
                    
                    // Mark as broadcasted to prevent duplicate broadcasts
                    raceState._autoFinishBroadcasted = true;
                    
                    // Broadcast race state update
                    broadcastRaceStateUpdate();
                    
                    // Broadcast specific mode change event
                    io.emit('race-mode-changed', { 
                        mode: timer.newMode, 
                        oldMode: timer.oldMode,
                        newMode: timer.newMode,
                        autoFinish: true
                    });
                    
                    // Notify race control specifically
                    io.emit('mode-changed', { mode: timer.newMode });
                    
                    console.log(`Auto-finish mode change broadcast: ${timer.oldMode} â†’ ${timer.newMode}`);
                }
            }
        } catch (error) {
            console.error('Timer broadcast error:', error);
        }
    }, 1000);
    
    console.log('Timer broadcast started');
}

function stopTimerBroadcast() {
    if (timerBroadcastInterval) {
        clearInterval(timerBroadcastInterval);
        timerBroadcastInterval = null;
    }
    console.log('Timer broadcast stopped');
}

// Utility functions for specific room broadcasts
function broadcastToPublicDisplays(event, data) {
    const publicRooms = [
        config.SOCKET_ROOMS.LEADER_BOARD,
        config.SOCKET_ROOMS.NEXT_RACE,
        config.SOCKET_ROOMS.RACE_COUNTDOWN,
        config.SOCKET_ROOMS.RACE_FLAGS
    ];
    
    publicRooms.forEach(room => {
        io.to(room).emit(event, data);
    });
}

function broadcastToEmployeeInterfaces(event, data) {
    const employeeRooms = [
        config.SOCKET_ROOMS.FRONT_DESK,
        config.SOCKET_ROOMS.RACE_CONTROL,
        config.SOCKET_ROOMS.LAP_TRACKER
    ];
    
    employeeRooms.forEach(room => {
        io.to(room).emit(event, data);
    });
}

// Edit race handlers
function handleStartEditRace(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (race.startedAt) {
            socket.emit('error', { message: 'Cannot edit a race that has already started' });
            return;
        }

        race.startEditing();
        
        // Track that this socket is editing this race
        socket.editingRaceId = race.id;
        
        broadcastRaceStateUpdate();
        
        socket.emit('edit-race-started', { raceId: race.id, race: race.toJSON() });
        console.log(`Edit started for race: ${race.name} by ${socket.id}`);
        
    } catch (error) {
        console.error('Start edit race error:', error);
        socket.emit('error', { message: error.message || 'Failed to start editing race' });
    }
}

function handleUpdateRaceName(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (!race.isEditing) {
            socket.emit('error', { message: 'Race is not in edit mode' });
            return;
        }

        race.updateName(data.newName);
        broadcastRaceStateUpdate();
        
        socket.emit('race-name-updated', { raceId: race.id, newName: data.newName });
        console.log(`Race name updated: ${race.id} -> "${data.newName}"`);
        
    } catch (error) {
        console.error('Update race name error:', error);
        socket.emit('error', { message: error.message || 'Failed to update race name' });
    }
}

function handleUpdateRaceDriver(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (!race.isEditing) {
            socket.emit('error', { message: 'Race is not in edit mode' });
            return;
        }

        race.updateDriver(data.carNumber, data.newName);
        broadcastRaceStateUpdate();
        
        socket.emit('driver-updated', { raceId: race.id, carNumber: data.carNumber, newName: data.newName });
        console.log(`Driver updated in race ${race.name}: Car #${data.carNumber} -> ${data.newName}`);
        
    } catch (error) {
        console.error('Update driver error:', error);
        socket.emit('error', { message: error.message || 'Failed to update driver' });
    }
}

function handleAddRaceDriver(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (!race.isEditing) {
            socket.emit('error', { message: 'Race is not in edit mode' });
            return;
        }

        const driver = race.addDriver({ name: data.name, carNumber: data.carNumber });
        broadcastRaceStateUpdate();
        
        socket.emit('driver-added-to-race', { raceId: race.id, driver: driver.toJSON() });
        console.log(`Driver added to race ${race.name}: ${driver.name} (Car #${driver.carNumber})`);
        
    } catch (error) {
        console.error('Add driver to race error:', error);
        socket.emit('error', { message: error.message || 'Failed to add driver' });
    }
}

function handleRemoveRaceDriver(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (!race.isEditing) {
            socket.emit('error', { message: 'Race is not in edit mode' });
            return;
        }

        race.removeDriver(data.carNumber);
        broadcastRaceStateUpdate();
        
        socket.emit('driver-removed-from-race', { raceId: race.id, carNumber: data.carNumber });
        console.log(`Driver removed from race ${race.name}: Car #${data.carNumber}`);
        
    } catch (error) {
        console.error('Remove driver from race error:', error);
        socket.emit('error', { message: error.message || 'Failed to remove driver' });
    }
}

function handleSaveRaceEdit(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (!race.isEditing) {
            socket.emit('error', { message: 'Race is not in edit mode' });
            return;
        }

        race.stopEditing();
        
        // Clear editing tracking
        socket.editingRaceId = null;
        
        // Save state after editing race
        saveState();
        
        broadcastRaceStateUpdate();
        
        socket.emit('race-edit-saved', { raceId: race.id, race: race.toJSON() });
        console.log(`Race edit saved: ${race.name}`);
        
    } catch (error) {
        console.error('Save race edit error:', error);
        socket.emit('error', { message: error.message || 'Failed to save race edit' });
    }
}

function handleCancelRaceEdit(data) {
    const socket = this;
    
    try {
        if (!socket.isAuthenticated || socket.userRole !== 'receptionist') {
            socket.emit('error', { message: 'Unauthorized' });
            return;
        }

        const raceState = getRaceState();
        const race = raceState.getRaceById(data.raceId);
        
        if (!race) {
            socket.emit('error', { message: 'Race not found' });
            return;
        }

        if (!race.isEditing) {
            socket.emit('error', { message: 'Race is not in edit mode' });
            return;
        }

        race.stopEditing();
        
        // Clear editing tracking
        socket.editingRaceId = null;
        
        broadcastRaceStateUpdate();
        
        socket.emit('race-edit-cancelled', { raceId: race.id });
        console.log(`Race edit cancelled: ${race.name}`);
        
    } catch (error) {
        console.error('Cancel race edit error:', error);
        socket.emit('error', { message: error.message || 'Failed to cancel race edit' });
    }
}

// Handle system info request (for main index page)
function handleGetSystemInfo() {
    const socket = this;
    
    try {
        const systemInfo = {
            environment: process.env.NODE_ENV || 'development',
            raceDurationMs: config.RACE_DURATION_MS,
            maxCars: config.MAX_CARS,
            uptime: process.uptime()
        };
        
        socket.emit('system-info-update', systemInfo);
        
        // Send updates every second for uptime
        const intervalId = setInterval(() => {
            if (!socket.connected) {
                clearInterval(intervalId);
                return;
            }
            
            systemInfo.uptime = process.uptime();
            socket.emit('system-info-update', systemInfo);
        }, 1000);
        
        // Clear interval on disconnect
        socket.on('disconnect', () => {
            clearInterval(intervalId);
        });
        
    } catch (error) {
        console.error('Get system info error:', error);
        socket.emit('error', { message: 'Failed to get system info' });
    }
}

// Cleanup function
function cleanup() {
    stopTimerBroadcast();
    
    const raceState = getRaceState();
    raceState.cleanup();
    
    console.log('Socket handlers cleaned up');
}

// Graceful shutdown handling
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

module.exports = {
    init,
    broadcastRaceStateUpdate,
    broadcastToPublicDisplays,
    broadcastToEmployeeInterfaces,
    cleanup,
    setRaceStateChangeCallback
};