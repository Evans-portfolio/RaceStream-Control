// RaceState.js - Manages the overall race system state
// This is the central state manager for the entire racetrack system

const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');

class RaceState {
    constructor() {
        this.currentRace = null;        // Currently active race
        this.nextRace = null;           // Next race waiting to start
        this.upcomingRaces = [];        // Additional queued races
        this.mode = config.RACE_MODES.PREPARING;  // Current race mode
        this.timer = null;              // Race timer object
        this.raceHistory = [];          // Completed races (for bonus features)
        
        // Timer management
        this.timerInterval = null;
        this.raceStartTime = null;
        this.raceDurationMs = config.RACE_DURATION_MS;
        
        // Auto-finish tracking
        this._autoFinishOldMode = null;  // Stores the mode before auto-finish
    }
  
    // Get complete state snapshot for clients
    getState() {
        return {
            currentRace: this.currentRace ? this.currentRace.toJSON() : null,
            nextRace: this.nextRace ? this.nextRace.toJSON() : null,
            upcomingRaces: this.upcomingRaces.map(race => race.toJSON()),
            mode: this.mode,
            timer: this.timer,
            config: {
                isDevMode: process.env.NODE_ENV === 'development',
                maxCars: config.MAX_CARS,
                raceDurationMs: this.raceDurationMs
            }
        };
    }

    // Create a new race session
    createRace(raceData) {
        const Race = require('./Race');
        const newRace = new Race(raceData);
        
        // If no next race exists, make this the next race
        if (!this.nextRace) {
            this.nextRace = newRace;
        } else {
            // Otherwise, add to upcoming races queue
            this.upcomingRaces.push(newRace);
        }
        
        console.log(`Created race: ${newRace.name} with ${newRace.drivers.length} drivers`);
        return newRace;
    }

    // Start the next race
    startRace() {
        if (!this.nextRace) {
            throw new Error('No race session prepared');
        }

        if (this.currentRace) {
            throw new Error('Race already in progress');
        }

        // Move next race to current race
        this.currentRace = this.nextRace;
        this.nextRace = this.upcomingRaces.shift() || null;

        // Set race mode to SAFE (green flag)
        this.mode = config.RACE_MODES.SAFE;

        // Start the timer
        this.startTimer();

        console.log(`Started race: ${this.currentRace.name}`);
        console.log('Race started in SAFE mode');
        return this.currentRace;
    }

    // Start the race timer
    startTimer() {
        this.raceStartTime = Date.now();
        this.timer = {
            startTime: this.raceStartTime,
            durationMs: this.raceDurationMs,
            remainingTime: this.raceDurationMs
        };

        // Clear any existing timer
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
        }

        // Update timer every second
        this.timerInterval = setInterval(() => {
            this.updateTimer();
        }, 1000);

