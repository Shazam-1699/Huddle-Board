import { useEffect, useRef, useState } from "react";
import { getSocket } from "../lib/socket";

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

export function useBoardSocket(code, userName) {
  const [board, setBoard] = useState(null);
  const [presence, setPresence] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);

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
      setBoard((prev) => {
        if (!prev) return prev;
        const columns = prev.columns.map((col) => ({ ...col, cards: [...col.cards] }));
        const fromCol = columns.find((c) => c._id === fromColumnId);
        const toCol = columns.find((c) => c._id === toColumnId);
        if (!fromCol || !toCol) return prev;
        const idx = fromCol.cards.findIndex((c) => c._id === cardId);
        if (idx === -1) return prev;
        const [card] = fromCol.cards.splice(idx, 1);
        toCol.cards.splice(Math.max(0, Math.min(newIndex, toCol.cards.length)), 0, card);
        return { ...prev, columns };
      });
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
    }

    socket.on("card:created", onCardCreated);
    socket.on("card:moved", onCardMoved);
    socket.on("card:updated", onCardUpdated);
    socket.on("card:deleted", onCardDeleted);
    socket.on("user:joined", onUserJoined);
    socket.on("user:left", onUserLeft);

    socket.connect();
    socket.emit("join-board", { code, userName }, (res) => {
      if (res?.error) {
        setError(new Error(res.error));
      } else {
        setBoard(res.board);
        setPresence(res.presence || []);
      }
      setLoading(false);
    });

    return () => {
      socket.off("card:created", onCardCreated);
      socket.off("card:moved", onCardMoved);
      socket.off("card:updated", onCardUpdated);
      socket.off("card:deleted", onCardDeleted);
      socket.off("user:joined", onUserJoined);
      socket.off("user:left", onUserLeft);
      socket.emit("leave-board", { boardCode: code });
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function createCard(columnId, title, description = "") {
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimisticCard = { _id: tempId, title, description, order: 0 };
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
    setBoard((prev) => {
      if (!prev) return prev;
      const columns = prev.columns.map((col) => ({ ...col, cards: [...col.cards] }));
      const fromCol = columns.find((c) => c._id === fromColumnId);
      const toCol = columns.find((c) => c._id === toColumnId);
      if (!fromCol || !toCol) return prev;
      const idx = fromCol.cards.findIndex((c) => c._id === cardId);
      if (idx === -1) return prev;
      const [card] = fromCol.cards.splice(idx, 1);
      toCol.cards.splice(newIndex, 0, card);
      return { ...prev, columns };
    });
    socketRef.current.emit("card:move", { boardCode: code, cardId, fromColumnId, toColumnId, newIndex });
  }

  return { board, setBoard, presence, loading, error, createCard, updateCard, deleteCard, moveCard };
}
