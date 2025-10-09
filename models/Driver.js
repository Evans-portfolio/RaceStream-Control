// Driver.js - Represents a race driver with lap times and statistics

const { v4: uuidv4 } = require('uuid');

class Driver {
    constructor(driverData) {
        this.id = driverData.id || uuidv4();
        this.name = driverData.name;
        this.carNumber = driverData.carNumber;
        this.raceId = driverData.raceId;
        
        // Lap timing data
        this.currentLap = 0;           // Current lap number (0 = haven't started first lap)
        this.lapTimes = [];            // Array of all lap times in milliseconds
        this.bestLapTime = null;       // Best (fastest) lap time in milliseconds
        this.lastLapTime = null;       // Most recent lap time
        this.lastLapTimestamp = null;  // When the last lap was completed
        
        // Starting timestamp for lap timing
        this.lapStartTime = null;      // When current lap started
        
        console.log(`Created driver: ${this.name} (Car #${this.carNumber})`);
    }

    // Record a lap crossing (driver crosses the finish line)
    recordLap() {
        const now = Date.now();
        
        // If this is the first lap crossing, it's the start of lap 1
        if (this.currentLap === 0) {
            this.currentLap = 1;
            this.lapStartTime = now;
            console.log(`${this.name} started first lap`);
            return null; // No lap time yet, just starting
        }
        
        // Calculate lap time
        const lapTime = now - this.lapStartTime;
        
        // Update lap data
        this.currentLap++;
        this.lapTimes.push(lapTime);
        this.lastLapTime = lapTime;
        this.lastLapTimestamp = now;
        
        // Update best lap time
        if (this.bestLapTime === null || lapTime < this.bestLapTime) {
            this.bestLapTime = lapTime;
            console.log(`${this.name} set new best lap: ${this.formatTime(lapTime)}`);
        }
        
        // Set start time for next lap
        this.lapStartTime = now;
        
        console.log(`${this.name} completed lap ${this.currentLap - 1}: ${this.formatTime(lapTime)}`);
        return lapTime;
    }

    // Get current lap number (for display purposes)
    getCurrentLap() {
        return Math.max(0, this.currentLap - 1); // Display completed laps
    }

    // Get average lap time
    getAverageLapTime() {
        if (this.lapTimes.length === 0) {
            return null;
        }
        
        const total = this.lapTimes.reduce((sum, time) => sum + time, 0);
        return Math.round(total / this.lapTimes.length);
    }

    // Format time for display (MM:SS.mmm)
    formatTime(timeMs) {
        if (!timeMs || timeMs <= 0) return '--:--';
        
        const totalMs = Math.round(timeMs);
        const minutes = Math.floor(totalMs / 60000);
        const seconds = Math.floor((totalMs % 60000) / 1000);
        const milliseconds = totalMs % 1000;
        
        return `${minutes}:${seconds.toString().padStart(2, '0')}.${Math.floor(milliseconds / 10).toString().padStart(2, '0')}`;
    }

    // Get formatted best lap time
    getBestLapFormatted() {
        return this.formatTime(this.bestLapTime);
    }

    // Get formatted last lap time
    getLastLapFormatted() {
        return this.formatTime(this.lastLapTime);
    }

    // Get formatted average lap time
    getAverageLapFormatted() {
        const avg = this.getAverageLapTime();
        return this.formatTime(avg);
    }

    // Export driver data as JSON
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            carNumber: this.carNumber,
            raceId: this.raceId,
            currentLap: this.getCurrentLap(), // Return completed laps for display
            lapTimes: [...this.lapTimes],
            bestLapTime: this.bestLapTime,
            lastLapTime: this.lastLapTime,
            lastLapTimestamp: this.lastLapTimestamp,
            formattedTimes: {
                bestLap: this.getBestLapFormatted(),
                lastLap: this.getLastLapFormatted(),
                averageLap: this.getAverageLapFormatted()
            }
        };
    }

    // Create driver from JSON data (for persistence)
    static fromJSON(data) {
        const driver = new Driver({
            id: data.id,
            name: data.name,
            carNumber: data.carNumber,
            raceId: data.raceId
        });
        
        // Restore timing data
        driver.currentLap = data.currentLap || 0;
        driver.lapTimes = data.lapTimes || [];
        driver.bestLapTime = data.bestLapTime || null;
        driver.lastLapTime = data.lastLapTime || null;
        driver.lastLapTimestamp = data.lastLapTimestamp || null;
        
        // Restore lap start time if driver is in progress (has started but not completed the current lap)
        if (driver.currentLap > 0 && driver.lastLapTimestamp) {
            // Use last lap timestamp as the start of current lap
            driver.lapStartTime = driver.lastLapTimestamp;
        }
        
        return driver;
    }
}

module.exports = Driver;