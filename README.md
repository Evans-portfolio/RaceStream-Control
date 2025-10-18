# 🏁 Beachside Racetrack System

A real-time racetrack management system built with Node.js and Socket.IO for managing races, timing laps, and displaying information to spectators at Beachside Racetrack.

---

## 🚀 How to Launch the Project

### Prerequisites
- **Node.js** (version 16 or higher)
- **npm** (comes with Node.js)

### Installation Steps

1. **Navigate to the project directory**
   ```bash
   cd racetrack
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Create a `.env` file in the project root:
   ```bash
   # Create .env file
   cp .env.example .env
   
   # Edit .env with your preferred access keys
   # For development, you can use the demo keys provided
   ```

5. **Start the server**
   ```bash
   # For production mode (10-minute races)
   npm start
   
   # For development mode (1-minute races)
   npm run dev
   ```

6. **Access the system**
   - Open your browser and go to `http://localhost:3000`
   - You'll see a list of all available interfaces

---

## ⚙️ Environment Configuration

### Understanding Development vs Production Mode

This system has two operating modes that affect race duration and system behavior:

| Feature | Development Mode | Production Mode |
|---------|-----------------|-----------------|
| **Race Duration** | 1 minute (testing) | 10 minutes (real races) |
| **Command** | `npm run dev` | `npm start` |
| **Use Case** | Testing/Development | Live racing events |
| **Error Messages** | Detailed (with stack traces) | Minimal (for security) |
| **Admin Endpoints** | Available | Disabled |

### Setting Up Your Environment

#### 1. Configure `.env` File

Create a `.env` file in the project root with these variables:

```bash
# Access Keys (Change these for security!)
RECEPTIONIST_KEY=your_receptionist_key
OBSERVER_KEY=your_observer_key
SAFETY_KEY=your_safety_key

# Server Configuration
PORT=3000

# IMPORTANT: Do NOT set NODE_ENV here!
# Let package.json scripts control the environment
```

**⚠️ Important:** Do NOT include `NODE_ENV` in your `.env` file. The npm scripts will set this automatically.

#### 2. Verify `package.json` Scripts

Your `package.json` should have these scripts:

```json
"scripts": {
    "start": "NODE_ENV=production node server.js",
    "dev": "NODE_ENV=development nodemon server.js",
    "test": "echo \"Error: no test specified\" && exit 1"
}
```

If they're missing the `NODE_ENV=` part, update them:

```bash
nano package.json
```

Add `NODE_ENV=production` to the start script and `NODE_ENV=development` to the dev script.

#### 3. Verify `config.js`

Your `config/config.js` should have conditional race duration:

```javascript
const config = {
  // Race timing configuration
  RACE_DURATION_MS: process.env.NODE_ENV === 'development' ? 60 * 1000 : 10 * 60 * 1000, // 1 min dev, 10 min prod
  
  // ... rest of configuration
};
```

If it's hard-coded to `10 * 60 * 1000`, update it to the conditional version above.

### Running in Different Modes

#### Development Mode (1-minute races)

Perfect for testing and development:

```bash
npm run dev
```

**What you'll see:**
```
⚡ Environment: development
⏱️  Race duration: 1 minutes
```

**Features:**
- ✅ Fast 1-minute races for quick testing
- ✅ Detailed error messages with stack traces
- ✅ Admin endpoints enabled (`/api/admin/reset`)
- ✅ Auto-restart on file changes (nodemon)

#### Production Mode (10-minute races)

For actual race events:

```bash
npm start
```

**What you'll see:**
```
⚡ Environment: production
⏱️  Race duration: 10 minutes
```

**Features:**
- ✅ Full 10-minute races
- ✅ Minimal error messages (security)
- ✅ Admin endpoints disabled
- ✅ Optimized for real-world use

### Troubleshooting Environment Issues

#### Problem: `npm start` shows development mode

**Symptoms:**
```
⚡ Environment: development
⏱️  Race duration: 1 minutes
```

**Cause:** Your `.env` file has `NODE_ENV=development`

**Solution:**
```bash
# Remove NODE_ENV from .env
nano .env
# Delete the line: NODE_ENV=development
```

