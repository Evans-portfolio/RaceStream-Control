// Beachside Racetrack Server
// Main server file with Express and Socket.IO

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

// Import our custom modules - FINAL CORRECT PATHS
const config = require('./config/config');
const apiRoutes = require('./routes/api');
const authMiddleware = require('./middleware/auth');
const socketHandlers = require('./utils/socketHandlers');
const PersistenceManager = require('./utils/persistence');
const { getInstance: getRaceState } = require('./models/RaceState');

// Check if required environment variables are set
function checkEnvironmentVariables() {
  const requiredKeys = ['RECEPTIONIST_KEY', 'OBSERVER_KEY', 'SAFETY_KEY'];
  const missingKeys = requiredKeys.filter(key => !process.env[key]);
  
  if (missingKeys.length > 0) {
    console.error('❌ ERROR: Missing required environment variables:');
    missingKeys.forEach(key => console.error(`   - ${key}`));
    console.error('\nPlease set these environment variables before starting the server.');
    console.error('Example:');
    console.error('export RECEPTIONIST_KEY=your_key_here');
    console.error('export OBSERVER_KEY=your_key_here');
    console.error('export SAFETY_KEY=your_key_here');
    process.exit(1);
  }
}

// Initialize Express app
const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Check environment variables on startup
checkEnvironmentVariables();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Routes
app.use('/api', apiRoutes);

// Serve HTML pages for different interfaces
const interfaces = [
  'front-desk',
  'race-control', 
  'lap-line-tracker',
  'leader-board',
  'next-race',
  'race-countdown',
  'race-flags'
];

interfaces.forEach(interface => {
  app.get(`/${interface}`, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'views', `${interface}.html`));
  });
});

// Root route - show available interfaces
app.get('/', (req, res) => {
  res.send(`
    <html>
      <head>
        <title>Beachside Racetrack System</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          h1 { color: #2c5530; }
          .section { margin: 20px 0; }
          .interface-link { 
            display: inline-block; 
            margin: 10px; 
            padding: 10px 20px; 
            background: #4CAF50; 
            color: white; 
            text-decoration: none; 
            border-radius: 5px; 
          }
          .interface-link:hover { background: #45a049; }
          .employee { background: #ff9800; }
          .employee:hover { background: #e68900; }
        </style>
      </head>
      <body>
        <h1>🏁 Beachside Racetrack System</h1>
        
        <div class="section">
          <h2>Employee Interfaces (Password Protected)</h2>
          <a href="/front-desk" class="interface-link employee">Front Desk (Receptionist)</a>
          <a href="/race-control" class="interface-link employee">Race Control (Safety Official)</a>
          <a href="/lap-line-tracker" class="interface-link employee">Lap-line Tracker (Observer)</a>
        </div>
        
        <div class="section">
          <h2>Public Displays</h2>
          <a href="/leader-board" class="interface-link">Leader Board</a>
          <a href="/next-race" class="interface-link">Next Race</a>
          <a href="/race-countdown" class="interface-link">Race Countdown</a>
          <a href="/race-flags" class="interface-link">Race Flags</a>
        </div>
        
        <div class="section">
          <p><strong>Status:</strong> Server running in ${process.env.NODE_ENV || 'development'} mode</p>
          <p><strong>Race Duration:</strong> ${config.RACE_DURATION_MS / 1000 / 60} minutes</p>
        </div>
      </body>
    </html>
  `);
});

// Initialize Socket.IO handlers
socketHandlers.init(io);

// Load persisted state on startup
const raceState = getRaceState();
const persistedData = PersistenceManager.load();
if (persistedData) {
  console.log('📦 Restoring persisted state...');
  raceState.restore(persistedData);
}

// Smart auto-save strategy:
// - During active race: save every 1 second (precise timer recovery)
// - No active race: save only after important operations
let saveInterval = null;

function startSmartAutoSave() {
  // Clear existing interval if any
  if (saveInterval) {
    clearInterval(saveInterval);
    saveInterval = null;
  }

  // Check if there's an active race
  const currentState = raceState.getState();
  
  if (currentState.currentRace && currentState.timer) {
    // Active race: save every 1 second for precise timer recovery
    console.log('🔄 Active race detected: Auto-save every 1 second');
    saveInterval = setInterval(() => {
      const state = raceState.serialize();
      PersistenceManager.save(state);
    }, 1000);
  } else {
    // No active race: no periodic saves (only event-based saves)
    console.log('⏸️  No active race: Periodic auto-save disabled');
  }
}

// Start smart auto-save initially
startSmartAutoSave();

// Set callback to re-evaluate auto-save when race state changes
socketHandlers.setRaceStateChangeCallback(startSmartAutoSave);

// Re-evaluate auto-save strategy every 15 seconds (backup check)
setInterval(() => {
  startSmartAutoSave();
}, 15000);

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('🏁 Beachside Racetrack System Started');
  console.log(`📡 Server running on port ${PORT}`);
  console.log(`🌐 Access the system at: http://localhost:${PORT}`);
  console.log(`⚡ Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`⏱️  Race duration: ${config.RACE_DURATION_MS / 1000 / 60} minutes`);
  console.log('✅ All systems ready!');
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🔄 Shutting down server gracefully...');
  
  // Save state before shutdown
  const raceState = getRaceState();
  const state = raceState.serialize();
  PersistenceManager.save(state);
  console.log('💾 Final state saved');
  
  server.close(() => {
    console.log('✅ Server closed successfully');
    process.exit(0);
  });
});

module.exports = { app, server, io };