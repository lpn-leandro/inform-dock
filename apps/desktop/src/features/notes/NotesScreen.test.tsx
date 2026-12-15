import { render } from "@testing-library/react";
import { describe, it, vi } from "vitest";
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
});
