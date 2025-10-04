// api.js - REST API endpoints for Beachside Racetrack system

const express = require('express');
const router = express.Router();
const { getInstance: getRaceState } = require('../models/RaceState');
const auth = require('../middleware/auth');

// Health check endpoint
router.get('/health', (req, res) => {
    const raceState = getRaceState();
    
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        raceSystem: {
            currentMode: raceState.mode,
            systemStatus: raceState.getSystemStatus(),
            hasActiveRace: !!raceState.currentRace,
            hasNextRace: !!raceState.nextRace
        }
    });
});

// Get system configuration (public)
router.get('/config', (req, res) => {
    const config = require('../config/config');
    
    res.json({
        maxCars: config.MAX_CARS,
        carNumbers: config.CAR_NUMBERS,
        raceModes: config.RACE_MODES,
        raceDurationMs: config.RACE_DURATION_MS,
        isDevMode: process.env.NODE_ENV === 'development'
    });
});

// Get current race state (public - for initial page loads)
router.get('/race-state', (req, res) => {
    try {
        const raceState = getRaceState();
        res.json(raceState.getState());
    } catch (error) {
        console.error('Get race state error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to get race state'
        });
    }
});

// Get race statistics (public)
router.get('/statistics', (req, res) => {
    try {
        const raceState = getRaceState();
        res.json(raceState.getStatistics());
    } catch (error) {
        console.error('Get statistics error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to get statistics'
        });
    }
});

// Authentication test endpoints (for debugging)
router.get('/auth/test-receptionist', auth.requireReceptionist, (req, res) => {
    res.json({
        message: 'Receptionist authentication successful',
        user: req.user
    });
});

router.get('/auth/test-safety', auth.requireSafetyOfficial, (req, res) => {
    res.json({
        message: 'Safety official authentication successful',
        user: req.user
    });
});

router.get('/auth/test-observer', auth.requireObserver, (req, res) => {
    res.json({
        message: 'Observer authentication successful',
        user: req.user
    });
});

// === RECEPTIONIST ENDPOINTS ===

// Create a new race (Receptionist only)
router.post('/races', auth.requireReceptionist, (req, res) => {
    try {
        const raceState = getRaceState();
        const newRace = raceState.createRace(req.body);
        
        res.status(201).json({
            message: 'Race created successfully',
            race: newRace.toJSON()
        });
    } catch (error) {
        console.error('Create race API error:', error);
        res.status(400).json({
            error: 'Bad Request',
            message: error.message || 'Failed to create race'
        });
    }
});

// Delete a race (Receptionist only)
router.delete('/races/:raceId', auth.requireReceptionist, (req, res) => {
    try {
        const raceState = getRaceState();
        raceState.deleteRace(req.params.raceId);
        
        res.json({
            message: 'Race deleted successfully',
            raceId: req.params.raceId
        });
    } catch (error) {
        console.error('Delete race API error:', error);
        res.status(400).json({
            error: 'Bad Request',
            message: error.message || 'Failed to delete race'
        });
    }
});

// Get all upcoming races (Receptionist only)
router.get('/races/upcoming', auth.requireReceptionist, (req, res) => {
    try {
        const raceState = getRaceState();
        const state = raceState.getState();
        
        const upcomingRaces = [];
        if (state.nextRace) {
            upcomingRaces.push(state.nextRace);
        }
        upcomingRaces.push(...state.upcomingRaces);
        
        res.json({
            races: upcomingRaces,
            count: upcomingRaces.length
        });
    } catch (error) {
        console.error('Get upcoming races error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to get upcoming races'
        });
    }
});

// === SAFETY OFFICIAL ENDPOINTS ===

// Start a race (Safety Official only)
router.post('/race/start', auth.requireSafetyOfficial, (req, res) => {
    try {
        const raceState = getRaceState();
        const startedRace = raceState.startRace();
        startedRace.start();
        
        res.json({
            message: 'Race started successfully',
            race: startedRace.toJSON()
        });
    } catch (error) {
        console.error('Start race API error:', error);
        res.status(400).json({
            error: 'Bad Request',
            message: error.message || 'Failed to start race'
        });
    }
});

// End a race (Safety Official only)
router.post('/race/end', auth.requireSafetyOfficial, (req, res) => {
    try {
        const raceState = getRaceState();
        const endedRace = raceState.endRace();
        endedRace.end();
        
        res.json({
            message: 'Race ended successfully',
            race: endedRace.toJSON()
        });
    } catch (error) {
        console.error('End race API error:', error);
        res.status(400).json({
            error: 'Bad Request',
            message: error.message || 'Failed to end race'
        });
    }
});

