// socketHandlers.js - Handles all Socket.IO events for real-time functionality

const config = require('../config/config');
const { getInstance: getRaceState } = require('../models/RaceState');

let io = null;
let timerBroadcastInterval = null;

// Initialize Socket.IO handlers
function init(socketIO) {
    io = socketIO;
    
    io.on('connection', (socket) => {
        console.log(`Client connected: ${socket.id}`);
        
        // Track authentication status
        socket.isAuthenticated = false;
        socket.userRole = null;
        socket.currentRoom = null;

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
        
        // Data requests
        socket.on('get-race-state', handleGetRaceState);
        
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
            socket.emit('auth-failure', { message: 'Invalid access key' });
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
        const endedRace = raceState.endRace();
        
        // Mark race as ended
        endedRace.end();
        
        broadcastRaceStateUpdate();
        
        // Broadcast specific race ended event
        io.emit('race-ended', { race: endedRace.toJSON() });
        
        console.log(`Race ended by ${socket.id}: ${endedRace.name}`);
        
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
        
        broadcastRaceStateUpdate();
        
        // Broadcast specific mode change event
        io.emit('race-mode-changed', { 
            mode: data.mode, 
            oldMode: result.oldMode,
            newMode: result.newMode
        });
        
        socket.emit('mode-changed', { mode: data.mode });
        
        console.log(`Race mode changed by ${socket.id}: ${result.oldMode} → ${result.newMode}`);
        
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
        
        // You could also broadcast to specific rooms if needed
        // io.to(config.SOCKET_ROOMS.PUBLIC_DISPLAYS).emit('race-state-update', stateData);
        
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

// Emergency system reset (for development)
function resetSystem() {
    const raceState = getRaceState();
    raceState.reset();
    
    broadcastRaceStateUpdate();
    
    console.log('System reset performed');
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
    resetSystem,
    cleanup
};