#### Problem: Race duration doesn't change between modes

**Symptoms:**
- `npm run dev` shows 10 minutes
- `npm start` shows 10 minutes

**Cause:** `config.js` is hard-coded

**Solution:**
```bash
# Edit config.js
nano config/config.js

# Change from:
RACE_DURATION_MS: 10 * 60 * 1000,

# To:
RACE_DURATION_MS: process.env.NODE_ENV === 'development' ? 60 * 1000 : 10 * 60 * 1000,
```

#### Problem: Scripts don't set NODE_ENV

**Symptoms:**
- Environment always shows "development"
- Can't switch between modes

**Cause:** `package.json` scripts are missing `NODE_ENV=`

**Solution:**
```bash
# Edit package.json
nano package.json

# Update scripts section:
"scripts": {
    "start": "NODE_ENV=production node server.js",
    "dev": "NODE_ENV=development nodemon server.js"
}
```

### Verifying Your Setup

Run these commands to verify everything is configured correctly:

```bash
# 1. Check .env file (should NOT have NODE_ENV)
cat .env | grep NODE_ENV
# Should return nothing or error

# 2. Check package.json scripts
cat package.json | grep -A 2 '"scripts"'
# Should show NODE_ENV= in start and dev scripts

# 3. Check config.js
cat config/config.js | grep RACE_DURATION_MS
# Should show the conditional (ternary) version

# 4. Test development mode
npm run dev
# Should show: "Environment: development" and "1 minutes"

# 5. Test production mode
npm start
# Should show: "Environment: production" and "10 minutes"
```

### Quick Setup Script

Run this to auto-configure everything:

```bash
# Remove NODE_ENV from .env if it exists
grep -v "NODE_ENV" .env > .env.tmp && mv .env.tmp .env

# Verify config is correct
echo "Checking configuration..."
cat config/config.js | grep -q "process.env.NODE_ENV === 'development'" && echo "✅ config.js is correct" || echo "❌ config.js needs fixing"
cat package.json | grep -q "NODE_ENV=production" && echo "✅ package.json is correct" || echo "❌ package.json needs fixing"

echo "Setup complete! Try: npm run dev"
```

---

## 🔐 Access Keys

The system uses environment variables for security. Set these in your `.env` file:

```bash
RECEPTIONIST_KEY=your_receptionist_key
OBSERVER_KEY=your_observer_key  
SAFETY_KEY=your_safety_key
```

**Default Demo Keys** (for development):
- Receptionist: `demo_receptionist_123`
- Observer: `demo_observer_456`
- Safety Official: `demo_safety_789`

**⚠️ Security Warning:** Change these keys before deploying to production!

---

## 🖥️ System Interfaces

### Employee Interfaces (Password Protected)

1. **Front Desk** - `http://localhost:3000/front-desk`
   - **User**: Receptionist
   - **Password**: Value of `RECEPTIONIST_KEY`
   - **Functions**: Create races, add/remove drivers

2. **Race Control** - `http://localhost:3000/race-control`
   - **User**: Safety Official  
   - **Password**: Value of `SAFETY_KEY`
   - **Functions**: Start races, control flags, end races

3. **Lap-line Tracker** - `http://localhost:3000/lap-line-tracker`
   - **User**: Lap-line Observer
   - **Password**: Value of `OBSERVER_KEY`
   - **Functions**: Record lap times by pressing car number buttons

### Public Displays (No Password Required)

1. **Leader Board** - `http://localhost:8000/leader-board`
   - Shows real-time lap times and race standings
   - Displays race timer and flag status

2. **Next Race** - `http://localhost:8000/next-race`
   - Shows upcoming race participants and car assignments
   - Instructions for drivers

3. **Race Countdown** - `http://localhost:8000/race-countdown`
   - Displays race timer
   - Current race information

4. **Race Flags** - `http://localhost:8000/race-flags`
   - Full-screen flag display
   - Changes color based on race mode

---

## 📱 User Guide

### How to Use the System

#### 1. Setting Up a Race (Receptionist)

