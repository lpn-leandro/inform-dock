import { z } from "zod";
import type { Marker } from "./markers.types";

export const MARKERS_SCHEMA_VERSION = 1;

const colorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Cor deve ser hexadecimal (#rrggbb)");

export const markerSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(40),
  color: colorSchema,
});

const markersEnvelopeSchema = z.object({
  version: z.number().int().positive(),
  markers: z.array(z.unknown()),
});

export type MarkersParseResult = {
  markers: Marker[];
  discarded: number;
  migrated: boolean;
};

function toRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

export function normalizeMarkers(value: unknown): MarkersParseResult {
  const record = toRecord(value);
  const envelope = record ? markersEnvelopeSchema.safeParse(record) : null;
  const list = envelope?.success ? envelope.data.markers : Array.isArray(value) ? value : [];
  const markers: Marker[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  let discarded = 0;

  for (const item of list) {
    const parsed = markerSchema.safeParse(item);
    const normalizedName = parsed.success ? parsed.data.name.toLowerCase() : "";
    if (!parsed.success || ids.has(parsed.data.id) || names.has(normalizedName)) {
      discarded += 1;
      continue;
    }
    ids.add(parsed.data.id);
    names.add(normalizedName);
    markers.push(parsed.data);
  }

  return {
    markers,
    discarded,
    migrated: Array.isArray(value),
  };
}

export function parseMarkers(raw: string | null): MarkersParseResult {
  if (raw === null) return { markers: [], discarded: 0, migrated: false };

  try {
    return normalizeMarkers(JSON.parse(raw) as unknown);
  } catch {
    return { markers: [], discarded: 1, migrated: false };
  }
}

export function serializeMarkers(markers: Marker[]): string {
  return JSON.stringify({ version: MARKERS_SCHEMA_VERSION, markers });
}

export function isMarkerNameTaken(markers: Marker[], name: string, exceptId?: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  return markers.some(
    (marker) => marker.id !== exceptId && marker.name.toLowerCase() === normalized,
  );
}
