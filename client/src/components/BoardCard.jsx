import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion } from "framer-motion";
import { cn } from "../lib/utils";

export function BoardCard({ card, onClick }) {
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
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.15 }}
        className={cn(
          "w-full rounded-lg border border-border bg-surface-raised p-3 text-left shadow-sm transition-shadow hover:shadow-md",
          isDragging && "ring-2 ring-accent"
        )}
      >
        <p className="text-sm font-medium text-text">{card.title}</p>
        {card.description && (
          <p className="mt-1 line-clamp-2 text-xs text-text-muted">{card.description}</p>
        )}
      </motion.button>
    </div>
  );
}
