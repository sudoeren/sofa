import { z } from "zod";
import type { WidgetDef } from "../types";

const id = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[A-Za-z0-9_-]+$/, "ids use letters, digits, _ and - only");

const configSchema = z
  .object({
    slots: z
      .array(
        z.object({
          id,
          label: z.string().trim().min(1).max(120),
          detail: z.string().trim().max(200).optional(),
          capacity: z.number().int().min(1).max(500).optional(),
        }),
      )
      .max(60)
      .default([]),
    maxPerMember: z.number().int().min(1).max(60).optional(),
    allowAdd: z.boolean().default(true),
  })
  .refine((config) => new Set(config.slots.map((s) => s.id)).size === config.slots.length, {
    message: "slot ids must be unique",
    path: ["slots"],
  })
  .refine((config) => config.allowAdd || config.slots.length > 0, {
    message: "give at least one slot unless members can add their own",
    path: ["slots"],
  });

export type SignupConfig = z.infer<typeof configSchema>;

export const signup: WidgetDef<SignupConfig> = {
  type: "signup",
  title: "Sign-up sheet",
  description: "Shifts, seats or roles with limited places; people put their name down.",
  guide: [
    "Use when people put their own name on one or more things with limited places: volunteer shifts, car seats, workshop places, roles. To find a time everyone can make use availability; to divide single tasks use checklist.",
    "config.slots: [{ id, label, detail?, capacity? }], up to 60; ids are short, stable and unique (letters, digits, _ and -). label is what people sign up for, detail one extra line (time, place), capacity the number of places; leave it out for no limit.",
    "config.maxPerMember: how many slots one member may take; leave it out for no limit.",
    "config.allowAdd: true lets members add, change and remove slots (default true). With false, give at least one slot.",
    "Whoever signs up for a full slot is put on its waiting list and moves up when someone leaves. Keep ids when you change the config so names survive.",
    "State keys:",
    "join:<slotId>:<memberId> = { name: string, color?: string, at: number (ms) }; delete the key to leave. Places go in order of at, then memberId; the rest is the waiting list.",
    "slot:<slotId> = { label: string, detail?: string, capacity?: number, createdAt: number (ms), by?: memberId }: a slot added by a member, or new values for a config slot with the same id.",
    "removed:<slotId> = true hides a slot (config or member-added).",
    "Order: config slots first, then member-added slots by createdAt, then id.",
  ].join("\n"),
  configSchema,
  starter: {
    title: "Street party shifts",
    description: "Put your name down for the shifts you can take.",
    config: {
      slots: [
        { id: "setup", label: "Set up tables", detail: "Saturday, 10:00 to 12:00", capacity: 4 },
        { id: "grill", label: "Grill", detail: "Saturday, 13:00 to 15:00", capacity: 2 },
        { id: "kids", label: "Kids' corner", detail: "Saturday, 13:00 to 16:00", capacity: 3 },
        { id: "cleanup", label: "Clean up", detail: "Saturday, from 18:00" },
      ],
      allowAdd: true,
    },
  },
  keywords: [
    "signup",
    "sign up",
    "sign-up",
    "volunteer",
    "volunteers",
    "shift",
    "shifts",
    "rota",
    "roster",
    "slots",
    "carpool",
    "kayit",
    "gonullu",
    "vardiya",
    "nobet",
  ],
};
