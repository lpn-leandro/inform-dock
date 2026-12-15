import axe from "axe-core";
import { expect } from "vitest";

/**
 * Roda o axe no conteúdo renderizado. Regras que dependem de uma página
 * completa (título, idioma, landmarks) não fazem sentido para telas isoladas
 * em testes e ficam desligadas.
 */
export async function expectNoA11yViolations(container: Element = document.body) {
  const results = await axe.run(container, {
    rules: {
      "color-contrast": { enabled: false },
      "document-title": { enabled: false },
      "html-has-lang": { enabled: false },
      "landmark-one-main": { enabled: false },
      "page-has-heading-one": { enabled: false },
      region: { enabled: false },
    },
  });

  const messages = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${violation.nodes.length} nó(s)) — ${violation.nodes[0]?.target.join(" ")}`,
  );
  expect(messages).toEqual([]);
}
