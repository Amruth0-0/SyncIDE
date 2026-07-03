# SyncIDE — Real-time Collaborative Pair Programming Sandbox

SyncIDE is a full-stack, browser-based collaborative code editor that enables multiple developers to write, edit, and execute JavaScript & TypeScript code together in real time. Built on **Yjs CRDTs** for conflict-free document synchronization, **Monaco Editor** for a VS Code–grade editing experience, and **isolated-vm** for secure server-side code execution, SyncIDE delivers a seamless pair-programming workflow — entirely in the browser, with zero local toolchain requirements.

---

## ✨ Features

- **Real-time collaborative editing** — Conflict-free document sync via Yjs CRDTs with live cursor and selection tracking across all connected peers.
- **Monaco Editor integration** — Full syntax highlighting, IntelliSense, minimap, and VS Code keybindings powered by `@monaco-editor/react`.
- **Secure code execution** — Run JavaScript and TypeScript directly from the editor inside a memory-limited, time-boxed `isolated-vm` sandbox on the server.
- **In-browser file explorer** — Create, rename, and delete files with automatic language detection from file extensions.
- **Room-based collaboration** — Join or create named rooms with shareable invite links and configurable participant limits.
- **In-memory chat panel** — Send messages to collaborators with unread badge tracking, synced via Yjs shared types.
- **Line-by-line code comments** — Right-click any line to add contextual comments with author attribution, color coding, and resolution status.
- **Client-side ZIP export** — Bundle and download the entire workspace as a `.zip` archive directly from the browser using JSZip.
- **Persistent storage** — Room documents and incremental edits are persisted to SQLite (WAL mode) with automatic compaction, surviving server restarts.
- **Docker-ready deployment** — Multi-stage Dockerfile with built-in health checks for production container orchestration.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client ["Browser Client"]
        A["React 19 + Vite"] --> B["Monaco Editor"]
        A --> C["Yjs Y.Doc"]
    end

    C <-->|"WebSocket (Socket.io)"| D["y-socket.io Provider"]

    subgraph Server ["Node.js Server"]
        D --> E["Express + Socket.io"]
        E --> F["Yjs Persistence Layer"]
        E --> G["isolated-vm Sandbox"]
        F --> H[("SQLite (WAL mode)")]
    end

    B -.->|"execute event"| G
    G -.->|"stdout / stderr stream"| B
```

**Data flow summary:**

1. The React client creates a `Y.Doc` and connects to the server via `y-socket.io`'s `SocketIOProvider`.
2. The server's `YSocketIO` instance manages namespace-per-room document synchronization and delegates persistence to a custom SQLite adapter.
3. Code execution requests are emitted as `execute` socket events, processed inside per-request `isolated-vm` isolates, and results are streamed back to all room participants in real time.

---

## 🧰 Technology Stack

| Layer              | Technologies                                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**       | React 19, Vite 7, Monaco Editor (`@monaco-editor/react`), Tailwind CSS 4, Yjs, y-monaco, y-socket.io (client), JSZip, file-saver, Lucide React Icons |
| **Backend**        | Node.js 20, Express 5, Socket.io 4, y-socket.io (server), isolated-vm, esbuild (TS transpilation), better-sqlite3                                    |
| **Persistence**    | SQLite 3 (WAL mode) via better-sqlite3                                                                                                               |
| **Infrastructure** | Docker (multi-stage build), AWS ECS / Fargate, ALB, EFS                                                                                              |

---

## 🚀 Local Development Quickstart

### Prerequisites

- **Node.js** ≥ 20.x
- **npm** ≥ 10.x
- Python 3, Make, and a C++ compiler (required to build `better-sqlite3` and `isolated-vm` native modules)

### 1. Clone the Repository

```bash
git clone https://github.com/Amruth0-0/SyncIDE.git
cd SyncIDE
```

### 2. Start the Backend

```bash
cd backend
npm install
npm run dev
```

The backend starts on `http://localhost:3000` by default.

**Environment variables** (all optional — sensible defaults are provided):

| Variable           | Description                        | Default                        |
| ------------------ | ---------------------------------- | ------------------------------ |
| `PORT`             | Server listen port                 | `3000`                         |
| `MAX_ROOM_SIZE`    | Max participants per room          | `2`                            |
| `ALLOWED_ORIGIN`   | CORS allowed origin                | `*`                            |
| `ADMIN_SECRET_KEY` | Secret key for admin API endpoints | `syncide-default-admin-secret` |
| `DATABASE_PATH`    | Path to SQLite database file       | `./database.sqlite`            |

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server starts on `http://localhost:5173` by default.

**Environment variables:**

| Variable       | Description        | Default                                        |
| -------------- | ------------------ | ---------------------------------------------- |
| `VITE_API_URL` | Backend server URL | Auto-detected (`http://localhost:3000` in dev) |

### 4. Open in Browser

Navigate to `http://localhost:5173`, enter a username, create or join a room, and start collaborating.

---

## 🐳 Production Docker & AWS Deployment

### A. Docker Build & Multi-Stage Deployment

The project ships with a multi-stage [Dockerfile](dockerfile) that builds the frontend, copies the production bundle into the backend's `public/` directory, and serves everything from a single container.

**Build the image:**

```bash
docker build -t syncide:latest .
```

**Run locally with persistent storage:**

