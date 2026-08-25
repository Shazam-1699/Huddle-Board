import { useEffect, useRef, useState } from "react";
import { getSocket } from "../lib/socket";

const CURSOR_THROTTLE_MS = 50;
const MAX_ACTIVITY_ENTRIES = 50;

function withCardInColumn(columns, columnId, updater) {
  return columns.map((col) => (col._id === columnId ? { ...col, cards: updater(col.cards) } : col));
}

function removeCardEverywhere(columns, cardId) {
  return columns.map((col) => ({ ...col, cards: col.cards.filter((c) => c._id !== cardId) }));
}

function updateCardEverywhere(columns, cardId, updates) {
  return columns.map((col) => ({
    ...col,
    cards: col.cards.map((c) => (c._id === cardId ? { ...c, ...updates } : c)),
  }));
}

function spliceCardBetweenColumns(columns, cardId, fromColumnId, toColumnId, newIndex) {
  const next = columns.map((col) => ({ ...col, cards: [...col.cards] }));
  const fromCol = next.find((c) => c._id === fromColumnId);
  const toCol = next.find((c) => c._id === toColumnId);
  if (!fromCol || !toCol) return columns;
  const idx = fromCol.cards.findIndex((c) => c._id === cardId);
  if (idx === -1) return columns;
  const [card] = fromCol.cards.splice(idx, 1);
  toCol.cards.splice(Math.max(0, Math.min(newIndex, toCol.cards.length)), 0, card);
  return next;
}

