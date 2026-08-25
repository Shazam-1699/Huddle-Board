import { Board } from "../models/Board.js";

// boardCode -> Map<socketId, { name, color }>
const presence = new Map();

// boardCode -> Array<{ id, message, timestamp }>, most recent last, capped
const activityLogs = new Map();
const MAX_ACTIVITY_ENTRIES = 50;

const AVATAR_COLORS = [
  "#F97362", "#4C9F70", "#4A7CF6", "#E0A93C",
  "#B368D9", "#38B6C7", "#E0637A", "#7C9E4C",
];

function colorForIndex(i) {
  return AVATAR_COLORS[i % AVATAR_COLORS.length];
}

function getRoomPresence(boardCode) {
  if (!presence.has(boardCode)) {
    presence.set(boardCode, new Map());
  }
  return presence.get(boardCode);
}

function presenceList(boardCode) {
  return Array.from(getRoomPresence(boardCode).entries()).map(([socketId, user]) => ({
    socketId,
    ...user,
  }));
}

function getActivityLog(boardCode) {
  if (!activityLogs.has(boardCode)) {
    activityLogs.set(boardCode, []);
  }
  return activityLogs.get(boardCode);
}

function recordActivity(io, boardCode, message) {
  const log = getActivityLog(boardCode);
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    message,
    timestamp: Date.now(),
  };
  log.push(entry);
  if (log.length > MAX_ACTIVITY_ENTRIES) log.splice(0, log.length - MAX_ACTIVITY_ENTRIES);
  io.to(boardCode).emit("activity:new", entry);
}

