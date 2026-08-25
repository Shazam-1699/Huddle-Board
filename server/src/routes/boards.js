import { Router } from "express";
import { Board } from "../models/Board.js";

const router = Router();

const CODE_PATTERN = /^[A-Z0-9]{3,12}$/;

function normalizeCode(raw) {
  return String(raw || "").trim().toUpperCase();
}

// GET /api/boards/:code - fetch a board, auto-creating it if it doesn't exist yet.
// Backs direct links / page refreshes; live joins go through the join-board socket event.
router.get("/:code", async (req, res) => {
  const code = normalizeCode(req.params.code);
  if (!CODE_PATTERN.test(code)) {
    return res.status(400).json({ error: "Board code must be 3-12 letters/numbers" });
  }

  try {
    let board = await Board.findOne({ code });
    if (!board) {
      board = await Board.createWithDefaults(code);
    }
    res.json(board);
  } catch (err) {
    console.error("GET /api/boards/:code failed", err);
    res.status(500).json({ error: "Failed to load board" });
  }
});

export default router;