```bash
# 1. Create a persistent database directory on the host machine
mkdir -p $(pwd)/data

# 2. Run container mapping the host data directory to /app/data
docker run -d \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -e DATABASE_PATH=/app/data/database.sqlite \
  -e MAX_ROOM_SIZE=2 \
  -e ALLOWED_ORIGIN="*" \
  -e ADMIN_SECRET_KEY="your-custom-admin-secret" \
  --name syncide-prod \
  syncide:latest
```

The application is accessible at `http://localhost:3000`. The SQLite database is stored on the host at `./data/database.sqlite` and survives container restarts, updates, and redeployments.

### B. AWS Cloud Deployment Specifications

Because SQLite is a file-locking serverless database and Socket.io establishes persistent stateful connections, the deployment architecture on AWS requires strict specifications:

#### 1. ECS Task Definition (Storage Volume Binding)

Attach a persistent volume to mount at `/app/data/` inside the container. If utilizing **AWS ECS Fargate**, configure and bind an **AWS EFS (Elastic File System)** access point to the task to persist the database file across container task replacements.

#### 2. Task Replica Scale Constraint

In the **AWS ECS Service Definition**, the task replica limit **must be locked to exactly `1`**:

- `DesiredCount = 1`
- `MaximumPercent = 100%`
- `MinimumHealthyPercent = 0%` (during rolling updates)

SQLite does not support distributed simultaneous writes from multiple separate container instances. Running more than one replica will cause database lock conflicts.

#### 3. Application Load Balancer (ALB) Sticky Sessions

Configure **ALB Sticky Sessions** (duration-based cookie stickiness) for the ECS Target Group. This guarantees that WebSocket connections and polling requests from a user are consistently routed to the same active container, preventing connection drops and synchronization failures.

#### 4. Target Group Health Check Configuration

Configure the Target Group health checks to probe the built-in HTTP health endpoint:

| Setting                 | Value                     |
| ----------------------- | ------------------------- |
| **Path**                | `/health`                 |
| **Success Codes**       | `200`                     |
| **Interval**            | `30` seconds              |
| **Timeout**             | `5` seconds               |
| **Healthy Threshold**   | `3` consecutive successes |
| **Unhealthy Threshold** | `3` consecutive failures  |

### C. Production Environment Variables

| Variable           | Description                               | Default                        | Production Recommendation                                                  |
| ------------------ | ----------------------------------------- | ------------------------------ | -------------------------------------------------------------------------- |
| `PORT`             | Node server listen port                   | `3000`                         | Leave as `3000` (mapped via container port routing).                       |
| `MAX_ROOM_SIZE`    | Max collaborative editors per room        | `2`                            | Set to your plan limit (e.g. `2` or `5`).                                  |
| `ALLOWED_ORIGIN`   | Allowed client CORS origin                | `*`                            | **Restrict** to your frontend domain (e.g. `https://syncide.example.com`). |
| `ADMIN_SECRET_KEY` | Admin authorization key for room deletion | `syncide-default-admin-secret` | **Replace** with a cryptographically strong UUID or secret.                |
| `DATABASE_PATH`    | Storage location of the SQLite database   | `./database.sqlite`            | Set to `/app/data/database.sqlite` to align with Docker volume mounts.     |

---

## 📡 API & WebSocket Events Reference

### REST Endpoints

| Method   | Path                         | Description                                                                                                 | Auth                                                  |
| -------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `GET`    | `/health`                    | Service health check. Returns `{ success: true, message: "OK" }`.                                           | None                                                  |
| `GET`    | `/api/room-status/:roomCode` | Returns active user count, capacity, and whether the room is full. Rate-limited to 100 requests/min per IP. | None                                                  |
| `DELETE` | `/api/rooms/:roomCode`       | Permanently deletes a room and all its persisted document data. Disconnects active users.                   | `x-admin-token` header must match `ADMIN_SECRET_KEY`. |

### WebSocket Events (Socket.io — `/yjs|{ROOM_CODE}` namespace)

| Direction       | Event                | Payload                                                    | Description                                                |
| --------------- | -------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| Client → Server | `execute`            | `{ code: string, language: "javascript" \| "typescript" }` | Submits code for sandboxed execution.                      |
| Server → Client | `execution-started`  | _(none)_                                                   | Broadcast to all room members — locks the Run button UI.   |
| Server → Client | `execution-output`   | `{ type: "stdout" \| "stderr", text: string }`             | Streamed output chunks from the sandbox runner.            |
| Server → Client | `execution-finished` | _(none)_                                                   | Broadcast to all room members — unlocks the Run button UI. |

---

## 📁 Project Structure

```
SyncIDE/
├── backend/
│   ├── config/          # Environment variable parsing & validation
│   ├── controllers/     # Express route handlers (room status, deletion)
│   ├── jobs/            # Scheduled cleanup tasks (inactive room purging)
│   ├── middlewares/     # CORS policy, IP rate limiting
│   ├── routes/          # Express router definitions
│   ├── services/        # SQLite database service, isolated-vm sandbox
│   ├── sockets/         # Socket.io setup, Yjs persistence adapter
│   ├── utils/           # Validators and shared utilities
│   ├── server.js        # Application entry point
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/  # React UI components (Editor, Sidebar, Chat, etc.)
│   │   ├── context/     # AppContext provider (state, Yjs bindings, socket logic)
│   │   └── utils/       # Language detection, workspace export helpers
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── dockerfile           # Multi-stage production build
├── .dockerignore
└── .gitignore
```
