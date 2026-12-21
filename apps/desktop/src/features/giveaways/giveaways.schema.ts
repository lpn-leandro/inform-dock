import { z } from "zod";
import type { GiveawaysPayload } from "./giveaways.types";

export const giveawaySchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  store: z.enum(["steam", "epic", "gog", "ubisoft", "itch", "other"]),
  kind: z.enum(["game", "dlc", "early_access", "other"]),
  url: z.url({ protocol: /^https?$/ }),
  ends_at: z.string().nullable(),
  worth: z.string().nullable(),
  description: z.string().nullable(),
  image: z.url({ protocol: /^https?$/ }).nullable(),
});

export const giveawaysPayloadSchema = z.object({
  items: z.array(giveawaySchema).max(2000),
  sources: z.object({
    epic: z.boolean(),
    gamerpower: z.boolean(),
  }),
  warnings: z.array(z.string()).max(10),
}) satisfies z.ZodType<GiveawaysPayload>;
