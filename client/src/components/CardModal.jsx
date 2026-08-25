import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Dialog } from "./ui/Dialog";
import { Input, Textarea } from "./ui/Input";
import { Button } from "./ui/Button";

export function CardModal({
  open,
  onOpenChange,
  mode,
  initialTitle = "",
  initialDescription = "",
  onSave,
  onDelete,
}) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);

  useEffect(() => {
    if (open) {
      setTitle(initialTitle);
      setDescription(initialDescription);
    }
  }, [open, initialTitle, initialDescription]);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave({ title: trimmed, description: description.trim() });
    onOpenChange(false);
  }

  function handleDelete() {
    onDelete();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={mode === "create" ? "New card" : "Edit card"}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-text-muted">Title</label>
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-text-muted">Description</label>
          <Textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            placeholder="Optional details..."
          />
        </div>
        <div className="flex items-center justify-between pt-1">
          {mode === "edit" ? (
            <Button type="button" variant="ghost" className="text-danger" onClick={handleDelete}>
              <Trash2 size={16} />
              Delete
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit">{mode === "create" ? "Add card" : "Save"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
