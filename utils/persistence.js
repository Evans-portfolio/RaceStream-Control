const fs = require('fs');
const path = require('path');

const STATE_FILE = path.join(__dirname, '..', 'race-state.json');
let lastSaveLog = 0; // Timestamp of last save log

class PersistenceManager {
    /**
     * Save the current race state to disk
     * @param {Object} state - The state to persist
     */
    static save(state) {
        try {
            const data = JSON.stringify(state, null, 2);
            fs.writeFileSync(STATE_FILE, data, 'utf8');
            
            // Log only every 10 seconds to avoid spam
            const now = Date.now();
            if (now - lastSaveLog > 10000) {
                console.log('💾 State persisted');
                lastSaveLog = now;
            }
        } catch (error) {
            console.error('❌ Error saving state:', error.message);
        }
    }

    /**
     * Load the race state from disk
     * @returns {Object|null} - The loaded state or null if file doesn't exist
     */
    static load() {
        try {
            if (!fs.existsSync(STATE_FILE)) {
                console.log('ℹ️  No persisted state found, starting fresh');
                return null;
            }

            const data = fs.readFileSync(STATE_FILE, 'utf8');
            const state = JSON.parse(data);
            console.log('✅ State loaded successfully');
            return state;
        } catch (error) {
            console.error('❌ Error loading state:', error.message);
            return null;
        }
    }

    /**
     * Clear the persisted state file
     */
    static clear() {
        try {
            if (fs.existsSync(STATE_FILE)) {
                fs.unlinkSync(STATE_FILE);
                console.log('✅ State cleared successfully');
            }
        } catch (error) {
            console.error('❌ Error clearing state:', error.message);
        }
    }
}

module.exports = PersistenceManager;
