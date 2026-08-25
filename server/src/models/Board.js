import mongoose from "mongoose";

const { Schema } = mongoose;

const cardSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "", maxlength: 2000 },
    order: { type: Number, required: true },
  },
  { timestamps: true }
);

const columnSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  order: { type: Number, required: true },
  cards: { type: [cardSchema], default: [] },
});

const boardSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    columns: { type: [columnSchema], default: [] },
  },
  { timestamps: true }
);

export const DEFAULT_COLUMNS = ["To Do", "In Progress", "Done"];

boardSchema.statics.createWithDefaults = function (code) {
  return this.create({
    code,
    columns: DEFAULT_COLUMNS.map((name, i) => ({ name, order: i, cards: [] })),
  });
};

// Concurrent first-joiners can both miss the findOne and both try to create
// the same new code; the loser of that race just re-fetches instead of
// erroring, since the board now exists either way.
boardSchema.statics.findOrCreate = async function (code) {
  const existing = await this.findOne({ code });
  if (existing) return existing;
  try {
    return await this.createWithDefaults(code);
  } catch (err) {
    if (err.code === 11000) return this.findOne({ code });
    throw err;
  }
};

export const Board = mongoose.model("Board", boardSchema);
