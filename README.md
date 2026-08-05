<div align="center">
  <h1>⚡ SyncIDE</h1>
  <p><b>Real-Time Collaborative Code Editor & Execution Environment</b></p>
  <p>Zero local toolchain required. Instant CRDT document sync, VS Code Monaco editing, and secure V8 sandboxed execution in your browser.</p>

  <p>
    <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-v20%2B-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-v19.1-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" /></a>
    <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-v7.1-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" /></a>
    <a href="https://yjs.dev/"><img src="https://img.shields.io/badge/Yjs-CRDT-D32F2F?style=for-the-badge" alt="Yjs" /></a>
    <a href="https://microsoft.github.io/monaco-editor/"><img src="https://img.shields.io/badge/Monaco_Editor-v0.52-007ACC?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Monaco Editor" /></a>
    <a href="https://docker.com"><img src="https://img.shields.io/badge/Docker-Multi--stage-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL_v3.0-blue?style=for-the-badge" alt="License" /></a>
  </p>

  <p>
    <a href="#-quick-start-5-minute-setup">Quick Start</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-features">Features</a> •
    <a href="#-api--websocket-reference">API Reference</a> •
    <a href="#-deployment">Deployment</a> •
    <a href="#-contributing">Contributing</a>
  </p>
</div>

---

## 📋 Table of Contents

