// Race.js - Represents a single race session with drivers and timing data

const { v4: uuidv4 } = require('uuid');
const config = require('../config/config');
const Driver = require('./Driver');

class Race {
    constructor(raceData) {
        this.id = raceData.id || uuidv4();
        this.name = raceData.name || `Race ${Date.now()}`;
        this.drivers = [];
        this.createdAt = new Date();
        this.startedAt = null;
        this.endedAt = null;
        this.isEditing = false; // Track if race is being edited
        
        // Initialize drivers if provided
        if (raceData.drivers && Array.isArray(raceData.drivers)) {
            this.addDrivers(raceData.drivers);
        }
        
        console.log(`Created race: ${this.name} with ID: ${this.id}`);
    }

    // Add multiple drivers to the race
    addDrivers(driversData) {
        driversData.forEach(driverData => {
            this.addDriver(driverData);
        });
    }

    // Add a single driver to the race
    addDriver(driverData) {
        // Validate driver data
        if (!driverData.name || typeof driverData.name !== 'string') {
            throw new Error('Driver name is required and must be a string');
        }

        if (driverData.name.trim().length === 0) {
            throw new Error('Driver name cannot be empty');
        }

        if (driverData.name.length > 30) {
            throw new Error('Driver name too long (max 30 characters)');
        }

        // Check for duplicate names (case insensitive)
        const normalizedName = driverData.name.trim().toLowerCase();
        const existingDriver = this.drivers.find(d => 
            d.name.toLowerCase() === normalizedName
        );
        
        if (existingDriver) {
            throw new Error(`Driver name "${driverData.name}" already exists in this race`);
        }

        // Check maximum number of drivers
        if (this.drivers.length >= config.MAX_CARS) {
            throw new Error(`Maximum ${config.MAX_CARS} drivers allowed per race`);
        }

        // Assign car number (use provided or auto-assign)
        let carNumber = driverData.carNumber;
        if (!carNumber) {
            carNumber = this.getNextAvailableCarNumber();
        } else {
            // Validate provided car number
            if (!config.CAR_NUMBERS.includes(carNumber)) {
                throw new Error(`Invalid car number: ${carNumber}`);
            }
            
            if (this.isCarNumberTaken(carNumber)) {
                throw new Error(`Car number ${carNumber} is already assigned`);
            }
        }

        // Create new driver
        const driver = new Driver({
            name: driverData.name.trim(),
            carNumber: carNumber,
            raceId: this.id
        });

        this.drivers.push(driver);
        console.log(`Added driver: ${driver.name} (Car #${driver.carNumber}) to race ${this.name}`);
        
        return driver;
    }

    // Remove a driver from the race
    removeDriver(driverIdentifier) {
        let index = -1;
        
        // Find driver by name or car number
        if (typeof driverIdentifier === 'string') {
            // Search by name
            index = this.drivers.findIndex(d => 
                d.name.toLowerCase() === driverIdentifier.toLowerCase()
            );
        } else if (typeof driverIdentifier === 'number') {
            // Search by car number
            index = this.drivers.findIndex(d => d.carNumber === driverIdentifier);
        }
        
        if (index === -1) {
            throw new Error('Driver not found');
        }
        
        const removedDriver = this.drivers.splice(index, 1)[0];
        console.log(`Removed driver: ${removedDriver.name} from race ${this.name}`);
        
        return removedDriver;
    }

    // Update a driver's name in the race
    updateDriver(carNumber, newName) {
        const driver = this.getDriverByCarNumber(carNumber);
        
        if (!newName || typeof newName !== 'string') {
            throw new Error('Driver name is required and must be a string');
        }

        if (newName.trim().length === 0) {
            throw new Error('Driver name cannot be empty');
        }

        if (newName.length > 30) {
            throw new Error('Driver name too long (max 30 characters)');
        }

        // Check for duplicate names (excluding current driver)
        const normalizedName = newName.trim().toLowerCase();
        const existingDriver = this.drivers.find(d => 
            d.carNumber !== carNumber && d.name.toLowerCase() === normalizedName
        );
        
        if (existingDriver) {
            throw new Error(`Driver name "${newName}" already exists in this race`);
        }

        const oldName = driver.name;
        driver.name = newName.trim();
        console.log(`Updated driver: ${oldName} -> ${driver.name} (Car #${carNumber})`);
        
        return driver;
    }

    // Update the race name
    updateName(newName) {
        if (!newName || typeof newName !== 'string') {
            throw new Error('Race name is required and must be a string');
        }

        if (newName.trim().length === 0) {
            throw new Error('Race name cannot be empty');
        }

        if (newName.length > 100) {
            throw new Error('Race name too long (max 100 characters)');
        }

        const oldName = this.name;
        this.name = newName.trim();
        console.log(`Updated race name: "${oldName}" -> "${this.name}"`);
        
        return this.name;
    }

    // Start editing this race
    startEditing() {
        if (this.startedAt) {
            throw new Error('Cannot edit a race that has already started');
        }
        this.isEditing = true;
        console.log(`Started editing race: ${this.name}`);
    }

    // Stop editing this race
    stopEditing() {
        this.isEditing = false;
        console.log(`Stopped editing race: ${this.name}`);
    }

    // Get next available car number
    getNextAvailableCarNumber() {
        const usedNumbers = this.drivers.map(d => d.carNumber);
        
        for (const carNumber of config.CAR_NUMBERS) {
            if (!usedNumbers.includes(carNumber)) {
                return carNumber;
            }
        }
        
        throw new Error('No car numbers available');
    }

    // Check if car number is already taken
    isCarNumberTaken(carNumber) {
        return this.drivers.some(d => d.carNumber === carNumber);
    }

    // Get driver by car number
    getDriverByCarNumber(carNumber) {
        const driver = this.drivers.find(d => d.carNumber === carNumber);
        if (!driver) {
            throw new Error(`No driver found for car number ${carNumber}`);
        }
        return driver;
    }

    // Get driver by name
    getDriverByName(name) {
        const driver = this.drivers.find(d => 
            d.name.toLowerCase() === name.toLowerCase()
        );
        if (!driver) {
            throw new Error(`No driver found with name ${name}`);
        }
        return driver;
    }

    // Record a lap for a specific car
    recordLap(carNumber) {
        const driver = this.getDriverByCarNumber(carNumber);
        const lapTime = driver.recordLap();
        
        console.log(`Lap recorded for ${driver.name} (Car #${carNumber}): ${lapTime}ms`);
        return lapTime;
    }

    // Start the race
    start() {
        this.startedAt = new Date();
        console.log(`Race started: ${this.name}`);
    }

    // End the race
    end() {
        this.endedAt = new Date();
        console.log(`Race ended: ${this.name}`);
    }

    // Export race data as JSON
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            drivers: this.drivers.map(driver => driver.toJSON()),
            createdAt: this.createdAt,
            startedAt: this.startedAt,
            endedAt: this.endedAt,
            isEditing: this.isEditing
        };
    }

    // Create race from JSON data (for persistence)
    static fromJSON(data) {
        const race = new Race({
            id: data.id,
            name: data.name
        });
        
        race.createdAt = new Date(data.createdAt);
        if (data.startedAt) race.startedAt = new Date(data.startedAt);
        if (data.endedAt) race.endedAt = new Date(data.endedAt);
        
        // Recreate drivers
        if (data.drivers) {
            data.drivers.forEach(driverData => {
                const driver = Driver.fromJSON(driverData);
                race.drivers.push(driver);
            });
        }
        
        return race;
    }
}

module.exports = Race;