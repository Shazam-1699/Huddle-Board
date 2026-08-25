import { LayoutGrid } from "lucide-react";

export function EmptyState({ title, description }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center">
      <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
        <LayoutGrid size={20} />
      </div>
      <p className="text-sm font-medium text-text">{title}</p>
      {description && <p className="text-xs text-text-muted">{description}</p>}
    </div>
  );
}
