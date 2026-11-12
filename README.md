# Seyal (செயல்) — All-in-One Multi-User Productivity MERN PWA Platform

> **"Seyal"** *(Tamil: செயல் — meaning Action, Deed, Execution)* is a full-stack, multi-user productivity platform engineered with the MERN stack (MongoDB, Express, React, Node.js), Tailwind CSS, Lucide icons, synthesized Web Audio, and Progressive Web App (PWA) capabilities.

---

## 🌟 10 Core Modules

1. **Dashboard**
   - High-level overview with time-based greetings ("Good morning / afternoon / evening").
   - Live Productivity Score gauge, today's focus hours, pending vs completed tasks.
   - Interactive quick-complete task list and 1-click habit checkmark strip.
   - Upcoming reminders and active alarms feed.
   - Instant launch actions (Start Pomodoro, Add Task, New Note).

2. **Interactive Calendar**
   - Month, Week, and Day views with fluid navigation.
   - Schedule events with custom time spans, categories (Work, Personal, Urgent, Meeting), color-coding, and location.
   - Day cell badges and event inspector modal.

3. **Notes & Ideas**
   - Categorized card-based note taking with rich markdown text.
   - Pin important notes to the top.
   - Category filtering and real-time search.
   - Six vibrant accent themes per note.

4. **Smart Reminders**
   - Time-sensitive reminders with priority levels (`urgent`, `high`, `medium`, `low`).
   - One-time or recurring scheduling (`daily`, `weekly`, `monthly`).
   - Visual countdowns and overdue tags.
   - Integrated browser push notifications and audio alert chimes.

5. **Alarms & Chimes**
   - Full digital clock with live pulsing colon display.
   - Recurring weekday toggles (`Mon` - `Sun`).
   - Multi-tone Web Audio synthesizer (Classic Bell, Digital Beep, Melodic Chime, Gentle Pulse).
   - Audio ring modal with Snooze (5m) and Dismiss options.

6. **To-Do Manager**
   - Dual view modes: **Kanban Board** (To Do, In Progress, Completed) and **List View**.
   - Nested subtasks with real-time completion progress meters.
   - Priority tags, due dates, and project categories.
   - Confetti celebration animation upon task completion.

7. **Habit Tracker**
   - Daily and weekly habit routines.
   - Interactive 7-day completion bubbles.
   - Automatic streak calculation (`🔥 Current Streak` and `🏆 All-Time Record`).
   - Target frequency goals (e.g. 7 days/wk, 5 days/wk).

8. **Focus Timer & Pomodoro**
   - 25m Focus, 5m Short Break, and 15m Long Break intervals with custom options.
   - Animated SVG circular progress ring.
   - Built-in ambient background noise synthesizer (Soothing Rain, White Noise, Gentle Clock Tick).
   - Automatic logging of completed focus sessions to analytics.
   - Confetti celebration & bell sound on completion.

9. **Productivity Analytics**
   - Dynamic 0–100 Productivity Score formula based on task completion, habit consistency, and focus minutes.
   - 7-day performance trend bar chart.
   - Task completion ratio & priority distribution breakdown.
   - Weekly focus hour totals.

10. **Profile & Settings**
    - User details (Name, Bio, Avatar seed, Timezone).
    - 4 Visual Themes: **Dark Slate**, **Crisp Light**, **Cyberpunk Neon**, and **Emerald Forest**.
    - Audio synthesis volume & chime controls.
    - Custom Pomodoro interval defaults.
    - Security (Password change).
    - Full workspace data export (Download as JSON).

---

## 📱 Progressive Web App (PWA) Features

- **Installable on Any Device**: Includes `manifest.json`, high-res icons, and an automatic `beforeinstallprompt` banner.
- **Service Worker (`sw.js`)**: Caches static assets for offline performance.
- **Mobile Optimized**: Responsive sidebar on desktop, bottom navigation dock on mobile, touch-friendly controls.
- **Audio Synthesis**: Pure Web Audio API sounds that require no external media downloads and work offline.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js** v18+ (tested on v24)
- **MongoDB** (Optional: local MongoDB or MongoDB Atlas URI. If neither is running, Seyal automatically defaults to an embedded zero-config datastore!).

### 2. Installation
Clone or navigate to the repository:
```bash
# Install all dependencies (root, server, client)
npm run install:all
```

### 3. Environment Variables
Create or verify `server/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/seyal
JWT_SECRET=seyal_super_secret_jwt_token_key_productivity_2026
NODE_ENV=development
```

### 4. Running the Application

#### Option A: Full Development Mode (Hot Reload)
```bash
npm run dev
```
- Client runs on `http://localhost:3000`
- Backend API runs on `http://localhost:5000`

#### Option B: Unified Production Server
```bash
npm run build
npm start
```
- Open `http://localhost:5000` to access the entire application!

#### Option C: 1-Click Test Drive
Click the **"1-Click Test Drive (Demo Account)"** button on the login screen to explore with pre-populated tasks, habits, calendar events, notes, and alarms!

---

## 🔒 Multi-User & Security Architecture

- **Password Hashing**: Passwords are encrypted using `bcryptjs` with salt rounds.
- **JWT Authentication**: Secure Bearer tokens with 30-day expiration.
- **Multi-Tenant Scoping**: All database operations (`Todo`, `Note`, `Reminder`, `Alarm`, `Habit`, `Event`, `FocusSession`) are strictly isolated by `userId`.
- **Zero-Config Resilient Store**: If MongoDB is not detected, Seyal falls back seamlessly to an internal JSON persistence store (`server/data/seyal_store.json`), allowing tests and deployments to run without database configuration hurdles.
