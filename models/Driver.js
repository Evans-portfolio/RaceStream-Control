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

    // Get total completed laps
    getCompletedLaps() {
        return this.lapTimes.length;
    }

    // Get average lap time
    getAverageLapTime() {
        if (this.lapTimes.length === 0) {
            return null;
        }
        
        const total = this.lapTimes.reduce((sum, time) => sum + time, 0);
        return Math.round(total / this.lapTimes.length);
    }

    // Get lap time statistics
    getLapStatistics() {
        if (this.lapTimes.length === 0) {
            return {
                totalLaps: 0,
                bestTime: null,
                averageTime: null,
                lastTime: null,
                consistency: null
            };
        }

        const stats = {
            totalLaps: this.lapTimes.length,
            bestTime: this.bestLapTime,
            averageTime: this.getAverageLapTime(),
            lastTime: this.lastLapTime,
            consistency: this.getConsistency()
        };

        return stats;
    }

    // Calculate consistency (standard deviation of lap times)
    getConsistency() {
        if (this.lapTimes.length < 2) {
            return null; // Can't calculate consistency with less than 2 laps
        }

        const average = this.getAverageLapTime();
        const squaredDifferences = this.lapTimes.map(time => {
            const difference = time - average;
            return difference * difference;
        });

        const variance = squaredDifferences.reduce((sum, sq) => sum + sq, 0) / this.lapTimes.length;
        const standardDeviation = Math.sqrt(variance);
        
        // Return as percentage of average (lower is more consistent)
        return Math.round((standardDeviation / average) * 100 * 100) / 100; // Round to 2 decimal places
    }

    // Get lap time improvement trend
    getImprovementTrend() {
        if (this.lapTimes.length < 3) {
            return 'insufficient-data';
        }

        const recentLaps = this.lapTimes.slice(-3); // Last 3 laps
        const earlierLaps = this.lapTimes.slice(0, 3); // First 3 laps
        
        const recentAverage = recentLaps.reduce((sum, time) => sum + time, 0) / recentLaps.length;
        const earlierAverage = earlierLaps.reduce((sum, time) => sum + time, 0) / earlierLaps.length;
        
        const improvement = earlierAverage - recentAverage;
        const improvementPercentage = (improvement / earlierAverage) * 100;
        
        if (improvementPercentage > 2) return 'improving';
        if (improvementPercentage < -2) return 'declining';
        return 'stable';
    }

    // Get position compared to other drivers
    calculatePosition(allDrivers) {
        if (!this.bestLapTime) {
            return allDrivers.length; // Last position if no times recorded
        }

        const driversWithTimes = allDrivers.filter(d => d.bestLapTime !== null);
        driversWithTimes.sort((a, b) => a.bestLapTime - b.bestLapTime);
        
        return driversWithTimes.findIndex(d => d.id === this.id) + 1;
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

    // Reset driver timing data (for new race)
    reset() {
        this.currentLap = 0;
        this.lapTimes = [];
        this.bestLapTime = null;
        this.lastLapTime = null;
        this.lastLapTimestamp = null;
        this.lapStartTime = null;
        
        console.log(`Reset timing data for ${this.name}`);
    }

    // Validate driver data
    validate() {
        const errors = [];
        
        if (!this.name || typeof this.name !== 'string' || this.name.trim().length === 0) {
            errors.push('Name is required');
        }
        
        if (this.name && this.name.length > 30) {
            errors.push('Name too long (max 30 characters)');
        }
        
        if (!this.carNumber || typeof this.carNumber !== 'number') {
            errors.push('Car number is required');
        }
        
        if (this.carNumber && (this.carNumber < 1 || this.carNumber > 8)) {
            errors.push('Car number must be between 1 and 8');
        }
        
        return {
            isValid: errors.length === 0,
            errors: errors
        };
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
            statistics: this.getLapStatistics(),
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

    // Compare two drivers by best lap time
    static compareByBestTime(a, b) {
        if (!a.bestLapTime && !b.bestLapTime) return 0;
        if (!a.bestLapTime) return 1;
        if (!b.bestLapTime) return -1;
        return a.bestLapTime - b.bestLapTime;
    }

    // Compare two drivers by total laps completed
    static compareByLapsCompleted(a, b) {
        return b.getCompletedLaps() - a.getCompletedLaps();
    }
}

module.exports = Driver;