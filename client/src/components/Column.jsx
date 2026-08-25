import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { AnimatePresence } from "framer-motion";
import { Plus } from "lucide-react";
import { BoardCard } from "./BoardCard";
import { EmptyState } from "./EmptyState";
import { Button } from "./ui/Button";

export function Column({ column, onCardClick, onAddCard, editingByCard }) {
  const { setNodeRef } = useDroppable({ id: column._id });
  const cardIds = column.cards.map((c) => c._id);

  return (
    <div className="flex w-72 shrink-0 flex-col rounded-xl bg-surface p-3">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-text">
          {column.name}
          <span className="ml-2 text-xs font-normal text-text-muted">{column.cards.length}</span>
        </h2>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onAddCard(column._id)}
          aria-label={`Add card to ${column.name}`}
        >
          <Plus size={16} />
        </Button>
      </div>

      <div ref={setNodeRef} className="flex min-h-[80px] flex-1 flex-col gap-2">
        <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
          <AnimatePresence initial={false} mode="popLayout">
            {column.cards.map((card, index) => (
              <BoardCard
                key={card.clientKey || card._id}
                card={card}
                columnId={column._id}
                cardIndex={index}
                onClick={() => onCardClick(column._id, card)}
                editor={editingByCard?.[card._id]}
              />
            ))}
          </AnimatePresence>
        </SortableContext>
        {column.cards.length === 0 && (
          <EmptyState title="No cards yet" description="Add one to get started" />
        )}
      </div>
    </div>
  );
}
