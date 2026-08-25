import "dotenv/config";
import { connectDB } from "./config/db.js";
import { Board, DEFAULT_COLUMNS } from "./models/Board.js";
import mongoose from "mongoose";

const DEMO_CODE = "DEMO";

async function seed() {
  await connectDB();

  await Board.deleteOne({ code: DEMO_CODE });

  const board = await Board.create({
    code: DEMO_CODE,
    columns: [
      {
        name: DEFAULT_COLUMNS[0],
        order: 0,
        cards: [
          { title: "Design join screen", description: "Landing page with name + code entry", order: 0 },
          { title: "Set up MongoDB Atlas", description: "", order: 1 },
        ],
      },
      {
        name: DEFAULT_COLUMNS[1],
        order: 1,
        cards: [
          { title: "Wire up Socket.io events", description: "card:create, card:move, card:update, card:delete", order: 0 },
        ],
      },
      {
        name: DEFAULT_COLUMNS[2],
        order: 2,
        cards: [
          { title: "Project kickoff", description: "Repo created, stack decided", order: 0 },
        ],
      },
    ],
  });

  console.log(`Seeded demo board with code "${board.code}"`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed", err);
  process.exit(1);
});