1. Go to `/front-desk` and enter the receptionist password
2. Click "Add New Race Session" 
3. Add drivers by typing names and clicking "Add Driver"
4. Drivers are automatically assigned car numbers (1-8)
5. The race appears in the "Upcoming Races" list

#### 2. Starting a Race (Safety Official)

1. Go to `/race-control` and enter the safety password
2. You'll see the next race ready to start
3. Click "Start Race" to begin the timer
4. Race mode changes to "Safe" (green flag)

#### 3. Controlling the Race (Safety Official)

During the race, you can change modes:
- **Safe** (Green): Normal racing conditions
- **Hazard** (Yellow): Caution - drive slowly  
- **Danger** (Red): Stop immediately
- **Finish** (Checkered): Race over, return to pit lane

#### 4. Recording Lap Times (Observer)

1. Go to `/lap-line-tracker` and enter the observer password
2. You'll see large buttons with car numbers (1-8)
3. Press the button for each car as it crosses the finish line
4. Lap times are automatically calculated and sent to the leaderboard

#### 5. Viewing Race Progress (Spectators)

- **Leader Board**: Shows fastest lap times, current positions, race timer
- **Race Flags**: Shows current flag color full-screen
- **Next Race**: Shows who's racing next

#### 6. Ending a Race (Safety Official)

1. When the timer expires, race automatically goes to "Finish" mode
2. Click "End Race Session" once all cars return to pit lane
3. System prepares for the next race

---

## 🛠️ Technical Details

### Architecture
- **Backend**: Node.js with Express web server
- **Real-time**: Socket.IO for live updates
- **Frontend**: HTML, CSS, JavaScript (no frameworks)
- **Data**: In-memory storage (resets on server restart)

### Race Logic
- Races last 10 minutes (production) or 1 minute (development)
- Up to 8 cars per race (numbered 1-8)
- Winner determined by fastest single lap time
- Real-time updates to all connected displays

### Security Features
- Password protection for employee interfaces
- 500ms delay on incorrect passwords
- Environment variable-based access keys

---

## 🔧 Development

### Project Structure
```
beachside-racetrack/
├── server.js              # Main server file
├── config/config.js       # Configuration settings
├── models/               # Data models
├── routes/api.js         # REST API endpoints
├── middleware/auth.js    # Authentication
├── utils/               # Utilities and Socket.IO handlers
└── public/              # Frontend files
    ├── views/           # HTML pages
    ├── css/            # Stylesheets  
    └── js/             # JavaScript files
```

### Key Features
- Real-time updates across all connected displays
- Automatic lap time calculation
- Winner determination by fastest lap
- Password protection with brute-force delay
- Persistent state across server restarts
- Smart auto-save during active races

---

## 🔧 Troubleshooting

### Server Issues

**Problem:** Server won't start
- **Check:** Environment variables are set in `.env`
- **Check:** Node.js version is 16 or higher (`node --version`)
- **Solution:** Run `npm install` to ensure all dependencies are installed

**Problem:** Port already in use
- **Check:** Another service is using port 8000
- **Solution:** Change PORT in `.env` or stop the other service

### Access Issues

**Problem:** Can't access interfaces
- **Check:** Server is running (`npm start` shows server messages)
- **Check:** Using correct URL (http://localhost:8000)
- **Check:** Firewall isn't blocking the port

3. **Authentication not working**
   - Double-check the password matches your `.env` file
   - Remember there's a 500ms delay on wrong passwords
   - Try restarting the server

4. **Real-time updates not working**
   - Check browser console for errors
   - Ensure Socket.IO connection is established
   - Try refreshing the page

5. **Wrong race duration**
   - See the Environment Configuration section above
   - Verify your `.env`, `package.json`, and `config.js` files

### Development Tips

- Use `npm run dev` for faster development (1-minute races)
- Check browser console for JavaScript errors
- Monitor server console for Socket.IO connection logs
- Use multiple browser tabs to test different interfaces simultaneously

---

## 📄 License

This project is for educational and demonstration purposes.

---

**Need Help?**
- Check browser console for errors (F12)
- Check server console for logs
- Verify all environment variables are set
- Ensure Node.js version is 16+
- Try restarting the server