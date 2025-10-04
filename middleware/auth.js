// auth.js - Authentication middleware for employee interfaces

const config = require('../config/config');

// Authentication middleware for HTTP routes (if needed)
function authenticateHTTP(requiredRole) {
    return (req, res, next) => {
        const authHeader = req.headers.authorization;
        const accessKey = req.headers['x-access-key'];
        
        // Extract access key from Authorization header or x-access-key header
        let providedKey = null;
        
        if (authHeader && authHeader.startsWith('Bearer ')) {
            providedKey = authHeader.substring(7);
        } else if (accessKey) {
            providedKey = accessKey;
        }
        
        if (!providedKey) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Access key required'
            });
        }
        
        // Check access key based on required role
        let isValidKey = false;
        
        switch (requiredRole) {
            case 'receptionist':
                isValidKey = providedKey === config.ACCESS_KEYS.RECEPTIONIST;
                break;
            case 'safety-official':
                isValidKey = providedKey === config.ACCESS_KEYS.SAFETY;
                break;
            case 'observer':
                isValidKey = providedKey === config.ACCESS_KEYS.OBSERVER;
                break;
            default:
                return res.status(401).json({
                    error: 'Unauthorized',
                    message: 'Invalid role specified'
                });
        }
        
        if (!isValidKey) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid access key'
            });
        }
        
        // Add user info to request
        req.user = {
            role: requiredRole,
            isAuthenticated: true
        };
        
        next();
    };
}

// Validate access key for Socket.IO authentication
function validateAccessKey(interfaceName, accessKey) {
    if (!interfaceName || !accessKey) {
        return {
            isValid: false,
            error: 'Interface and access key required'
        };
    }
    
    let expectedKey = null;
    let userRole = null;
    
    switch (interfaceName) {
        case 'front-desk':
            expectedKey = config.ACCESS_KEYS.RECEPTIONIST;
            userRole = 'receptionist';
            break;
        case 'race-control':
            expectedKey = config.ACCESS_KEYS.SAFETY;
            userRole = 'safety-official';
            break;
        case 'lap-line-tracker':
            expectedKey = config.ACCESS_KEYS.OBSERVER;
            userRole = 'observer';
            break;
        default:
            return {
                isValid: false,
                error: 'Invalid interface specified'
            };
    }
    
    if (!expectedKey) {
        return {
            isValid: false,
            error: 'Access key not configured for this interface'
        };
    }
    
    const isValid = accessKey === expectedKey;
    
    return {
        isValid,
        userRole: isValid ? userRole : null,
        error: isValid ? null : 'Invalid access key'
    };
}

// Rate limiting for authentication attempts (security feature)
const authAttempts = new Map();

function rateLimitAuth(identifier, maxAttempts = 5, windowMs = 15 * 60 * 1000) {
    const now = Date.now();
    
    if (!authAttempts.has(identifier)) {
        authAttempts.set(identifier, { attempts: 0, resetTime: now + windowMs });
        return { allowed: true, remainingAttempts: maxAttempts };
    }
    
    const record = authAttempts.get(identifier);
    
    // Reset window if time has passed
    if (now > record.resetTime) {
        record.attempts = 0;
        record.resetTime = now + windowMs;
    }
    
    if (record.attempts >= maxAttempts) {
        return { 
            allowed: false, 
            remainingAttempts: 0,
            resetTime: record.resetTime 
        };
    }
    
    return { 
        allowed: true, 
        remainingAttempts: maxAttempts - record.attempts 
    };
}

function recordAuthAttempt(identifier, success = false) {
    const now = Date.now();
    
    if (!authAttempts.has(identifier)) {
        authAttempts.set(identifier, { attempts: 0, resetTime: now + 15 * 60 * 1000 });
    }
    
    const record = authAttempts.get(identifier);
    
    if (success) {
        // Clear failed attempts on successful auth
        record.attempts = 0;
    } else {
        // Increment failed attempts
        record.attempts++;
    }
    
    console.log(`Auth attempt recorded for ${identifier}: ${success ? 'SUCCESS' : 'FAILED'}, Total attempts: ${record.attempts}`);
}