// Set race mode (Safety Official only)
router.patch('/race/mode', auth.requireSafetyOfficial, (req, res) => {
    try {
        const { mode } = req.body;
        
        if (!mode) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Race mode is required'
            });
        }
        
        const raceState = getRaceState();
        const result = raceState.setRaceMode(mode);
        
        res.json({
            message: 'Race mode changed successfully',
            oldMode: result.oldMode,
            newMode: result.newMode
        });
    } catch (error) {
        console.error('Set race mode API error:', error);
        res.status(400).json({
            error: 'Bad Request',
            message: error.message || 'Failed to change race mode'
        });
    }
});

// Get current race details (Safety Official only)
router.get('/race/current', auth.requireSafetyOfficial, (req, res) => {
    try {
        const raceState = getRaceState();
        const currentRace = raceState.currentRace;
        
        if (!currentRace) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'No active race'
            });
        }
        
        res.json({
            race: currentRace.toJSON(),
            timer: raceState.timer,
            mode: raceState.mode
        });
    } catch (error) {
        console.error('Get current race error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to get current race'
        });
    }
});

// === OBSERVER ENDPOINTS ===

// Record a lap (Observer only)
router.post('/laps', auth.requireObserver, (req, res) => {
    try {
        const { carNumber } = req.body;
        
        if (!carNumber || typeof carNumber !== 'number') {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Car number is required and must be a number'
            });
        }
        
        const raceState = getRaceState();
        const lapResult = raceState.recordLap(carNumber);
        
        res.json({
            message: 'Lap recorded successfully',
            carNumber: lapResult.carNumber,
            lapTime: lapResult.lapTime,
            driver: lapResult.driver.toJSON()
        });
    } catch (error) {
        console.error('Record lap API error:', error);
        res.status(400).json({
            error: 'Bad Request',
            message: error.message || 'Failed to record lap'
        });
    }
});

// Get lap history for current race (Observer only)
router.get('/laps/current', auth.requireObserver, (req, res) => {
    try {
        const raceState = getRaceState();
        const currentRace = raceState.currentRace;
        
        if (!currentRace) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'No active race'
            });
        }
        
        // Collect all lap times from all drivers
        const lapHistory = [];
        currentRace.drivers.forEach(driver => {
            driver.lapTimes.forEach((time, index) => {
                lapHistory.push({
                    carNumber: driver.carNumber,
                    driverName: driver.name,
                    lapNumber: index + 1,
                    lapTime: time,
                    formattedTime: driver.formatTime(time)
                });
            });
        });
        
        // Sort by most recent first
        lapHistory.sort((a, b) => b.lapTime - a.lapTime);
        
        res.json({
            laps: lapHistory,
            totalLaps: lapHistory.length,
            race: {
                id: currentRace.id,
                name: currentRace.name
            }
        });
    } catch (error) {
        console.error('Get lap history error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to get lap history'
        });
    }
});

// === DEVELOPMENT/ADMIN ENDPOINTS ===

// Reset system (Development only)
if (process.env.NODE_ENV === 'development') {
    router.post('/admin/reset', (req, res) => {
        try {
            const raceState = getRaceState();
            raceState.reset();
            
            res.json({
                message: 'System reset successfully'
            });
        } catch (error) {
            console.error('System reset error:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: 'Failed to reset system'
            });
        }
    });
    
    // Generate test race data
    router.post('/admin/generate-test-data', (req, res) => {
        try {
            const raceState = getRaceState();
            
            // Create a test race with sample drivers
            const testRace = raceState.createRace({
                name: `Test Race ${Date.now()}`,
                drivers: [
                    { name: 'Alice Johnson', carNumber: 1 },
                    { name: 'Bob Smith', carNumber: 2 },
                    { name: 'Charlie Brown', carNumber: 3 },
                    { name: 'Diana Ross', carNumber: 4 },
                    { name: 'Eddie Murphy', carNumber: 5 }
                ]
            });
            
            res.json({
                message: 'Test data generated successfully',
                race: testRace.toJSON()
            });
        } catch (error) {
            console.error('Generate test data error:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: 'Failed to generate test data'
            });
        }
    });
}

// === ERROR HANDLING ===

// Handle 404 for API routes
router.use('*', (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: 'API endpoint not found',
        path: req.originalUrl
    });
});

// Global error handler for API routes
router.use((error, req, res, next) => {
    console.error('API Error:', error);
    
    // Don't leak error details in production
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    res.status(error.status || 500).json({
        error: error.name || 'Internal Server Error',
        message: error.message || 'An unexpected error occurred',
        ...(isDevelopment && { stack: error.stack })
    });
});

module.exports = router;