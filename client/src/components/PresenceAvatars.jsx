import { AnimatePresence, motion } from "framer-motion";
import { initials } from "../lib/utils";

export function PresenceAvatars({ users }) {
  return (
    <div className="flex items-center -space-x-2">
      <AnimatePresence initial={false}>
        {users.map((user) => (
          <motion.div
            key={user.socketId}
            initial={{ opacity: 0, scale: 0.5, x: -8 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.2 }}
            title={user.name}
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface text-[11px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: user.color }}
          >
            {initials(user.name)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
