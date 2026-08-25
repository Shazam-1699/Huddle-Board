import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { ThemeToggle } from "../components/ThemeToggle";
import { getStoredUserName, setStoredUserName } from "../lib/utils";

export function JoinScreen() {
  const navigate = useNavigate();
  const [name, setName] = useState(getStoredUserName);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();

    if (!trimmedName) {
      setError("Enter a display name");
      return;
    }
    if (!/^[A-Z0-9]{3,12}$/.test(trimmedCode)) {
      setError("Board code must be 3-12 letters or numbers");
      return;
    }

    setStoredUserName(trimmedName);
    navigate(`/board/${trimmedCode}`, { state: { userName: trimmedName } });
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4">
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-accent-soft blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-accent-2-soft blur-3xl" />

      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative w-full max-w-sm rounded-2xl border border-border bg-surface p-8 shadow-xl"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
            <LayoutGrid size={22} />
          </div>
          <h1 className="text-xl font-semibold text-text">Huddle Board</h1>
          <p className="mt-1 text-sm text-text-muted">
            A live Kanban board you share with a code. No sign-up.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="name" className="text-xs font-medium text-text-muted">
              Your name
            </label>
            <Input
              id="name"
              autoFocus
              placeholder="e.g. Shafay"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="code" className="text-xs font-medium text-text-muted">
              Board code
            </label>
            <Input
              id="code"
              placeholder="e.g. TEAM42"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={12}
              className="uppercase tracking-widest"
            />
            <p className="text-xs text-text-muted">
              New code? A fresh board is created automatically.
            </p>
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="text-xs font-medium text-danger"
            >
              {error}
            </motion.p>
          )}

          <Button type="submit" className="mt-1 w-full">
            Join board
            <ArrowRight size={16} />
          </Button>
        </form>
      </motion.div>
    </div>
  );
}
