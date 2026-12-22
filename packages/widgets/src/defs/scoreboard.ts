import { z } from "zod";
import type { WidgetDef } from "../types";

const id = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/, "ids use letters, digits, _ and - only");

const configSchema = z
  .object({
    entries: z
      .array(z.object({ id, name: z.string().trim().min(1).max(60) }))
      .max(50)
      .default([]),
    step: z.number().int().min(1).max(1000).default(1),
    lowestWins: z.boolean().default(false),
    target: z.number().int().min(1).max(1_000_000).optional(),
    allowAdd: z.boolean().default(true),
  })
  .refine((config) => new Set(config.entries.map((e) => e.id)).size === config.entries.length, {
    message: "entry ids must be unique",
    path: ["entries"],
  })
  .refine((config) => config.allowAdd || config.entries.length > 0, {
    message: "give at least one entry unless members can add their own",
    path: ["entries"],
  });

export type ScoreboardConfig = z.infer<typeof configSchema>;

export const scoreboard: WidgetDef<ScoreboardConfig> = {
  type: "scoreboard",
  title: "Scoreboard",
  description: "Keep score for players or teams; everyone can add points at once.",
  guide: [
    "Use to count points for players or teams over an evening or a season: quiz night, card games, chores, step counts. For a knockout tournament use bracket; for votes use poll.",
    "config.entries: [{ id, name }], the players or teams, up to 50; ids are short, stable and unique (letters, digits, _ and -).",
    "config.step: points added or taken by one press (default 1). Members can also type a total.",
    "config.lowestWins: true ranks the lowest total first, as in golf (default false).",
    "config.target: optional total that ends the game; whoever reaches it is marked.",
    "config.allowAdd: true lets members add, rename and remove entries (default true). With false, give at least one entry.",
    "State keys:",
    "points:<entryId>:<memberId> = number: the points this member gave the entry, may be negative. The total of an entry is the sum over all members, so points added at the same moment all count.",
    "entry:<entryId> = { name: string, createdAt: number (ms), by?: memberId }: an entry added by a member, or a new name for a config entry with the same id.",
    "removed:<entryId> = true hides an entry (config or member-added).",
    "Order: config entries first, then member-added entries by createdAt, then id.",
  ].join("\n"),
  configSchema,
  starter: {
    title: "Quiz night",
    description: "Points for each team, first to 20 wins.",
    config: {
      entries: [
        { id: "owls", name: "Night owls" },
        { id: "corner", name: "Corner table" },
        { id: "guess", name: "Educated guess" },
      ],
      step: 1,
      lowestWins: false,
      target: 20,
      allowAdd: true,
    },
  },
  keywords: [
    "scoreboard",
    "score",
    "scores",
    "points",
    "leaderboard",
    "ranking",
    "quiz",
    "counter",
    "tally",
    "skor",
    "puan",
    "siralama",
  ],
};
