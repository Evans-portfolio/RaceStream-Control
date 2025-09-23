// Configuration settings for Beachside Racetrack System

const config = {
  // Race timing configuration
  RACE_DURATION_MS: process.env.NODE_ENV === 'development' ? 60 * 1000 : 10 * 60 * 1000, // 1 min dev, 10 min prod
  
  // Car configuration
  MAX_CARS: 8,
  CAR_NUMBERS: [1, 2, 3, 4, 5, 6, 7, 8],
  
  // Security configuration
  ACCESS_KEYS: {
    RECEPTIONIST: process.env.RECEPTIONIST_KEY,
    OBSERVER: process.env.OBSERVER_KEY,
    SAFETY: process.env.SAFETY_KEY
  },
  
  // Authentication delay (security feature)
  AUTH_DELAY_MS: 500,
  
  // Socket.IO rooms for different interfaces
  SOCKET_ROOMS: {
    FRONT_DESK: 'front-desk',
    RACE_CONTROL: 'race-control',
    LAP_TRACKER: 'lap-tracker',
    PUBLIC_DISPLAYS: 'public-displays',
    LEADER_BOARD: 'leader-board',
    NEXT_RACE: 'next-race',
    RACE_COUNTDOWN: 'race-countdown',
    RACE_FLAGS: 'race-flags'
  },
  
  // Race modes
  RACE_MODES: {
    PREPARING: 'preparing',  // Before race starts
    SAFE: 'safe',           // Green flag - normal racing
    HAZARD: 'hazard',       // Yellow flag - caution
    DANGER: 'danger',       // Red flag - stop
    FINISH: 'finish',       // Chequered flag - race over
    ENDED: 'ended'          // Race session completely finished
  },
  
  // Flag display colors
  FLAG_COLORS: {
    safe: '#4CAF50',      // Green
    hazard: '#FFC107',    // Yellow  
    danger: '#F44336',    // Red
    finish: 'checkered',  // Black and white pattern
    preparing: '#9E9E9E', // Gray
    ended: '#9E9E9E'      // Gray
  }
};

// Validate configuration
function validateConfig() {
  // Check if all access keys are set
  const missingKeys = Object.entries(config.ACCESS_KEYS)
    .filter(([key, value]) => !value)
    .map(([key]) => key);
    
  if (missingKeys.length > 0) {
    throw new Error(`Missing access keys: ${missingKeys.join(', ')}`);
  }
  
  return true;
}

module.exports = config;
module.exports.validateConfig = validateConfig;