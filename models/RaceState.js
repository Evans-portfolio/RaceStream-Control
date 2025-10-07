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

        // Set race mode to safe (green flag)
        this.mode = config.RACE_MODES.SAFE;

        // Start the timer
        this.startTimer();

        console.log(`Started race: ${this.currentRace.name}`);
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

        const elapsed = Date.now() - this.raceStartTime;
        const remaining = Math.max(0, this.raceDurationMs - elapsed);
        
        this.timer.remainingTime = remaining;

        // Auto-finish race when timer expires
        if (remaining <= 0 && this.mode !== config.RACE_MODES.FINISH) {
            console.log('Race timer expired - auto-finishing race');
            this.setRaceMode(config.RACE_MODES.FINISH);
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

        // Can't change mode if race is already finished
        if (this.mode === config.RACE_MODES.FINISH && newMode !== config.RACE_MODES.FINISH) {
            throw new Error('Cannot change mode after race is finished');
        }

        const oldMode = this.mode;
        this.mode = newMode;
        
        console.log(`Race mode changed: ${oldMode} → ${newMode}`);
        return { oldMode, newMode };
    }

    // End the current race session
    endRace() {
        if (!this.currentRace) {
            throw new Error('No active race to end');
        }

        if (this.mode !== config.RACE_MODES.FINISH) {
            throw new Error('Race must be in finish mode before ending');
        }

        // Stop timer
        this.stopTimer();

        // Move current race to history
        this.raceHistory.push(this.currentRace);
        
        // Clear current race
        const completedRace = this.currentRace;
        this.currentRace = null;

        // Set mode to ended
        this.mode = config.RACE_MODES.ENDED;

        // If there's a next race waiting, prepare it
        if (this.nextRace) {
            // After a short delay, set mode back to preparing
            setTimeout(() => {
                this.mode = config.RACE_MODES.PREPARING;
            }, 2000);
        }

        console.log(`Ended race: ${completedRace.name}`);
        return completedRace;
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