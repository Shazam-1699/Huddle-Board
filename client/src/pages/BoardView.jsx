import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { DndContext, PointerSensor, closestCorners, useSensor, useSensors } from "@dnd-kit/core";
import { History, Redo2, Undo2 } from "lucide-react";
import { Column } from "../components/Column";
import { CardModal } from "../components/CardModal";
import { PresenceAvatars } from "../components/PresenceAvatars";
import { ThemeToggle } from "../components/ThemeToggle";
import { CursorLayer } from "../components/CursorLayer";
import { ActivityFeed } from "../components/ActivityFeed";
import { Button } from "../components/ui/Button";
import { BoardSkeleton } from "../components/ui/Skeleton";
import { useBoardSocket } from "../hooks/useBoardSocket";
import { getStoredUserName } from "../lib/utils";

export function BoardView() {
  const { code } = useParams();
  const location = useLocation();
  const userName = location.state?.userName || getStoredUserName() || "Guest";

  const {
    board,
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
  } = useBoardSocket(code, userName);

  const [modalState, setModalState] = useState(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const boardAreaRef = useRef(null);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const findColumnOfCard = useCallback(
    (cardId) => board?.columns.find((col) => col.cards.some((c) => c._id === cardId)),
    [board]
  );

  function pushHistory(entry) {
    setUndoStack((s) => [...s, entry]);
    setRedoStack([]);
  }

  // undo/redo perform their side effect (a real socket emit) as a plain
  // statement in the event handler, never inside a setState updater - React
  // may invoke an updater function more than once for a single state update
  // (StrictMode does this deliberately in dev to catch impure updaters), so
  // a side effect placed there can fire multiple times for one click.
  function undo() {
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1];
    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([...redoStack, entry]);
    entry.undo();
  }

  function redo() {
    if (redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1];
    setRedoStack(redoStack.slice(0, -1));
    setUndoStack([...undoStack, entry]);
    entry.redo();
  }

  function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const fromColumn = findColumnOfCard(active.id);
    if (!fromColumn) return;

    let toColumn = findColumnOfCard(over.id);
    let newIndex;

    if (toColumn) {
      newIndex = toColumn.cards.findIndex((c) => c._id === over.id);
    } else {
      toColumn = board.columns.find((col) => col._id === over.id);
      newIndex = toColumn ? toColumn.cards.length : -1;
    }
    if (!toColumn || newIndex === -1) return;

    const oldIndex = fromColumn.cards.findIndex((c) => c._id === active.id);
    if (fromColumn._id === toColumn._id && oldIndex === newIndex) return;

    const cardId = active.id;
    const fromColumnId = fromColumn._id;
    const toColumnId = toColumn._id;
    moveCard(cardId, fromColumnId, toColumnId, newIndex);
    pushHistory({
      undo: () => moveCard(cardId, toColumnId, fromColumnId, oldIndex),
      redo: () => moveCard(cardId, fromColumnId, toColumnId, newIndex),
    });
  }

  function openCreateModal(columnId) {
    setModalState({ mode: "create", columnId, card: null });
  }

  function openEditModal(columnId, card) {
    setModalState({ mode: "edit", columnId, card });
    setEditingCard(card._id, true);
  }

  function closeModal() {
    if (modalState?.mode === "edit" && modalState.card) {
      setEditingCard(modalState.card._id, false);
    }
    setModalState(null);
  }

  function handleSave(values) {
    if (modalState.mode === "create") {
      const ref = { id: null };
      const doCreate = () =>
        createCard(modalState.columnId, values.title, values.description, (card) => {
          ref.id = card._id;
        });
      doCreate();
      pushHistory({ undo: () => deleteCard(ref.id), redo: doCreate });
    } else {
      const cardId = modalState.card._id;
      const prevValues = { title: modalState.card.title, description: modalState.card.description };
      updateCard(cardId, values);
      pushHistory({
        undo: () => updateCard(cardId, prevValues),
        redo: () => updateCard(cardId, values),
      });
    }
  }

  function handleDelete() {
    if (!modalState.card) return;
    const { _id: initialId, title, description } = modalState.card;
    const columnId = modalState.columnId;
    const ref = { id: initialId };
    deleteCard(ref.id);
    pushHistory({
      undo: () =>
        createCard(columnId, title, description, (card) => {
          ref.id = card._id;
        }),
      redo: () => deleteCard(ref.id),
    });
  }

  function handleMouseMove(e) {
    const rect = boardAreaRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    moveCursor(Math.max(0, Math.min(100, x)), Math.max(0, Math.min(100, y)));
  }

  useEffect(() => {
    function handleKeyDown(e) {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA";

      if (modalState) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (isTyping) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (isTyping) return;

      if (e.key.toLowerCase() === "n" && board?.columns[0]) {
        e.preventDefault();
        openCreateModal(board.columns[0]._id);
        return;
      }

      if (e.key === "Escape" && activityOpen) {
        setActivityOpen(false);
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        const active = document.activeElement;
        const columnId = active?.dataset?.columnId;
        const cardIndex = active?.dataset?.cardIndex;
        if (columnId == null || cardIndex == null || !board) return;
        e.preventDefault();
        const colIndex = board.columns.findIndex((c) => c._id === columnId);
        const idx = Number(cardIndex);
        let targetColIndex = colIndex;
        let targetCardIndex = idx;
        if (e.key === "ArrowUp") targetCardIndex = idx - 1;
        if (e.key === "ArrowDown") targetCardIndex = idx + 1;
        if (e.key === "ArrowLeft") targetColIndex = colIndex - 1;
        if (e.key === "ArrowRight") targetColIndex = colIndex + 1;
        const targetColumn = board.columns[targetColIndex];
        if (!targetColumn) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          targetCardIndex = Math.min(idx, Math.max(0, targetColumn.cards.length - 1));
        }
        const el = document.querySelector(
          `[data-column-id="${targetColumn._id}"][data-card-index="${targetCardIndex}"]`
        );
        el?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, modalState, activityOpen]);

  if (loading) return <BoardSkeleton />;
  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center text-danger">
        Couldn&apos;t load this board. Check the code and try again.
      </div>
    );
  }
  if (!board) return null;

  return (
    <div className="min-h-screen bg-bg">
      <header className="flex items-center justify-between border-b border-border px-4 py-3 md:px-6">
        <div>
          <p className="text-xs text-text-muted">Board · {userName}</p>
          <h1 className="text-lg font-semibold tracking-wide text-text">{board.code}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={undo}
            disabled={undoStack.length === 0}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={16} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={redo}
            disabled={redoStack.length === 0}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 size={16} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setActivityOpen((o) => !o)}
            aria-label="Toggle activity feed"
          >
            <History size={16} />
          </Button>
          <div className="mx-2 h-6 w-px bg-border" />
          <PresenceAvatars users={presence} />
          <ThemeToggle />
        </div>
      </header>

      <div ref={boardAreaRef} onMouseMove={handleMouseMove} className="relative">
        <CursorLayer cursors={cursors} />
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="flex gap-4 overflow-x-auto p-4 md:p-6">
            {board.columns.map((column) => (
              <Column
                key={column._id}
                column={column}
                onCardClick={openEditModal}
                onAddCard={openCreateModal}
                editingByCard={editingByCard}
              />
            ))}
          </div>
        </DndContext>
      </div>

      <ActivityFeed open={activityOpen} onClose={() => setActivityOpen(false)} activity={activity} />

      {modalState && (
        <CardModal
          open={!!modalState}
          onOpenChange={(open) => !open && closeModal()}
          mode={modalState.mode}
          initialTitle={modalState.card?.title}
          initialDescription={modalState.card?.description}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