export function registerSocketHandlers(io) {
  io.on("connection", (socket) => {
    let joinedCode = null;

    function actorName() {
      if (!joinedCode) return "Someone";
      return getRoomPresence(joinedCode).get(socket.id)?.name || "Someone";
    }

    socket.on("join-board", async ({ code, userName }, callback) => {
      try {
        const normalizedCode = normalize(code);
        if (!normalizedCode) {
          return callback?.({ error: "Board code is required" });
        }

        let board = await Board.findOne({ code: normalizedCode });
        if (!board) {
          board = await Board.createWithDefaults(normalizedCode);
        }

        joinedCode = normalizedCode;
        socket.join(normalizedCode);

        const room = getRoomPresence(normalizedCode);
        const color = colorForIndex(room.size);
        const name = String(userName || "Anonymous").trim().slice(0, 40) || "Anonymous";
        room.set(socket.id, { name, color });

        callback?.({
          board,
          presence: presenceList(normalizedCode),
          activity: getActivityLog(normalizedCode),
        });

        socket.to(normalizedCode).emit("user:joined", {
          socketId: socket.id,
          name,
          color,
        });
      } catch (err) {
        console.error("join-board failed", err);
        callback?.({ error: "Failed to join board" });
      }
    });

    socket.on("card:create", async ({ boardCode, columnId, title, description }, callback) => {
      try {
        const trimmedTitle = String(title || "").trim();
        if (!trimmedTitle) return callback?.({ error: "Title is required" });

        const board = await Board.findOne({ code: normalize(boardCode) });
        const column = board?.columns.id(columnId);
        if (!column) return callback?.({ error: "Column not found" });

        column.cards.push({
          title: trimmedTitle,
          description: String(description || "").trim(),
          order: column.cards.length,
        });
        await board.save();

        const card = column.cards[column.cards.length - 1];
        callback?.({ card, columnId });
        socket.to(board.code).emit("card:created", { columnId, card });
        recordActivity(io, board.code, `${actorName()} added "${card.title}" to ${column.name}`);
      } catch (err) {
        console.error("card:create failed", err);
        callback?.({ error: "Failed to create card" });
      }
    });

    socket.on("card:move", async ({ boardCode, cardId, fromColumnId, toColumnId, newIndex }, callback) => {
      try {
        const board = await Board.findOne({ code: normalize(boardCode) });
        const fromColumn = board?.columns.id(fromColumnId);
        const toColumn = board?.columns.id(toColumnId);
        if (!fromColumn || !toColumn) return callback?.({ error: "Column not found" });

        const cardIdx = fromColumn.cards.findIndex((c) => c._id.toString() === cardId);
        if (cardIdx === -1) return callback?.({ error: "Card not found" });

        const [card] = fromColumn.cards.splice(cardIdx, 1);
        const insertAt = Math.max(0, Math.min(newIndex, toColumn.cards.length));
        toColumn.cards.splice(insertAt, 0, card);

        fromColumn.cards.forEach((c, i) => (c.order = i));
        toColumn.cards.forEach((c, i) => (c.order = i));
        await board.save();

        callback?.({ ok: true });
        socket.to(board.code).emit("card:moved", { cardId, fromColumnId, toColumnId, newIndex: insertAt });
        if (fromColumnId !== toColumnId) {
          recordActivity(io, board.code, `${actorName()} moved "${card.title}" to ${toColumn.name}`);
        }
      } catch (err) {
        console.error("card:move failed", err);
        callback?.({ error: "Failed to move card" });
      }
    });

    socket.on("card:update", async ({ boardCode, cardId, updates }, callback) => {
      try {
        const board = await Board.findOne({ code: normalize(boardCode) });
        const card = findCard(board, cardId);
        if (!card) return callback?.({ error: "Card not found" });

        if (typeof updates?.title === "string") card.title = updates.title.trim();
        if (typeof updates?.description === "string") card.description = updates.description.trim();
        await board.save();

        callback?.({ ok: true });
        socket.to(board.code).emit("card:updated", { cardId, updates });
        recordActivity(io, board.code, `${actorName()} edited "${card.title}"`);
      } catch (err) {
        console.error("card:update failed", err);
        callback?.({ error: "Failed to update card" });
      }
    });

    socket.on("card:delete", async ({ boardCode, cardId }, callback) => {
      try {
        const board = await Board.findOne({ code: normalize(boardCode) });
        const column = board?.columns.find((col) => col.cards.some((c) => c._id.toString() === cardId));
        if (!column) return callback?.({ error: "Card not found" });

        const card = column.cards.id(cardId);
        const title = card.title;
        column.cards.pull(cardId);
        column.cards.forEach((c, i) => (c.order = i));
        await board.save();

        callback?.({ ok: true });
        socket.to(board.code).emit("card:deleted", { cardId });
        recordActivity(io, board.code, `${actorName()} deleted "${title}"`);
      } catch (err) {
        console.error("card:delete failed", err);
        callback?.({ error: "Failed to delete card" });
      }
    });

    socket.on("cursor:move", ({ boardCode, x, y }) => {
      const code = normalize(boardCode) || joinedCode;
      if (!code) return;
      const user = getRoomPresence(code).get(socket.id);
      if (!user) return;
      socket.to(code).emit("cursor:moved", { socketId: socket.id, x, y, color: user.color, name: user.name });
    });

    socket.on("card:editing", ({ boardCode, cardId, editing }) => {
      const code = normalize(boardCode) || joinedCode;
      if (!code) return;
      const user = getRoomPresence(code).get(socket.id);
      if (!user) return;
      socket.to(code).emit("card:editing", {
        socketId: socket.id,
        cardId,
        editing,
        name: user.name,
        color: user.color,
      });
    });

    socket.on("leave-board", ({ boardCode }) => {
      const code = normalize(boardCode) || joinedCode;
      if (!code) return;
      const room = getRoomPresence(code);
      room.delete(socket.id);
      socket.to(code).emit("user:left", { socketId: socket.id });
      socket.leave(code);
    });

    socket.on("disconnect", () => {
      if (!joinedCode) return;
      const room = getRoomPresence(joinedCode);
      room.delete(socket.id);
      socket.to(joinedCode).emit("user:left", { socketId: socket.id });
    });
  });
}

function normalize(code) {
  return String(code || "").trim().toUpperCase();
}

function findCard(board, cardId) {
  for (const column of board?.columns || []) {
    const card = column.cards.id(cardId);
    if (card) return card;
  }
  return null;
}
