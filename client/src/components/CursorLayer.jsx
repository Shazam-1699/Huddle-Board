import { AnimatePresence, motion } from "framer-motion";

export function CursorLayer({ cursors }) {
  const entries = Object.entries(cursors);
  if (entries.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {entries.map(([socketId, cursor]) => (
          <motion.div
            key={socketId}
            className="absolute flex items-center gap-1.5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, left: `${cursor.x}%`, top: `${cursor.y}%` }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 350 }}
            style={{ left: `${cursor.x}%`, top: `${cursor.y}%` }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.25))" }}>
              <path d="M1 1L14 6.5L7.5 8.5L5.5 14.5L1 1Z" fill={cursor.color} stroke="white" strokeWidth="1" />
            </svg>
            <span
              className="whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium text-white shadow-sm"
              style={{ backgroundColor: cursor.color }}
            >
              {cursor.name}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
