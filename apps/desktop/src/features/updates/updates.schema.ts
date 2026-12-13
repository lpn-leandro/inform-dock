import { z } from "zod";
import type { UpdateCheck } from "./updates.types";

const updateInfoSchema = z.object({
  version: z.string(),
  body: z.string().nullable(),
  date: z.string().nullable(),
});

export const updateCheckSchema = z.object({
  mode: z.enum(["dev", "release"]),
  current_version: z.string(),
  available: updateInfoSchema.nullable(),
  message: z.string(),
  repo: z.string(),
}) satisfies z.ZodType<UpdateCheck>;
