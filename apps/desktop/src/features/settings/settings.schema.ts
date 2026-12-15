import { z } from "zod";
import type { Settings } from "./settings.types";

export const sideSchema = z.enum(["left", "right", "top", "bottom"]);
export const alignSchema = z.enum(["top", "bottom"]);
export const themeSchema = z.enum(["editorial", "glass"]);
export const shortcutSchema = z.enum([
  "ctrl_space",
  "ctrl_shift_space",
  "ctrl_alt_space",
  "disabled",
]);
export const monitorChoiceSchema = z.union([z.string(), z.number().int().nonnegative()]);
export const panelHeightSchema = z.union([z.literal("full"), z.number().finite().nonnegative()]);

const monitorInfoSchema = z.object({
  index: z.number().int().nonnegative(),
  label: z.string(),
  width: z.number().finite().nonnegative(),
  height: z.number().finite().nonnegative(),
  primary: z.boolean(),
});

export const settingsSchema = z.object({
  side: sideSchema,
  monitor: monitorChoiceSchema,
  active_index: z.number().int().nonnegative().nullable(),
  monitors: z.array(monitorInfoSchema),
  height: panelHeightSchema,
  align: alignSchema,
  available_height: z.number().finite().nonnegative(),
  thickness: z.number().finite().nonnegative(),
  custom_thickness: z.number().finite().nonnegative().nullable(),
  width: panelHeightSchema,
  offset: z.number().finite(),
  available_width: z.number().finite().nonnegative(),
  length: z.number().finite().nonnegative(),
  scale: z.number().finite().positive(),
  autostart: z.boolean(),
  opacity: z.number().min(0).max(1),
  theme: themeSchema,
  shortcut: shortcutSchema,
  modules: z.object({
    notes: z.boolean(),
    giveaways: z.boolean(),
    focus: z.boolean(),
  }),
  version: z.string(),
  update_mode: z.enum(["dev", "release"]),
  update_repo: z.string(),
}) satisfies z.ZodType<Settings>;
