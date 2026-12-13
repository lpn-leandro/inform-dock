import { describe, expect, it } from "vitest";
import {
  normalizeRepo,
  updateButtonLabel,
  updateProgressPercent,
  updateStatusText,
} from "./updates.logic";
import type { UpdateCheck } from "./updates.types";

const devCheck: UpdateCheck = {
  mode: "dev",
  current_version: "0.1.0",
  available: null,
  message: "",
  repo: "",
};

const releaseCheck: UpdateCheck = {
  mode: "release",
  current_version: "0.1.0",
  available: null,
  message: "",
  repo: "panic/info-desk",
};

const availableCheck: UpdateCheck = {
  ...releaseCheck,
  available: { version: "0.2.0", body: "novidades", date: null },
};

describe("normalizeRepo", () => {
  it("aceita owner/repo e remove a URL do GitHub", () => {
    expect(normalizeRepo(" panic/info-desk ")).toBe("panic/info-desk");
    expect(normalizeRepo("https://github.com/panic/info-desk")).toBe("panic/info-desk");
    expect(normalizeRepo("https://github.com/panic/info-desk.git")).toBe("panic/info-desk");
    expect(normalizeRepo("https://github.com/panic/info-desk/")).toBe("panic/info-desk");
  });

  it("recusa valores incompletos ou com caminho extra", () => {
    expect(normalizeRepo("")).toBeNull();
    expect(normalizeRepo("panic")).toBeNull();
    expect(normalizeRepo("panic/info-desk/extra")).toBeNull();
    expect(normalizeRepo("panic/info desk")).toBeNull();
  });
});

describe("updateButtonLabel", () => {
  it("usa o rótulo de recompilação em desenvolvimento", () => {
    expect(updateButtonLabel("dev", "idle", devCheck)).toBe("Recompilar e reiniciar");
    expect(updateButtonLabel("dev", "rebuilding", devCheck)).toBe("Recompilando…");
  });

  it("muda o rótulo conforme a fase em produção", () => {
    expect(updateButtonLabel("release", "idle", releaseCheck)).toBe("Verificar atualizações");
    expect(updateButtonLabel("release", "checking", releaseCheck)).toBe("Verificando…");
    expect(updateButtonLabel("release", "available", availableCheck)).toBe(
      "Baixar e instalar v0.2.0",
    );
    expect(updateButtonLabel("release", "downloading", availableCheck)).toBe("Baixando…");
  });
});

describe("updateStatusText", () => {
  it("explica o comportamento de desenvolvimento", () => {
    expect(updateStatusText("dev", "idle", devCheck, null, null)).toMatch(/recompila/);
    expect(updateStatusText("dev", "rebuilding", devCheck, null, null)).toMatch(/reinicia/);
  });

  it("pede o repositório quando ele não está configurado", () => {
    const empty = { ...releaseCheck, repo: "" };
    expect(updateStatusText("release", "idle", empty, null, null)).toMatch(/repositório/i);
  });

  it("descreve atualização disponível e versão atual", () => {
    expect(updateStatusText("release", "available", availableCheck, null, null)).toContain("0.2.0");
    expect(updateStatusText("release", "up-to-date", releaseCheck, null, null)).toContain("0.1.0");
  });

  it("mostra o percentual do download", () => {
    expect(
      updateStatusText("release", "downloading", availableCheck, null, {
        downloaded: 50,
        total: 100,
      }),
    ).toContain("50%");
  });

  it("prioriza a mensagem de erro", () => {
    expect(updateStatusText("release", "error", releaseCheck, "sem rede", null)).toBe("sem rede");
  });
});

describe("updateProgressPercent", () => {
  it("calcula o percentual quando o total é conhecido", () => {
    expect(updateProgressPercent({ downloaded: 25, total: 200 })).toBe(13);
    expect(updateProgressPercent({ downloaded: 200, total: 200 })).toBe(100);
  });

  it("retorna nulo sem total", () => {
    expect(updateProgressPercent(null)).toBeNull();
    expect(updateProgressPercent({ downloaded: 10, total: null })).toBeNull();
    expect(updateProgressPercent({ downloaded: 10, total: 0 })).toBeNull();
  });
});
