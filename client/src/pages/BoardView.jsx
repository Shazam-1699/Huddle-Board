import { useCallback, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { DndContext, PointerSensor, closestCorners, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { Column } from "../components/Column";
import { CardModal } from "../components/CardModal";
import { PresenceAvatars } from "../components/PresenceAvatars";
import { ThemeToggle } from "../components/ThemeToggle";
import { BoardSkeleton } from "../components/ui/Skeleton";
import { useBoardSocket } from "../hooks/useBoardSocket";
import { getStoredUserName } from "../lib/utils";

export function BoardView() {
  const { code } = useParams();
  const location = useLocation();
  const userName = location.state?.userName || getStoredUserName() || "Guest";

  const { board, presence, loading, error, setBoard, createCard, updateCard, deleteCard, moveCard } =
    useBoardSocket(code, userName);
  const [modalState, setModalState] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const findColumnOfCard = useCallback(
    (cardId) => board?.columns.find((col) => col.cards.some((c) => c._id === cardId)),
    [board]
  );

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

    if (fromColumn._id === toColumn._id) {
      const oldIndex = fromColumn.cards.findIndex((c) => c._id === active.id);
      if (oldIndex === newIndex) return;
      setBoard((prev) => ({
        ...prev,
        columns: prev.columns.map((col) =>
          col._id === fromColumn._id
            ? { ...col, cards: arrayMove(col.cards, oldIndex, newIndex) }
            : col
        ),
      }));
    } else {
      moveCard(active.id, fromColumn._id, toColumn._id, newIndex);
    }
  }

  function openCreateModal(columnId) {
    setModalState({ mode: "create", columnId, card: null });
  }

  function openEditModal(columnId, card) {
    setModalState({ mode: "edit", columnId, card });
  }

  function handleSave(values) {
    if (modalState.mode === "create") {
      createCard(modalState.columnId, values.title, values.description);
    } else {
      updateCard(modalState.card._id, values);
    }
  }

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
        <div className="flex items-center gap-4">
          <PresenceAvatars users={presence} />
          <ThemeToggle />
        </div>
      </header>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto p-4 md:p-6">
          {board.columns.map((column) => (
            <Column
              key={column._id}
              column={column}
              onCardClick={openEditModal}
              onAddCard={openCreateModal}
            />
          ))}
        </div>
      </DndContext>

      {modalState && (
        <CardModal
          open={!!modalState}
          onOpenChange={(open) => !open && setModalState(null)}
          mode={modalState.mode}
          initialTitle={modalState.card?.title}
          initialDescription={modalState.card?.description}
          onSave={handleSave}
          onDelete={() => modalState.card && deleteCard(modalState.card._id)}
        />
      )}
    </div>
  );
}