export function useBoardSocket(code, userName) {
  const [board, setBoard] = useState(null);
  const [presence, setPresence] = useState([]);
  const [activity, setActivity] = useState([]);
  const [cursors, setCursors] = useState({});
  const [editingByCard, setEditingByCard] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);
  const lastCursorSentRef = useRef(0);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    setLoading(true);
    setError(null);

    function onCardCreated({ columnId, card }) {
      setBoard((prev) =>
        prev ? { ...prev, columns: withCardInColumn(prev.columns, columnId, (cards) => [...cards, card]) } : prev
      );
    }

    function onCardMoved({ cardId, fromColumnId, toColumnId, newIndex }) {
      setBoard((prev) =>
        prev ? { ...prev, columns: spliceCardBetweenColumns(prev.columns, cardId, fromColumnId, toColumnId, newIndex) } : prev
      );
    }

    function onCardUpdated({ cardId, updates }) {
      setBoard((prev) => (prev ? { ...prev, columns: updateCardEverywhere(prev.columns, cardId, updates) } : prev));
    }

    function onCardDeleted({ cardId }) {
      setBoard((prev) => (prev ? { ...prev, columns: removeCardEverywhere(prev.columns, cardId) } : prev));
    }

    function onUserJoined(user) {
      setPresence((prev) => [...prev.filter((u) => u.socketId !== user.socketId), user]);
    }

    function onUserLeft({ socketId }) {
      setPresence((prev) => prev.filter((u) => u.socketId !== socketId));
      setCursors((prev) => {
        if (!(socketId in prev)) return prev;
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
      setEditingByCard((prev) => {
        const next = {};
        let changed = false;
        for (const [cardId, editor] of Object.entries(prev)) {
          if (editor.socketId === socketId) {
            changed = true;
          } else {
            next[cardId] = editor;
          }
        }
        return changed ? next : prev;
      });
    }

    function onActivityNew(entry) {
      setActivity((prev) => [...prev, entry].slice(-MAX_ACTIVITY_ENTRIES));
    }

    function onCursorMoved({ socketId, x, y, color, name }) {
      setCursors((prev) => ({ ...prev, [socketId]: { x, y, color, name } }));
    }

    function onCardEditing({ socketId, cardId, editing, name, color }) {
      setEditingByCard((prev) => {
        const next = { ...prev };
        if (editing) {
          next[cardId] = { socketId, name, color };
        } else if (next[cardId]?.socketId === socketId) {
          delete next[cardId];
        }
        return next;
      });
    }

    socket.on("card:created", onCardCreated);
    socket.on("card:moved", onCardMoved);
    socket.on("card:updated", onCardUpdated);
    socket.on("card:deleted", onCardDeleted);
    socket.on("user:joined", onUserJoined);
    socket.on("user:left", onUserLeft);
    socket.on("activity:new", onActivityNew);
    socket.on("cursor:moved", onCursorMoved);
    socket.on("card:editing", onCardEditing);

    let cancelled = false;

    socket.connect();
    socket.emit("join-board", { code, userName }, (res) => {
      // Guards against React StrictMode's mount/cleanup/remount in dev: the
      // first mount's join-board can still resolve after its own cleanup
      // already fired (e.g. a second, real join-board raced ahead of it).
      if (cancelled) return;
      if (res?.error) {
        setError(new Error(res.error));
      } else {
        setBoard(res.board);
        setPresence(res.presence || []);
        setActivity(res.activity || []);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
      socket.off("card:created", onCardCreated);
      socket.off("card:moved", onCardMoved);
      socket.off("card:updated", onCardUpdated);
      socket.off("card:deleted", onCardDeleted);
      socket.off("user:joined", onUserJoined);
      socket.off("user:left", onUserLeft);
      socket.off("activity:new", onActivityNew);
      socket.off("cursor:moved", onCursorMoved);
      socket.off("card:editing", onCardEditing);
      socket.emit("leave-board", { boardCode: code });
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function createCard(columnId, title, description = "", onCreated) {
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    // clientKey stays the tempId even after _id is swapped for the real one,
    // so the card keeps one stable React key instead of unmounting/remounting
    // (which would otherwise crossfade a duplicate-looking card in and out).
    const optimisticCard = { _id: tempId, clientKey: tempId, title, description, order: 0 };
    setBoard((prev) =>
      prev ? { ...prev, columns: withCardInColumn(prev.columns, columnId, (cards) => [...cards, optimisticCard]) } : prev
    );
    socketRef.current.emit("card:create", { boardCode: code, columnId, title, description }, (res) => {
      if (res?.error) {
        setBoard((prev) => (prev ? { ...prev, columns: removeCardEverywhere(prev.columns, tempId) } : prev));
        return;
      }
      setBoard((prev) =>
        prev ? { ...prev, columns: updateCardEverywhere(prev.columns, tempId, res.card) } : prev
      );
      onCreated?.(res.card);
    });
  }

  function updateCard(cardId, updates) {
    setBoard((prev) => (prev ? { ...prev, columns: updateCardEverywhere(prev.columns, cardId, updates) } : prev));
    socketRef.current.emit("card:update", { boardCode: code, cardId, updates });
  }

  function deleteCard(cardId) {
    setBoard((prev) => (prev ? { ...prev, columns: removeCardEverywhere(prev.columns, cardId) } : prev));
    socketRef.current.emit("card:delete", { boardCode: code, cardId });
  }

  function moveCard(cardId, fromColumnId, toColumnId, newIndex) {
    setBoard((prev) =>
      prev ? { ...prev, columns: spliceCardBetweenColumns(prev.columns, cardId, fromColumnId, toColumnId, newIndex) } : prev
    );
    socketRef.current.emit("card:move", { boardCode: code, cardId, fromColumnId, toColumnId, newIndex });
  }

  function moveCursor(x, y) {
    const now = Date.now();
    if (now - lastCursorSentRef.current < CURSOR_THROTTLE_MS) return;
    lastCursorSentRef.current = now;
    socketRef.current?.emit("cursor:move", { boardCode: code, x, y });
  }

  function setEditingCard(cardId, editing) {
    socketRef.current?.emit("card:editing", { boardCode: code, cardId, editing });
  }

  return {
    board,
    setBoard,
    presence,
    activity,
    cursors,
    editingByCard,
    loading,
    error,
    createCard,
    updateCard,
    deleteCard,
    moveCard,
    moveCursor,
    setEditingCard,
  };
}
