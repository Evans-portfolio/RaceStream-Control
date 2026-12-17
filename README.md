# RaceStream Control

**Node.js · Express · Socket.IO**

Race staff register drivers, record laps and control race flags. Socket.IO sends updates to public displays so spectators can follow lap times and see who races next.

*The screenshots use fictional demo data.*

## Compare lap times and gaps on the leaderboard

![Compare lap times and gaps on the leaderboard](screenshots/results.png)

## Check the next heat and car assignments

![Check the next heat and car assignments](screenshots/grid.png)

## 🎯 Features

### Employee Interfaces (Password Protected)
- **Front Desk** 🖥️ - Race creation and driver registration (Receptionist)
- **Race Control** 🚦 - Race mode management and flag control (Safety Official)
- **Lap-line Tracker** ⏱️ - Real-time lap counting and tracking (Observer)

### Public Displays
- **Leader Board** 🏆 - Live race rankings and driver standings
- **Next Race** 📋 - Upcoming race information and driver assignments
- **Race Countdown** ⏰ - Live race timer and status display
- **Race Flags** 🚩 - Current flag status and race mode

### Core Capabilities
- ✅ Real-time race state synchronization across all interfaces
- ✅ Multi-role authentication system with role-specific access
- ✅ Persistent state management with auto-recovery
- ✅ Smart auto-save (1s during races, event-based otherwise)
- ✅ Live WebSocket communication for instant updates
- ✅ Configurable race modes (Safe, Hazard, Danger, Finish)
- ✅ Development and production environment support

## 📋 Prerequisites

- **Node.js** >= 16.0.0
- **npm** (comes with Node.js)

## 🚀 Installation

### 1. Clone or Download the Project

```bash
git clone https://gitea.kood.tech/evanschepkwony1/racetrack
cd racestream-control
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```env
# Server Configuration
PORT=8000
NODE_ENV=development

# Authentication Keys (CHANGE THESE IN PRODUCTION!)
RECEPTIONIST_KEY=your_receptionist_password_here
OBSERVER_KEY=your_observer_password_here
SAFETY_KEY=your_safety_password_here

# Race Configuration (Optional)
RACE_DURATION_MS=600000
MAX_CARS=10
```

**⚠️ Security Note:** Always change default passwords in production!

### 4. Start the Server

**Development Mode** (with auto-restart):
```bash
npm run dev
```

**Production Mode**:
```bash
npm start
```

## 🌐 Accessing the System

Once the server is running, open your browser and navigate to:

```
http://localhost:8000
```

This will show the main index page with links to all interfaces.

### Direct Interface URLs

- **Main Index**: `http://localhost:8000/`
- **Front Desk**: `http://localhost:8000/front-desk`
- **Race Control**: `http://localhost:8000/race-control`
- **Lap-line Tracker**: `http://localhost:8000/lap-line-tracker`
- **Leader Board**: `http://localhost:8000/leader-board`
- **Next Race**: `http://localhost:8000/next-race`
- **Race Countdown**: `http://localhost:8000/race-countdown`
- **Race Flags**: `http://localhost:8000/race-flags`

## 📁 Project Structure

```
racestream-control/
│
├── server.js                 # Main server entry point
├── package.json              # Project dependencies
├── .env                      # Environment variables (create this)
│
├── config/
│   └── config.js            # System configuration
│
├── models/
│   ├── RaceState.js         # Central race state management
│   ├── Race.js              # Race model
│   └── Driver.js            # Driver model
│
├── routes/
│   └── api.js               # REST API endpoints
│
├── middleware/
│   └── auth.js              # Authentication middleware
│
├── utils/
│   ├── socketHandlers.js    # WebSocket event handlers
│   └── persistence.js       # State persistence manager
│
└── public/
    ├── views/               # HTML interface files
    │   ├── index.html
    │   ├── front-desk.html
    │   ├── race-control.html
    │   ├── lap-line-tracker.html
    │   ├── leader-board.html
    │   ├── next-race.html
    │   ├── race-countdown.html
    │   └── race-flags.html
    │
    ├── css/                 # Stylesheets
    │   ├── common.css       # Shared styles
    │   ├── display.css      # Public display styles
    │   └── interface.css    # Employee interface styles
    │
    └── js/                  # Client-side JavaScript
        └── shared.js        # Shared utilities
```

## 🔧 Configuration

### Race Settings

Edit `config/config.js` to customize:

```javascript
module.exports = {
  MAX_CARS: 8,                    // Maximum cars per race
  RACE_DURATION_MS: 600000,        // Race duration (10 minutes)
  CAR_NUMBERS: [1,2,3,4,5,6,7,8,9,10], // Available car numbers
  RACE_MODES: ['preparing', 'safe', 'hazard', 'danger', 'finish', 'ended']
};
```