- [🎯 Problem & Solution](#-problem--solution)
- [✨ Features](#-features)
- [🏗️ Architecture](#️-architecture)
- [🧰 Tech Stack](#-tech-stack)
- [🚀 Quick Start (5-Minute Setup)](#-quick-start-5-minute-setup)
- [⚙️ Environment Variables](#️-environment-variables)
- [📡 API & WebSocket Reference](#-api--websocket-reference)
- [🔒 Security Guardrails](#-security-guardrails)
- [🐳 Deployment](#-deployment)
- [📁 Project Structure](#-project-structure)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)

---

## 🎯 Problem & Solution

### The Problem
Remote pair-programming and technical interviews face three primary friction points:
1. **Sync Latency & Edit Collisions**: Traditional lock-based editors cause operational collisions, lost keystrokes, and jitter when multiple engineers edit simultaneously.
2. **Environment Setup Overhead**: Setting up matching runtimes, packages, and local compilers across developer machines consumes valuable time.
3. **Execution Security Vulnerabilities**: Running untrusted user code on shared servers opens severe remote code execution (RCE) and resource exhaustion risks.

### The Solution
**SyncIDE** delivers a zero-setup, production-ready collaborative sandbox in the browser:
- **Conflict-Free CRDT Sync**: Powered by **Yjs**, keystrokes, cursors, and selections sync peer-to-peer without central state lock contention.
- **Full VS Code Editing**: **Monaco Editor** integration brings syntax highlighting, auto-completion, minimap, multi-file workspace tabs, and keybindings.
- **Isolated V8 Code Sandbox**: User code is evaluated server-side within a isolated, memory-bounded (128 MB) and time-boxed (10s) `isolated-vm` engine with real-time streaming output logs.

---

## ✨ Features

- ⚡ **Real-Time CRDT Collaboration**: Sub-millisecond text synchronization powered by Yjs with remote presence indicators and live cursor tracking.
- 💻 **Monaco Code Editor**: Full-featured VS Code editing experience with syntax highlighting, language detection, and light/dark theme toggles.
- 🛡️ **Isolated Code Sandbox**: Run JS and TS safely on the server inside `isolated-vm` with memory limits (128 MB RAM) and execution timeouts (10s).
- 🚀 **TypeScript Ready**: Automatic, client-transparent TypeScript transpilation via `esbuild` before sandbox execution.
- 📁 **Multi-File Workspace Explorer**: Create, rename, switch between, and delete project files with automatic syntax recognition.
- 💬 **In-Session Collaborative Chat**: Built-in chat panel with unread badge tracking, browser tab notification alerts, and synced message history.
- 💬 **Line-by-Line Code Comments**: Right-click lines to add contextual inline annotations with author color badges and resolution toggles.
- 📦 **One-Click Workspace Export**: Download your entire multi-file project workspace as a structured `.zip` archive via `JSZip`.
- 💾 **WAL-Mode SQLite Storage**: Edits auto-persist to SQLite in Write-Ahead Logging mode with 1-second debounce buffers and 5-minute compaction cycles.
- 🐳 **Container & Cloud Deployment**: Docker multi-stage build ready for immediate deployment on AWS ECS Fargate, Render, or Railway.

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Clients ["Browser Clients"]
        C1["Client A (React 19 + Monaco)"]
        C2["Client B (React 19 + Monaco)"]
    end

    subgraph Transport ["Real-Time Protocol"]
        WS["WebSocket / Socket.io Protocol"]
    end

    subgraph Server ["Node.js Backend Engine"]
        YSO["YSocketIO Room Manager"]
        AUTH["Session & Capacity Guard"]
        VM["isolated-vm V8 Sandbox (128MB, 10s)"]
        ESB["esbuild Compiler"]
        PERSIST["SQLite Persistence Adapter (1s Debounce)"]
    end

    subgraph Storage ["Database Layer"]
        DB[("SQLite Database (WAL Mode)\ndatabase.sqlite")]
    end

    C1 <-->|"Yjs CRDT Sync"| WS
    C2 <-->|"Yjs CRDT Sync"| WS
    WS <--> YSO

    YSO --> AUTH
    YSO --> PERSIST
    PERSIST <--> DB

    C1 -.->|"execute event"| WS
    WS -.-> VM
    VM <--> ESB
    VM -.->|"stdout / stderr stream"| WS
```

### Protocol & Data Synchronization Flow

1. **Handshake & Auth**: Clients connect to room namespace `/yjs|{ROOM_CODE}`. The server validates 5-character alphanumeric room codes, checks capacity (`MAX_ROOM_SIZE`), and prevents username duplication.
2. **State Hydration**: Server fetches historical updates from SQLite via `dbService.js` and syncs the live `Y.Doc`.
3. **Incremental Debounced Storage**: Edits queue in memory and flush to SQLite after 1 second of inactivity. Automated 5-minute compaction keeps database size minimal.
4. **Sandboxed Code Execution**: When **Run** is clicked, code streams via WebSocket to `isolated-vm`. Standard console logs (`stdout`/`stderr`) stream back to all room collaborators in real time.

---

## 🧰 Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React 19, Vite 7 | High-performance UI rendering and instant HMR |
| **Code Editor** | Monaco Editor (`@monaco-editor/react`) | Web-based VS Code editing core |
| **CRDT Collaboration** | Yjs, `y-monaco`, `y-socket.io` | Conflict-Free Replicated Data Types engine |
| **Styling & UI** | Tailwind CSS 4, Lucide Icons | Responsive layout design and icon system |
| **Backend Runtime** | Node.js 20, Express 5 | HTTP REST API and WebSocket gateway |
| **Real-Time Network** | Socket.io 4, `y-socket.io` | Room namespace management & bi-directional streaming |
| **Execution Sandbox** | `isolated-vm`, `esbuild` | Secure isolated V8 execution & fast TS compilation |
| **Database & Storage** | SQLite 3 (`better-sqlite3`) | High-throughput WAL-mode persistent storage |
| **Containerization** | Docker (Multi-stage build) | Production container deployment packaging |

---

## 🚀 Quick Start (5-Minute Setup)

Get SyncIDE running locally in under 5 minutes.

### Prerequisites

- **Node.js** ≥ `20.x`
- **npm** ≥ `10.x`
- **Build Tools**: Python 3, Make, and C++ compiler (GCC/Clang on Linux/macOS, MSVC or Windows Build Tools on Windows) — required to build C++ native modules (`better-sqlite3` and `isolated-vm`).

### Step 1: Clone Repository

```bash
git clone https://github.com/Amruth0-0/SyncIDE.git
cd SyncIDE
```

### Step 2: Start Backend Server

```bash
cd Backend
npm install
npm run dev
```

Server will start on `http://localhost:3000`.

### Step 3: Start Frontend Application

In a new terminal window:

```bash
cd Frontend
npm install
npm run dev
```

App will launch on `http://localhost:5173`.

### Step 4: Access in Browser

Open `http://localhost:5173`, choose a username, enter any 5-character room code (e.g. `SYNC1`), and start pair-programming!

---

## ⚙️ Environment Variables

### Backend (`Backend/.env`)

| Parameter | Type | Default | Description |
| :--- | :---: | :--- | :--- |
| `PORT` | `number` | `3000` | HTTP and WebSocket server port. |
| `MAX_ROOM_SIZE` | `number` | `2` | Maximum concurrent users per room. |
| `ALLOWED_ORIGIN` | `string` | `*` | CORS origin policy (set to domain in production). |
| `ADMIN_SECRET_KEY` | `string` | _(none)_ | Admin token required for protected room management endpoints. |
| `DATABASE_PATH` | `string` | `/app/data/database.sqlite` | Path to SQLite database file. |

### Frontend (`Frontend/.env`)

| Parameter | Type | Default | Description |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | `string` | `http://localhost:3000` | Backend API server URL. Defaults to window origin in production. |

---

## 📡 API & WebSocket Reference

### REST Endpoints

#### `GET /health`
Service health check probe endpoint.
- **Response**: `{ "success": true, "message": "OK" }`

#### `GET /api/room-status/:roomCode`
Fetch active member count and capacity status.
- **Rate Limit**: 100 requests / minute per IP
- **Response**:
  ```json
  {
    "roomCode": "SYNC1",
    "activeUsersCount": 1,
    "maxRoomSize": 2,
    "isFull": false,
    "success": true
  }
  ```

#### `DELETE /api/rooms/:roomCode`
Permanently purge a room and wipe database records.
- **Headers**: `x-admin-token: <ADMIN_SECRET_KEY>`
- **Response**: `{ "success": true, "message": "Room SYNC1 deleted." }`

---

### WebSocket Protocol (`/yjs|{ROOM_CODE}` Namespace)

- `execute`: Send code for sandbox execution.
  ```json
  { "code": "console.log('Hello');", "language": "javascript" }
  ```
- `execution-started`: Broadcast to collaborators when code execution begins.
- `execution-output`: Real-time output stream chunk `{ "type": "stdout" | "stderr", "text": "Hello\n" }`.
- `execution-finished`: Broadcast when code execution finishes or times out.

---

## 🔒 Security Guardrails

- **V8 Process Isolation**: Code executes inside unprivileged `isolated-vm` contexts with zero access to Node.js core modules (`fs`, `net`, `child_process`).
- **Resource Constraints**: Capped at 128 MB RAM per isolate with a strict 10-second timeout.
- **Rate Control**: Maximum 1 concurrent execution per room and 5 code executions per minute per room.

---

## 🐳 Deployment

### Option A: Docker (Recommended)

Build and run the unified production image (serves frontend static assets directly from backend Express server):

```bash
# 1. Build image
docker build -t syncide:latest .

# 2. Run container with persistent data volume
mkdir -p $(pwd)/data
docker run -d \
  --name syncide \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -e DATABASE_PATH=/app/data/database.sqlite \
  -e MAX_ROOM_SIZE=5 \
  syncide:latest
```

Application will be available at `http://localhost:3000`.

### Option B: AWS ECS / Fargate Specifications

- **Task Scale Limit**: Must set `DesiredCount = 1` because SQLite operates in single-writer WAL mode.
- **Persistent Volume**: Attach AWS EFS to `/app/data`.
- **Load Balancer**: Enable ALB Duration-Based Sticky Sessions for Socket.io state persistence.
- **Health Check Path**: `/health` (Interval: 30s, Timeout: 5s).

---

## 📁 Project Structure

```
SyncIDE/
├── Backend/
│   ├── config/          # Environment configuration & validation
│   ├── controllers/     # Express route controllers
│   ├── jobs/            # Scheduled cleanup cron tasks (>30d stale rooms)
│   ├── middlewares/     # Auth, CORS, & rate limiting middlewares
│   ├── routes/          # API route definitions
│   ├── services/        # SQLite DB service, isolated-vm, & room logic
│   ├── sockets/         # Socket.io authentication & Yjs persistence
│   ├── utils/           # Room code validators
│   ├── server.js        # Main Express & Socket.io server entrypoint
│   └── package.json
├── Frontend/
│   ├── src/
│   │   ├── components/  # Monaco editor, Chat, Sidebar, Toolbar UI
│   │   ├── context/     # AppContext global React state & Yjs bindings
│   │   └── utils/       # JSZip export & language mapping helpers
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── ARCHITECTURE.md      # Scaling & PostgreSQL migration specification
├── dockerfile           # Production multi-stage Docker build
└── README.md            # Primary project documentation
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:
1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/my-cool-feature`.
3. Commit your changes: `git commit -m 'feat: add my cool feature'`.
4. Push to your branch: `git push origin feature/my-cool-feature`.
5. Open a Pull Request.

Please ensure your code builds cleanly (`npm run build` in Frontend) before opening PRs.

---

## 📄 License

This project is licensed under the [GNU General Public License v3.0](LICENSE).
