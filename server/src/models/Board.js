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

export const Board = mongoose.model("Board", boardSchema);
