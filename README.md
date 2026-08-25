# Huddle Board

A live, collaborative Kanban board — join with a name and a shared code, and see every card move, edit, and creation sync instantly across everyone connected to that board, plus real-time presence avatars.

Built to demonstrate WebSocket/real-time engineering and frontend execution, not to be a full project management tool. Scope is intentionally narrow: one board per code, no accounts, no permissions.

**Live demo:** _add deployed link here_
**Demo GIF:** _add screen recording here_

---

## Features

- Join any board via a shared code — a new board is created automatically the first time a code is used
- Real-time card create / move / edit / delete, synced via Socket.io to everyone in the same board
- Optimistic UI: your own actions apply instantly and reconcile with the server in the background
- Drag-and-drop between and within columns, animated with Framer Motion — including when *other* users move a card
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
| Deployment | Vercel (client), Render/Railway (server), Atlas (DB) |

## Architecture

```
client (React/Vite)              server (Express + Socket.io)          MongoDB Atlas
     │                                     │                                │
     │  join-board {code, userName}        │                                │
     ├─────────────────────────────────────▶  find-or-create Board by code  │
     │                                     ├───────────────────────────────▶│
     │  ◀── board:state + presence ────────┤◀───────────────────────────────┤
     │                                     │
     │  card:create / move / update / delete (ack callback)
     ├─────────────────────────────────────▶  mutate Board doc, save
     │  ◀── ack (reconcile temp id) ───────┤
     │                                     │  broadcast to room, excluding sender
     │  ◀── card:created/moved/... ────────┤  (everyone else in the same board code)
```

A single `Board` document holds its columns and cards as embedded subdocuments, so a full read is one round-trip and there's no join fan-out during real-time updates. Presence (who's connected) is **not** persisted — it lives in an in-memory `Map<boardCode, Map<socketId, {name, color}>>` on the server process and is rebuilt from socket connections, since it's inherently ephemeral.

All mutations flow through Socket.io, not REST — the acting client updates its own UI optimistically, then the server is the source of truth: it applies the change to MongoDB and broadcasts the confirmed event to every other client in the room (`socket.to(boardCode)`, not the sender). A `GET /api/boards/:code` REST route also exists as a minimal fallback for the initial page load.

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

## Project structure

```
server/
  src/
    config/db.js          Mongo connection
    models/Board.js        Board schema (embedded columns/cards)
    routes/boards.js        GET /api/boards/:code (fallback REST)
    sockets/index.js         Socket.io event handlers + in-memory presence
    index.js                  Express + Socket.io entrypoint

client/
  src/
    components/             Column, BoardCard, CardModal, PresenceAvatars, ui/*
    context/ThemeContext.jsx  dark mode (session-persisted)
    hooks/useBoardSocket.js    socket connection, optimistic mutations, presence
    pages/JoinScreen.jsx        landing screen
    pages/BoardView.jsx          board + drag-and-drop
```

## Design decisions

- **JavaScript over TypeScript** — chosen to protect a tight build timeline; the socket event contract and Mongoose schema keep the data shape consistent without it.
- **Hand-rolled UI primitives over the shadcn CLI** — `Button`/`Dialog`/`Input` are built directly on Radix UI + `class-variance-authority` (the same foundation shadcn/ui uses) rather than running its interactive generator, which isn't practical to script non-interactively.
- **Embedded columns/cards in one document** — avoids extra round-trips on every real-time mutation; acceptable at this scale (a handful of columns/cards per board).
