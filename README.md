# Huddle Board

A live, collaborative Kanban board — join with a name and a shared code, and see every card move, edit, and creation sync instantly across everyone connected to that board, plus real-time presence avatars.

Built to demonstrate WebSocket/real-time engineering and frontend execution, not to be a full project management tool. Scope is intentionally narrow: one board per code, no accounts, no permissions.

**Live demo:** https://client-zeta-drab.vercel.app/board/DEMO

![Demo: a second user joins, moves their cursor, adds a card, edits it, and moves it to In Progress — all syncing live](docs/demo.gif)

> The backend runs on Render's free tier, which spins down after 15 minutes idle — the first load after a quiet period can take 30-60s to wake up.

---

## Features

- Join any board via a shared code — a new board is created automatically the first time a code is used
- Real-time card create / move / edit / delete, synced via Socket.io to everyone in the same board
- Optimistic UI: your own actions apply instantly and reconcile with the server in the background
- Drag-and-drop between and within columns, animated with Framer Motion — including when *other* users move a card
- **Live cursors** — every connected user's pointer renders as a colored dot+label on everyone else's screen, throttled to ~20 updates/sec
- **Activity feed** — a collapsible panel logging recent actions ("Alice added 'Fix login bug' to To Do"), seeded from history on join
- **"X is editing" indicator** — a colored ring + badge appears on a card while someone else has it open for editing
- **Undo/redo** — a local action-history stack per user; undoing an action re-sends the *inverse* mutation through the same socket path (a move-back for a move, a delete for a create, etc.), so it stays consistent with the optimistic-UI reconciliation everywhere else
- **Keyboard shortcuts** — `N` opens the new-card dialog, arrow keys move focus between cards, `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo, `Esc` closes any open modal
- Live presence avatars (initials, consistent per-session color) that update as people join/leave
- Dark mode toggle, loading skeletons, and empty states
- Tight custom color palette (not default Tailwind purple-gradient territory)

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React (Vite), Tailwind CSS v4, Framer Motion, @dnd-kit, Radix UI primitives |
| Realtime | Socket.io |
| Backend | Node.js, Express |
| Database | MongoDB (Atlas), Mongoose |
| Deployment | Vercel (client), Render (server), Atlas (DB) |

## Architecture

```
client (React/Vite)              server (Express + Socket.io)          MongoDB Atlas
     │                                     │                                │
     │  join-board {code, userName}        │                                │
     ├─────────────────────────────────────▶  find-or-create Board by code  │
     │                                     ├───────────────────────────────▶│
     │  ◀── board:state + presence ────────┤◀───────────────────────────────┤
     │      + activity history             │
     │                                     │
     │  card:create / move / update / delete (ack callback)
     ├─────────────────────────────────────▶  mutate Board doc, save
     │  ◀── ack (reconcile temp id) ───────┤
     │                                     │  broadcast to room, excluding sender
     │  ◀── card:created/moved/... ────────┤  (everyone else in the same board code)
     │                                     │  activity:new broadcasts to the WHOLE
     │  ◀── activity:new ──────────────────┤  room (including the actor) - it's a shared log
     │                                     │
     │  cursor:move / card:editing (fire-and-forget, no ack)
     ├─────────────────────────────────────▶  relay only, no state kept server-side
     │  ◀── cursor:moved / card:editing ───┤  beyond what presence already tracks
```

A single `Board` document holds its columns and cards as embedded subdocuments, so a full read is one round-trip and there's no join fan-out during real-time updates. Presence (who's connected) is **not** persisted — it lives in an in-memory `Map<boardCode, Map<socketId, {name, color}>>` on the server process and is rebuilt from socket connections, since it's inherently ephemeral. The activity log is similarly in-memory, capped at 50 entries per board.

All mutations flow through Socket.io, not REST — the acting client updates its own UI optimistically, then the server is the source of truth: it applies the change to MongoDB and broadcasts the confirmed event to every other client in the room (`socket.to(boardCode)`, not the sender). A `GET /api/boards/:code` REST route also exists as a minimal fallback for the initial page load. Live cursors and the editing indicator are pure relays with no server-side state — they piggyback on each socket's existing presence color/name.

## Data model

```js
Board {
  code: string          // unique, indexed, uppercase
  columns: [{
    name, order,
    cards: [{ title, description, order }]
  }]
}
```

## Local development

Requires Node 18+ and a MongoDB connection string (a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster works).

```bash
# server
cd server
cp .env.example .env   # fill in MONGODB_URI
npm install
npm run dev             # http://localhost:4000

# client (separate terminal)
cd client
cp .env.example .env    # VITE_API_URL, defaults to localhost:4000
npm install
npm run dev              # http://localhost:5173
```

Seed a demo board (code `DEMO`) once `server/.env` is configured:

```bash
cd server
npm run seed
```

## Deployment

- **Backend (Render)**: a `render.yaml` Blueprint at the repo root lets Render auto-detect the build/start commands and root directory (`server/`) — connect the repo via **New +** → **Blueprint** and it reads the file. Needs two env vars set in the dashboard: `MONGODB_URI` and `CLIENT_ORIGIN` (the deployed frontend's URL, for CORS + Socket.io).
- **Frontend (Vercel)**: deployed from `client/` with one build-time env var, `VITE_API_URL`, pointing at the Render backend URL. `client/vercel.json` adds a catch-all rewrite to `index.html` so direct links like `/board/ABC123` don't 404 against Vercel's static file server.
- **Database (Atlas)**: free M0 cluster. Network Access must allow `0.0.0.0/0` since Render's IPs aren't fixed.

Order matters: deploy the backend first (to get its URL for `VITE_API_URL`), then the frontend, then go back and set the backend's `CLIENT_ORIGIN` to the frontend's final URL.

## Project structure

```
server/
  src/
    config/db.js          Mongo connection
    models/Board.js        Board schema (embedded columns/cards), findOrCreate (race-safe)
    routes/boards.js        GET /api/boards/:code (fallback REST)
    sockets/index.js         Socket.io handlers: board/presence/activity, cursor + editing relays
    index.js                  Express + Socket.io entrypoint

client/
  src/
    components/             Column, BoardCard, CardModal, PresenceAvatars,
                             ActivityFeed, CursorLayer, ui/*
    context/ThemeContext.jsx  dark mode (session-persisted)
    hooks/useBoardSocket.js    socket connection, optimistic mutations, presence,
                                activity, cursors, editing state
    pages/JoinScreen.jsx        landing screen
    pages/BoardView.jsx          board, drag-and-drop, undo/redo stack, shortcuts
```

## Design decisions

- **JavaScript over TypeScript** — chosen to protect a tight build timeline; the socket event contract and Mongoose schema keep the data shape consistent without it.
- **Hand-rolled UI primitives over the shadcn CLI** — `Button`/`Dialog`/`Input` are built directly on Radix UI + `class-variance-authority` (the same foundation shadcn/ui uses) rather than running its interactive generator, which isn't practical to script non-interactively.
- **Embedded columns/cards in one document** — avoids extra round-trips on every real-time mutation; acceptable at this scale (a handful of columns/cards per board).
- **A stable `clientKey` decoupled from `_id`** — an optimistically-created card gets a temporary id that's later swapped for the server's real one; keying the card's React element by `_id` directly caused an unmount/remount crossfade right at that swap. `clientKey` stays fixed across the swap so the same component instance is preserved.
- **Undo/redo side effects run as plain statements, never inside a `setState` updater** — React can invoke an updater function more than once for a single update (dev-mode StrictMode does this on purpose, to catch exactly this), so a real side effect (a socket emit) placed there can fire more than once per click.
