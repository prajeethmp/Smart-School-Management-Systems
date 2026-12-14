# 🏫 Smart School Management System (AI & ML Powered)

A full-stack enterprise school management platform: React (Vite) frontend styled with a modular **HTML & CSS design system**, Node/Express + MongoDB backend (auto-launching a persistent **WiredTiger MongoDB server on port `27017`** ready for **MongoDB Compass**), JWT auth, Excel bulk-import, **3 Embedded Generative AI workflows**, **3 Statistical Machine Learning models**, clash-free timetable generation, and free **OpenStreetMap Bus Stop Marking & Best Route Identification** (without live bus tracking).

> 🚀 **Deploying to Render?** Check out the step-by-step [Render Deployment Guide](./RENDER_DEPLOYMENT.md).

## 🚀 Key Highlights & Capabilities

### 🎨 1. Structured HTML & CSS Architecture
- **School Campus Hero Login**: Full-bleed Rustomjee Cambridge International School campus background with frosted glass styling (`backdrop-filter: saturate(180%) blur(28px)`) and clean semantic HTML.
- **Modular Structured CSS**: Organized stylesheets in `client/src/styles/` (`tokens.css`, `base.css`, `components.css`, `auth.css`, `portals.css`) using system-ui / Inter typography, translucent sidebar navigation, and refined pill status badges.
- **Modern Vector Iconography & Analytics**: Powered by `lucide-react` and interactive `Recharts` visualizations.
- **Rapid Roll Call Attendance**: 1-click "Mark All Present", "Mark All Absent", live presence percentage chips, and individual presence toggles.

### 🗺️ 2. OpenStreetMap Bus Stop Marking & Best Route Planner (Zero API Keys)
- **Interactive Stop Marking**: Admins click directly on OpenStreetMap (Leaflet) or search places via free **OSM Nominatim** to place numbered bus stops and set the school campus destination pin.
- **Best Route Identification**: Uses free **OSRM** (`/table/v1/driving` + `/route/v1/driving`) and 2-opt shortest-path optimization (with offline Haversine fallback) to reorder marked stops into the shortest road-following pickup sequence and display distance saved.
- **Student Stop & Route Viewer**: Students and parents can inspect marked bus stop locations and the best driving path on OpenStreetMap (static route planning only — no live GPS bus tracking).

### 🤖 3. Generative AI Capabilities (`/api/ai`)
Configured directly via `server/.env` (Google Gemini, Anthropic Claude, or OpenAI GPT), with an **automatic intelligent offline expert engine** when zero keys are configured:
1. **AI Homework & Quiz Builder**: Teachers input a topic & difficulty tier; AI generates structured questions, student hints, and rubrics.
2. **AI Student Report Card Remarks**: Synthesizes individualized, constructive feedback remarks based on student attendance and scores.
3. **24/7 AI Study Buddy & Doubt Solver**: Students ask curriculum questions and receive pedagogical step-by-step concept explanations.

### 🧠 4. Embedded Machine Learning Models (`/api/ml`)
Production-grade deterministic statistical & heuristic ML models embedded directly into the Node.js backend:
1. **Student Academic Risk Early-Warning Classifier**: Multivariate probabilistic risk scoring (0-100) identifying students at risk of falling behind before semester ends.
2. **Exam Performance & Final Grade Forecaster**: Weighted exponential regression projecting upcoming final exam percentage, confidence intervals, and letter grades.
3. **Smart Substitute Faculty Recommender**: Multi-criteria decision analysis (MCDA) solving timetable constraints to match ideal substitute teachers during approved leaves.

## ⚡ Quick Start

```bash
npm install
npm run dev
```

`npm install` installs **both** the server and client (via npm workspaces) and automatically creates `server/.env` and `client/.env` for you from their `.env.example` templates. `npm run dev` starts the API server (`http://localhost:5000`) and the React app (`http://localhost:5173`) together.

Open **http://localhost:5173** in your browser.

> 💡 **Zero-Config Demo School**: On first launch, a pre-seeded demo school (**Rustomjee Cambridge International School**, School ID: `RCIS01`) is ready in MongoDB (`school_management`) so you can explore every portal and inspect collections in MongoDB Compass immediately.

## 🔑 Adding your AI API key (`server/.env`)

Open **`server/.env`** in any text editor and set your preferred provider key:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/school_management
JWT_SECRET=some_long_random_string
AI_PROVIDER=gemini              # or "anthropic" or "openai"
GEMINI_API_KEY=...              # optional
ANTHROPIC_API_KEY=sk-ant-...    # optional
OPENAI_API_KEY=sk-...           # optional
```

After editing `server/.env`, restart `npm run dev` to pick up the change. If no AI key is set, all AI features and the clash-free timetable engine automatically fall back to the built-in offline engine.

## 🗄️ MongoDB Compass Desktop Setup

When `server/.env` uses `MONGO_URI=mongodb://127.0.0.1:27017/school_management`:
1. **`npm run db:start`** launches a persistent standalone **WiredTiger MongoDB 8 server on `127.0.0.1:27017`** (`server/data/mongodb/`), so MongoDB stays running even when `npm run dev` stops or restarts. (`npm run dev` calls this automatically.)
2. **`npm run db:compass`** ensures MongoDB is running, registers the **`Smart School Management`** Favorite connection inside your **MongoDB Compass** desktop app, and opens Compass directly to `school_management`.
3. Browse all 14 live collections in Compass (`schools`, `teachers`, `students`, `classmodels`, `assignments`, `timetables`, `attendances`, `marks`, `homeworks`, `leaverequests`, `routeplans`, `messages`, `studentrequests`, `resultpublications`).
4. Use **`npm run db:status`** to inspect database status and document counts, or **`npm run db:stop`** to cleanly shut down the standalone MongoDB server.

## 📦 Project Structure

```
fsd_project/
├── package.json
├── scripts/
│   ├── setup-env.js
│   └── mongo-service.js
├── server/                            # Express + MongoDB API (Port 5000)
│   └── src/
│       ├── config/                    # WiredTiger MongoDB connector
│       ├── models/                    # 14 Mongoose schemas (incl. RoutePlan)
│       ├── middleware/                # JWT auth & role guards
│       ├── routes/                    # auth, admin, teacher, student, common, ai, ml
│       └── utils/                     # aiEngine, mlEngine, osmRoutePlanner, timetableGenerator, seedDemo
└── client/                            # React (Vite) + HTML/CSS app (Port 5173)
    ├── public/assets/                 # School campus login background
    └── src/
        ├── styles/                    # Modular CSS stylesheets (tokens, base, components, auth, portals)
        ├── context/                   # AuthContext
        ├── services/                  # API client
        ├── components/                # Navbar, ProtectedRoute, RoutePlannerMap
        └── pages/
            ├── auth/                  # SchoolLogin, RegisterSchool, PortalSelect
            ├── admin/                 # Overview, Teachers, Students, Classes, Assign, Timetable, RoutePlanner, Messaging, Results, Statistics
            ├── teacher/               # Attendance, Leave, Marks, Homework, Timetable, Communication
            └── student/               # Timetable, Routes, Results, Homework, Notifications, Requests
```

## 📊 Bulk Excel Upload columns

- **Teachers**: `TeacherID, Name, Phone, Subject, Password`
- **Students**: `StudentID, ClassName, Name, Phone, Password`
- **Classes**: `ClassName, Subjects` (Subjects = comma-separated list in one cell)