// Clean up old auth attempt records
function cleanupAuthAttempts() {
    const now = Date.now();
    
    for (const [identifier, record] of authAttempts.entries()) {
        if (now > record.resetTime) {
            authAttempts.delete(identifier);
        }
    }
}

// Cleanup every 10 minutes
setInterval(cleanupAuthAttempts, 10 * 60 * 1000);

// Validate environment variables for access keys
function validateAccessKeys() {
    const requiredKeys = ['RECEPTIONIST_KEY', 'OBSERVER_KEY', 'SAFETY_KEY'];
    const missingKeys = [];
    const emptyKeys = [];
    
    requiredKeys.forEach(key => {
        const value = process.env[key];
        if (!value) {
            missingKeys.push(key);
        } else if (value.trim().length === 0) {
            emptyKeys.push(key);
        }
    });
    
    const errors = [];
    if (missingKeys.length > 0) {
        errors.push(`Missing environment variables: ${missingKeys.join(', ')}`);
    }
    if (emptyKeys.length > 0) {
        errors.push(`Empty environment variables: ${emptyKeys.join(', ')}`);
    }
    
    return {
        isValid: errors.length === 0,
        errors: errors
    };
}

// Generate secure access key (utility function)
function generateAccessKey(length = 16) {
    const crypto = require('crypto');
    return crypto.randomBytes(length).toString('hex');
}

// Create middleware for specific roles
const requireReceptionist = authenticateHTTP('receptionist');
const requireSafetyOfficial = authenticateHTTP('safety-official');
const requireObserver = authenticateHTTP('observer');

// Helper function to extract IP address from request
function getClientIdentifier(req) {
    // Use IP address as identifier for rate limiting
    return req.ip || 
           req.connection.remoteAddress || 
           req.socket.remoteAddress ||
           (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
           'unknown';
}

// Enhanced HTTP authentication middleware with rate limiting
function authenticateHTTPWithRateLimit(requiredRole) {
    return (req, res, next) => {
        const clientId = getClientIdentifier(req);
        
        // Check rate limiting
        const rateLimitResult = rateLimitAuth(clientId);
        if (!rateLimitResult.allowed) {
            const resetTime = new Date(rateLimitResult.resetTime);
            return res.status(429).json({
                error: 'Too Many Requests',
                message: 'Too many authentication attempts',
                resetTime: resetTime.toISOString()
            });
        }
        
        const authHeader = req.headers.authorization;
        const accessKey = req.headers['x-access-key'];
        
        let providedKey = null;
        
        if (authHeader && authHeader.startsWith('Bearer ')) {
            providedKey = authHeader.substring(7);
        } else if (accessKey) {
            providedKey = accessKey;
        }
        
        if (!providedKey) {
            recordAuthAttempt(clientId, false);
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Access key required'
            });
        }
        
        // Validate access key
        let isValidKey = false;
        
        switch (requiredRole) {
            case 'receptionist':
                isValidKey = providedKey === config.ACCESS_KEYS.RECEPTIONIST;
                break;
            case 'safety-official':
                isValidKey = providedKey === config.ACCESS_KEYS.SAFETY;
                break;
            case 'observer':
                isValidKey = providedKey === config.ACCESS_KEYS.OBSERVER;
                break;
            default:
                recordAuthAttempt(clientId, false);
                return res.status(401).json({
                    error: 'Unauthorized',
                    message: 'Invalid role specified'
                });
        }
        
        if (!isValidKey) {
            recordAuthAttempt(clientId, false);
            // Add 500ms delay as per requirements
            setTimeout(() => {
                res.status(401).json({
                    error: 'Unauthorized',
                    message: 'Invalid access key'
                });
            }, config.AUTH_DELAY_MS);
            return;
        }
        
        recordAuthAttempt(clientId, true);
        
        req.user = {
            role: requiredRole,
            isAuthenticated: true
        };
        
        next();
    };
}

module.exports = {
    // HTTP middleware
    authenticateHTTP,
    authenticateHTTPWithRateLimit,
    requireReceptionist,
    requireSafetyOfficial,
    requireObserver,
    
    // Socket.IO helpers
    validateAccessKey,
    rateLimitAuth,
    recordAuthAttempt,
    
    // Utility functions
    validateAccessKeys,
    generateAccessKey,
    getClientIdentifier,
    cleanupAuthAttempts
};