### Development vs Production

**Development Mode** (1-minute races):
```bash
NODE_ENV=development npm run dev
```

**Production Mode** (10-minute races):
```bash
NODE_ENV=production npm start
```

## 📡 API Endpoints

### Public Endpoints

```
GET  /api/health          # System health check
GET  /api/config          # System configuration
GET  /api/race-state      # Current race state
GET  /api/statistics      # Race statistics
```

### Protected Endpoints (Require Authentication)

**Receptionist Only:**
```
POST /api/races           # Create new race
PUT  /api/races/next      # Update next race
```

**Observer Only:**
```
POST /api/laps            # Record a lap
```

**Safety Official Only:**
```
PUT  /api/races/mode      # Change race mode
POST /api/races/start     # Start race
POST /api/races/stop      # Stop race
```

## 🔌 WebSocket Events

### Client → Server
- `join-room` - Join a specific room for updates
- `create-race` - Create a new race (Receptionist)
- `start-race` - Start the current race (Safety)
- `change-mode` - Change race mode (Safety)
- `record-lap` - Record a driver lap (Observer)

### Server → Client
- `race-state-update` - Full race state update
- `timer-update` - Race timer tick
- `lap-recorded` - Lap successfully recorded
- `race-started` - Race has started
- `race-ended` - Race has ended

## 💾 Data Persistence

The system automatically saves race state to `data/race-state.json`:

- **During active races**: Saves every 1 second for timer precision
- **When idle**: Saves only after significant events
- **On shutdown**: Saves final state gracefully

State is automatically restored when the server restarts.

## 🛠️ Troubleshooting

### Server Won't Start

**Error: Missing environment variables**
```
✗ Create a .env file with required keys:
  RECEPTIONIST_KEY, OBSERVER_KEY, SAFETY_KEY
```

**Error: Port already in use**
```
✗ Change the PORT in your .env file or stop the process using port 8000
```

### Authentication Issues

**Can't log in to employee interfaces**
```
✗ Check that your .env file has the correct authentication keys
✗ Clear browser cache and try again
```

### Display Not Updating

**Public displays showing old data**
```
✗ Check browser console for WebSocket connection errors
✗ Verify server is running
✗ Refresh the page (Ctrl+F5 / Cmd+Shift+R)
```

## 🎮 Usage Workflow

### 1. Create a Race (Front Desk)
- Log in with receptionist password
- Enter race name
- Add drivers with car assignments
- Save as "Next Race"

### 2. Start the Race (Race Control)
- Log in with safety official password
- Review next race details
- Click "Start Race" when ready
- Race timer begins, mode changes to "Safe"

### 3. Track Laps (Lap-line Tracker)
- Log in with observer password
- Click car numbers as they cross the lap line
- System automatically tracks lap times and counts

### 4. Manage Race Flags (Race Control)
- Change modes based on track conditions:
  - **Safe** 🟢 - Normal racing
  - **Hazard** 🟡 - Caution, reduced speed
  - **Danger** 🔴 - Extreme caution, slow down
  - **Finish** 🏁 - Race ending, checkered flag

### 5. End the Race (Automatic/Manual)
- Race ends automatically after configured duration
- Can be ended early via Race Control
- Final results displayed on Leader Board

## 🎨 Customization

### Changing Colors/Themes

Edit `public/css/common.css` for global theme changes:

```css
:root {
  --racing-green-light: #4CAF50;
  --racing-orange: #FF6B35;
  --flag-safe: #4CAF50;
  --flag-hazard: #FFC107;
  --flag-danger: #f44336;
}
```

### Modifying Race Duration

Edit `.env`:
```env
RACE_DURATION_MS=600000  # 10 minutes in milliseconds
```

Or use development mode for 1-minute races during testing.

## 📊 System Requirements

### Minimum
- CPU: 1 GHz dual-core
- RAM: 512 MB
- Storage: 100 MB
- Network: 10 Mbps

### Recommended
- CPU: 2 GHz quad-core
- RAM: 2 GB
- Storage: 500 MB
- Network: 100 Mbps

## 🔐 Security Best Practices

1. **Change default passwords** in production
2. **Use HTTPS** in production environments
3. **Restrict network access** to trusted devices
4. **Regularly update** dependencies
5. **Monitor logs** for suspicious activity

## 🆘 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review server logs in the console
3. Check browser console for client-side errors
4. Verify all environment variables are set correctly

## 📝 License

MIT License - See LICENSE file for details

## 👥 Credits

Member


Oleg Synelnykov & Evans Chepkwony

---

**Happy Racing! 🏁**