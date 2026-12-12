import { describe, expect, it } from "vitest";
import { isMarkerNameTaken, normalizeMarkers, parseMarkers } from "./markers.schema";
import type { Marker } from "./markers.types";

const markers: Marker[] = [
  { id: "1", name: "Trabalho", color: "#b45a4f" },
  { id: "2", name: "Pessoal", color: "#4f7ab4" },
];

describe("markers schema", () => {
  it("descarta cores inválidas e nomes duplicados", () => {
    const result = normalizeMarkers([
      { id: "a", name: "Casa", color: "#fff" },
      { id: "b", name: "casa", color: "#ffffff" },
      { id: "c", name: "Sem cor", color: "vermelho" },
    ]);
    expect(result.markers.map((marker) => marker.id)).toEqual(["a"]);
    expect(result.discarded).toBe(2);
  });

  it("detecta nomes repetidos ignorando caixa e espaços", () => {
    expect(isMarkerNameTaken(markers, "  trabalho ")).toBe(true);
    expect(isMarkerNameTaken(markers, "trabalho", "1")).toBe(false);
    expect(isMarkerNameTaken(markers, "Estudos")).toBe(false);
  });

  it("trata JSON corrompido como lista vazia", () => {
    expect(parseMarkers("nope").markers).toEqual([]);
    expect(parseMarkers(null).markers).toEqual([]);
  });
});
