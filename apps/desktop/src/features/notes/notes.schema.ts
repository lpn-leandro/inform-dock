import { z } from "zod";
import type { Task } from "./notes.types";

export const NOTES_SCHEMA_VERSION = 1;

export const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  heading: z.string().max(200).nullable().optional(),
  done: z.boolean(),
  createdAt: z.number().finite().nonnegative(),
  markerId: z.string().min(1).nullable().optional(),
  archived: z.boolean().optional(),
  position: z.number().int().finite().nonnegative().nullable().optional(),
});

const notesEnvelopeSchema = z.object({
  version: z.number().int().positive(),
  tasks: z.array(z.unknown()),
});

export type NotesParseResult = {
  tasks: Task[];
  discarded: number;
  migrated: boolean;
};

function toRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

/**
 * Accepts both the legacy raw array and the versioned envelope.
 * Invalid entries are discarded instead of corrupting the whole list.
 */
export function normalizeNotes(value: unknown): NotesParseResult {
  const record = toRecord(value);
  const envelope = record ? notesEnvelopeSchema.safeParse(record) : null;
  const list = envelope?.success ? envelope.data.tasks : Array.isArray(value) ? value : [];
  const tasks: Task[] = [];
  const ids = new Set<string>();
  let discarded = 0;

  for (const item of list) {
    const parsed = taskSchema.safeParse(item);
    if (!parsed.success || ids.has(parsed.data.id)) {
      discarded += 1;
      continue;
    }
    ids.add(parsed.data.id);
    tasks.push(parsed.data);
  }

  return {
    tasks,
    discarded,
    migrated: Array.isArray(value),
  };
}

export function parseNotes(raw: string | null): NotesParseResult {
  if (raw === null) return { tasks: [], discarded: 0, migrated: false };

  try {
    return normalizeNotes(JSON.parse(raw) as unknown);
  } catch {
    return { tasks: [], discarded: 1, migrated: false };
  }
}

export function serializeNotes(tasks: Task[]): string {
  return JSON.stringify({ version: NOTES_SCHEMA_VERSION, tasks });
}
