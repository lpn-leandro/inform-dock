import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "../../test/a11y";
import { NotesScreen } from "./NotesScreen";

function baseProps(overrides: Partial<React.ComponentProps<typeof NotesScreen>> = {}) {
  return {
    active: true,
    open: true,
    modules: { notes: true, giveaways: true, focus: true },
    tasks: [],
    markers: [],
    markersById: new Map(),
    hydrated: true,
    storageError: null,
    storageDegraded: false,
    onAddNote: vi.fn(),
    onToggleNote: vi.fn(),
    onRemoveNotes: vi.fn(),
    onSetDone: vi.fn(),
    onSetArchived: vi.fn(),
    onToggleArchive: vi.fn(),
    onAssignMarker: vi.fn(),
    onUpdateHeading: vi.fn(),
    onUpdateTitle: vi.fn(),
    onSelectModule: vi.fn(),
    onOpenSettings: vi.fn(),
    onClose: vi.fn(),
    onQuit: vi.fn(),
    ...overrides,
  };
}

describe("NotesScreen", () => {
  it("não tem violações de acessibilidade", async () => {
    render(<NotesScreen {...baseProps()} />);

    await expectNoA11yViolations();
  });

  it("abre com o filtro Abertas selecionado por padrão", () => {
    render(
      <NotesScreen
        {...baseProps({
          tasks: [
            { id: "1", title: "Aberta", done: false, createdAt: 2 },
            { id: "2", title: "Concluída", done: true, createdAt: 1 },
          ],
        })}
      />,
    );

    expect(screen.getByRole("button", { name: "Abertas" })).toHaveAttribute("data-active", "true");
    expect(screen.getByText("Aberta")).toBeInTheDocument();
    expect(screen.queryByText("Concluída")).not.toBeInTheDocument();
  });

  it("permite adicionar um título à nota após criada", async () => {
    const user = userEvent.setup();
    const onUpdateHeading = vi.fn();

    render(
      <NotesScreen
        {...baseProps({
          tasks: [{ id: "1", title: "Texto completo da nota", done: false, createdAt: 1 }],
          onUpdateHeading,
        })}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Adicionar título" }));
    const input = screen.getByLabelText("Título da nota");
    await user.type(input, "Resumo TCC{Enter}");

    expect(onUpdateHeading).toHaveBeenCalledWith("1", "Resumo TCC");
  });

  it("permite expandir e recolher notas com texto longo", async () => {
    const user = userEvent.setup();
    const longText =
      "Este é um texto bastante longo para uma nota no InformDock que ultrapassa facilmente três linhas e deve exibir o controle de expandir e recolher conforme o protótipo.";

    render(
      <NotesScreen
        {...baseProps({
          tasks: [{ id: "1", heading: "TCC", title: longText, done: false, createdAt: 1 }],
        })}
      />,
    );

    const expandButton = screen.getByRole("button", { name: "Expandir" });
    expect(expandButton).toHaveAttribute("aria-expanded", "false");

    await user.click(expandButton);
    const collapseButton = screen.getByRole("button", { name: "Recolher" });
    expect(collapseButton).toHaveAttribute("aria-expanded", "true");

    await user.click(collapseButton);
    expect(screen.getByRole("button", { name: "Expandir" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("permite editar o texto da nota com duplo clique", async () => {
    const user = userEvent.setup();
    const onUpdateTitle = vi.fn();

    render(
      <NotesScreen
        {...baseProps({
          tasks: [
            {
              id: "1",
              heading: "Título",
              title: "Texto original",
              done: false,
              createdAt: 1,
            },
          ],
          onUpdateTitle,
        })}
      />,
    );

    await user.dblClick(screen.getByText("Texto original"));
    const editor = screen.getByLabelText("Texto da nota");
    await user.clear(editor);
    await user.type(editor, "Texto atualizado");
    await user.keyboard("{Control>}{Enter}{/Control}");

    expect(onUpdateTitle).toHaveBeenCalledWith("1", "Texto atualizado");
  });
});