        console.log(`Race timer started for ${this.raceDurationMs / 1000} seconds`);
    }

    // Update timer and check for race end
    updateTimer() {
        if (!this.timer || !this.raceStartTime) {
            return;
        }

        // Don't update timer if no active race
        if (!this.currentRace) {
            return;
        }

        const elapsed = Date.now() - this.raceStartTime;
        const remaining = Math.max(0, this.raceDurationMs - elapsed);
        
        this.timer.remainingTime = remaining;

        // Auto-finish race when timer expires (only if race is still active)
        if (remaining <= 0 && this.mode !== config.RACE_MODES.FINISH && this.currentRace) {
            console.log('Race timer expired - auto-finishing race');
            const result = this.setRaceMode(config.RACE_MODES.FINISH);
            // Mark that this was an auto-finish
            this._autoFinished = true;
            this._autoFinishBroadcasted = false;  // Will be set to true after broadcast
            this._autoFinishOldMode = result.oldMode;  // Save old mode for broadcast
            
            // Return flag indicating mode was changed (for broadcasting)
            return { ...this.timer, modeChanged: true, newMode: config.RACE_MODES.FINISH, oldMode: result.oldMode };
        }
        
        // Continue returning modeChanged flag until broadcast happens
        if (this.mode === config.RACE_MODES.FINISH && 
            this._autoFinished && 
            !this._autoFinishBroadcasted &&
            this._autoFinishOldMode) {
            
            return { 
                ...this.timer, 
                modeChanged: true, 
                newMode: config.RACE_MODES.FINISH,
                oldMode: this._autoFinishOldMode
            };
        }

        return this.timer;
    }

    // Stop the race timer
    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
        console.log('Race timer stopped');
    }

    // Change race mode (flag control)
    setRaceMode(newMode) {
        const validModes = Object.values(config.RACE_MODES);
        
        if (!validModes.includes(newMode)) {
            throw new Error(`Invalid race mode: ${newMode}`);
        }

        // Don't change if already in this mode (check FIRST to allow duplicate finish clicks)
        if (this.mode === newMode) {
            console.log(`Race mode already set to ${newMode}, skipping change`);
            return { oldMode: this.mode, newMode: this.mode };
        }

        // Can't change mode to something else if race is already finished
        if (this.mode === config.RACE_MODES.FINISH && newMode !== config.RACE_MODES.FINISH) {
            throw new Error('Cannot change mode after race is finished');
        }

        const oldMode = this.mode;
        this.mode = newMode;
        
        console.log(`Race mode changed: ${oldMode} → ${newMode}`);
        return { oldMode, newMode };
    }

    // End the current race session
    endRace(autoFinished = false) {
        if (!this.currentRace) {
            throw new Error('No active race to end');
        }

        // Note: Mode should already be DANGER (set by handleEndRace before calling this)
        // We'll keep the mode as is (DANGER) instead of changing it

        // Stop timer
        this.stopTimer();
        
        // Clear timer data and auto-finish flags
        this.timer = null;
        this.raceStartTime = null;
        this._autoFinished = false;
        this._autoFinishBroadcasted = false;
        this._autoFinishOldMode = null;  // Reset old mode

        // Move current race to history
        this.raceHistory.push(this.currentRace);
        
        // Clear current race
        const completedRace = this.currentRace;
        this.currentRace = null;

        // Keep mode as DANGER (already set by handleEndRace)
        // The mode will transition to PREPARING when next race starts

        // If there's a next race waiting, it will be shown in DANGER mode
        // until Safety Official starts it

        console.log(`Ended race: ${completedRace.name}${autoFinished ? ' (auto-finished)' : ''}`);
        console.log(`Race mode remains: ${this.mode} (track unsafe for staff work)`);
        return { race: completedRace, autoFinished };
    }

    // Record a lap for a car
    recordLap(carNumber) {
        if (!this.currentRace) {
            throw new Error('No active race');
        }

        // Don't record laps if race has ended
        if (this.mode === config.RACE_MODES.ENDED) {
            throw new Error('Race session has ended');
        }

        const lapTime = this.currentRace.recordLap(carNumber);
        console.log(`Lap recorded: Car ${carNumber} - ${lapTime}ms`);
        
        return {
            carNumber,
            lapTime,
            driver: this.currentRace.getDriverByCarNumber(carNumber)
        };
    }

    // Delete a race session
    deleteRace(raceId) {
        // Check if it's the next race
        if (this.nextRace && this.nextRace.id === raceId) {
            this.nextRace = this.upcomingRaces.shift() || null;
            console.log(`Deleted next race: ${raceId}`);
            return true;
        }

        // Check upcoming races
        const index = this.upcomingRaces.findIndex(race => race.id === raceId);
        if (index !== -1) {
            const deletedRace = this.upcomingRaces.splice(index, 1)[0];
            console.log(`Deleted upcoming race: ${deletedRace.name}`);
            return true;
        }

        throw new Error('Race not found or cannot be deleted');
    }

    // Get race by ID
    getRaceById(raceId) {
        // Check current race
        if (this.currentRace && this.currentRace.id === raceId) {
            return this.currentRace;
        }

        // Check next race
        if (this.nextRace && this.nextRace.id === raceId) {
            return this.nextRace;
        }

        // Check upcoming races
        const race = this.upcomingRaces.find(r => r.id === raceId);
        if (race) {
            return race;
        }

        return null;
    }

    // Get race statistics
    getStatistics() {
        const stats = {
            totalRacesCompleted: this.raceHistory.length,
            currentRaceDrivers: this.currentRace ? this.currentRace.drivers.length : 0,
            upcomingRacesCount: this.upcomingRaces.length + (this.nextRace ? 1 : 0),
            currentMode: this.mode,
            systemStatus: this.getSystemStatus()
        };

        if (this.currentRace) {
            stats.currentRaceStats = this.currentRace.getStatistics();
        }

        return stats;
    }

    // Get system status
    getSystemStatus() {
        if (this.currentRace) {
            return 'race-active';
        } else if (this.nextRace) {
            return 'race-prepared';
        } else {
            return 'idle';
        }
    }

    // Reset system (for development/testing)
    reset() {
        this.stopTimer();
        this.currentRace = null;
        this.nextRace = null;
        this.upcomingRaces = [];
        this.mode = config.RACE_MODES.PREPARING;
        this.timer = null;
        this.raceHistory = [];
        console.log('Race state reset');
    }

    // Cleanup method
    cleanup() {
        this.stopTimer();
        console.log('Race state cleaned up');
    }

    // Serialize state for persistence
    serialize() {
        return {
            currentRace: this.currentRace ? this.currentRace.toJSON() : null,
            nextRace: this.nextRace ? this.nextRace.toJSON() : null,
            upcomingRaces: this.upcomingRaces.map(race => race.toJSON()),
            mode: this.mode,
            timer: this.timer,
            raceStartTime: this.raceStartTime,
            raceDurationMs: this.raceDurationMs,
            _autoFinishOldMode: this._autoFinishOldMode
        };
    }

    // Restore state from persisted data
    restore(data) {
        const Race = require('./Race');
        
        // Restore races
        if (data.currentRace) {
            this.currentRace = Race.fromJSON(data.currentRace);
        }
        if (data.nextRace) {
            this.nextRace = Race.fromJSON(data.nextRace);
        }
        if (data.upcomingRaces && Array.isArray(data.upcomingRaces)) {
            this.upcomingRaces = data.upcomingRaces.map(raceData => Race.fromJSON(raceData));
        }

        // Restore mode
        this.mode = data.mode || config.RACE_MODES.PREPARING;
        this._autoFinishOldMode = data._autoFinishOldMode || null;

        // Restore timer if there was an active race
        if (data.raceStartTime && this.currentRace) {
            this.raceStartTime = data.raceStartTime;
            this.raceDurationMs = data.raceDurationMs || this.raceDurationMs;

            const elapsed = Date.now() - this.raceStartTime;
            const remaining = Math.max(0, this.raceDurationMs - elapsed);

            console.log(`⏱️  Restoring timer: ${Math.floor(elapsed / 1000)}s elapsed, ${Math.floor(remaining / 1000)}s remaining`);

            // Check if race should have finished while server was down
            if (remaining === 0) {
                console.log('⚠️  Race expired during downtime, setting to FINISH mode');
                this.mode = config.RACE_MODES.FINISH;
                this.timer = {
                    startTime: this.raceStartTime,
                    durationMs: this.raceDurationMs,
                    remainingTime: 0
                };
            } else {
                // Resume timer with remaining time
                this.timer = {
                    startTime: this.raceStartTime,
                    durationMs: this.raceDurationMs,
                    remainingTime: remaining
                };

                // Restart the interval
                if (this.timerInterval) {
                    clearInterval(this.timerInterval);
                }
                
                this.timerInterval = setInterval(() => {
                    this.updateTimer();
                }, 1000);

                console.log('✅ Timer resumed successfully');
            }
        }

        console.log('✅ Race state restored from persistence');
    }
}

// Singleton instance
let raceStateInstance = null;

// Export singleton getter
module.exports = {
    getInstance: () => {
        if (!raceStateInstance) {
            raceStateInstance = new RaceState();
        }
        return raceStateInstance;
    },
    RaceState // Export class for testing
};