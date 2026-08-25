import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "framer-motion";
import { cn } from "../lib/utils";

export function BoardCard({ card, columnId, cardIndex, onClick, editor }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card._id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <motion.button
        type="button"
        layout
        onClick={onClick}
        data-card-id={card._id}
        data-column-id={columnId}
        data-card-index={cardIndex}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.15 }}
        className={cn(
          "relative w-full rounded-lg border border-border bg-surface-raised p-3 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          isDragging && "ring-2 ring-accent"
        )}
        style={editor ? { boxShadow: `0 0 0 2px ${editor.color}` } : undefined}
      >
        <p className="text-sm font-medium text-text">{card.title}</p>
        {card.description && (
          <p className="mt-1 line-clamp-2 text-xs text-text-muted">{card.description}</p>
        )}
        {editor && (
          <span
            className="absolute -top-2 right-2 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-medium text-white shadow-sm"
            style={{ backgroundColor: editor.color }}
          >
            {editor.name} editing
          </span>
        )}
      </motion.button>
    </div>
  );
}
