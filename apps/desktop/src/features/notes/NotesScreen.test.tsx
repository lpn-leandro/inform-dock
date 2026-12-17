import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "../../test/a11y";
import { NotesScreen } from "./NotesScreen";

describe("NotesScreen", () => {
  it("não tem violações de acessibilidade", async () => {
    render(
      <NotesScreen
        active
        open
        modules={{ notes: true, giveaways: true, focus: true }}
        tasks={[]}
        markers={[]}
        markersById={new Map()}
        hydrated
        storageError={null}
        storageDegraded={false}
        onAddNote={vi.fn()}
        onToggleNote={vi.fn()}
        onRemoveNotes={vi.fn()}
        onSetDone={vi.fn()}
        onSetArchived={vi.fn()}
        onToggleArchive={vi.fn()}
        onAssignMarker={vi.fn()}
        onSelectModule={vi.fn()}
        onOpenSettings={vi.fn()}
        onClose={vi.fn()}
        onQuit={vi.fn()}
      />,
    );

    await expectNoA11yViolations();
  });

  it("abre com o filtro Abertas selecionado por padrão", () => {
    render(
      <NotesScreen
        active
        open
        modules={{ notes: true, giveaways: true, focus: true }}
        tasks={[
          { id: "1", title: "Aberta", done: false, createdAt: 2 },
          { id: "2", title: "Concluída", done: true, createdAt: 1 },
        ]}
        markers={[]}
        markersById={new Map()}
        hydrated
        storageError={null}
        storageDegraded={false}
        onAddNote={vi.fn()}
        onToggleNote={vi.fn()}
        onRemoveNotes={vi.fn()}
        onSetDone={vi.fn()}
        onSetArchived={vi.fn()}
        onToggleArchive={vi.fn()}
        onAssignMarker={vi.fn()}
        onSelectModule={vi.fn()}
        onOpenSettings={vi.fn()}
        onClose={vi.fn()}
        onQuit={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Abertas" })).toHaveAttribute("data-active", "true");
    expect(screen.getByText("Aberta")).toBeInTheDocument();
    expect(screen.queryByText("Concluída")).not.toBeInTheDocument();
  });
});
