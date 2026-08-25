import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { History, X } from "lucide-react";
import { Button } from "./ui/Button";
import { formatRelativeTime } from "../lib/utils";

function RelativeTime({ timestamp }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, []);
  return <span>{formatRelativeTime(timestamp)}</span>;
}

export function ActivityFeed({ open, onClose, activity }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 32, stiffness: 320 }}
          className="fixed right-0 top-0 z-40 flex h-full w-72 flex-col border-l border-border bg-surface shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-text">
              <History size={16} />
              Activity
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close activity feed">
              <X size={16} />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3">
            {activity.length === 0 ? (
              <p className="text-xs text-text-muted">Nothing yet — actions on this board will show up here.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                <AnimatePresence initial={false}>
                  {[...activity].reverse().map((entry) => (
                    <motion.li
                      key={entry.id}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className="text-xs leading-relaxed text-text"
                    >
                      <span>{entry.message}</span>
                      <span className="ml-1.5 text-text-muted">
                        · <RelativeTime timestamp={entry.timestamp} />
                      </span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
