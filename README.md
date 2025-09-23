# 🏁 Beachside Racetrack System

A real-time racetrack management system built with Node.js and Socket.IO for managing races, timing laps, and informing spectators at Beachside Racetrack.

## 🚀 Quick Start

### Prerequisites
- Node.js (version 16 or higher)
- npm (comes with Node.js)

### Installation

1. **Clone or download the project files**
2. **Navigate to the project directory**
   ```bash
   cd beachside-racetrack
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Set up environment variables**
   ```bash
   # Copy the example environment file
   cp .env.example .env
   
   # Edit .env with your preferred access keys
   # For development, you can use the demo keys provided
   ```

5. **Start the server**
   ```bash
   # For production (10-minute races)
   npm start
   
   # For development (1-minute races)
   npm run dev
   ```

6. **Access the system**
   - Open your browser and go to `http://localhost:3000`
   - You'll see a list of all available interfaces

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

1. **Leader Board** - `http://localhost:3000/leader-board`
   - Shows real-time lap times and race standings
   - Displays race timer and flag status

2. **Next Race** - `http://localhost:3000/next-race`
   - Shows upcoming race participants and car assignments
   - Instructions for drivers

3. **Race Countdown** - `http://localhost:3000/race-countdown`
   - Displays race timer
   - Current race information

4. **Race Flags** - `http://localhost:3000/race-flags`
   - Full-screen flag display
   - Changes color based on race mode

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
3. Click "Start Race" to begin the 10-minute (or 1-minute in dev) timer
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

### Adding New Features

1. **Server-side**: Add logic to `utils/socketHandlers.js`
2. **Client-side**: Add JavaScript to appropriate files in `public/js/`
3. **Styling**: Add CSS to files in `public/css/`
4. **Real-time updates**: Use Socket.IO events

## 🐛 Troubleshooting

### Common Issues

1. **Server won't start**
   - Check that all environment variables are set
   - Ensure Node.js version is 16 or higher
   - Run `npm install` to install dependencies

2. **Can't access interfaces**
   - Make sure server is running (`npm start` or `npm run dev`)
   - Check that you're using the correct port (default 3000)
   - Verify firewall isn't blocking the port

3. **Authentication not working**
   - Double-check the password matches your `.env` file
   - Remember there's a 500ms delay on wrong passwords
   - Try restarting the server

4. **Real-time updates not working**
   - Check browser console for errors
   - Ensure Socket.IO connection is established
   - Try refreshing the page

### Development Tips

- Use `npm run dev` for faster development (1-minute races)
- Check browser console for JavaScript errors
- Monitor server console for Socket.IO connection logs
- Use multiple browser tabs to test different interfaces simultaneously

## 📄 License

This project is for educational and demonstration purposes.

---

**Need Help?** 
- Check the browser console for errors
- Look at server console logs
- Ensure all environment variables are properly set