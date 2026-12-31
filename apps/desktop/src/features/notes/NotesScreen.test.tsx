import { act, fireEvent, render, screen } from "@testing-library/react";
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

  it("permite mover notas pelos botões e pelo teclado na alça", async () => {
    const user = userEvent.setup();
    const onMoveNote = vi.fn();

    render(
      <NotesScreen
        {...baseProps({
          tasks: [
            { id: "n1", title: "Primeira", done: false, createdAt: 3 },
            { id: "n2", title: "Segunda", done: false, createdAt: 2 },
            { id: "n3", title: "Terceira", done: false, createdAt: 1 },
          ],
          onMoveNote,
        })}
      />,
    );

    const upButtons = screen.getAllByRole("button", { name: "Mover nota para cima" });
    const downButtons = screen.getAllByRole("button", { name: "Mover nota para baixo" });
    expect(upButtons[0]).toBeDisabled();
    expect(downButtons[2]).toBeDisabled();

    await user.click(upButtons[1]);
    expect(onMoveNote).toHaveBeenCalledWith("n2", "n1");

    await user.click(downButtons[1]);
    expect(onMoveNote).toHaveBeenCalledWith("n2", "n3");

    const handles = screen.getAllByRole("button", { name: "Arrastar para mover nota" });
    handles[2].focus();
    await user.keyboard("{ArrowUp}");
    expect(onMoveNote).toHaveBeenCalledWith("n3", "n2");
  });

  it("permite mover o card segurando o clique nele e arrastando", () => {
    vi.useFakeTimers();
    try {
      const onMoveNote = vi.fn();
      const { container } = render(
        <NotesScreen
          {...baseProps({
            tasks: [
              { id: "n1", title: "Primeira", done: false, createdAt: 3 },
              { id: "n2", title: "Segunda", done: false, createdAt: 2 },
            ],
            onMoveNote,
          })}
        />,
      );

      const cards = Array.from(container.querySelectorAll<HTMLLIElement>("li.task[data-note-id]"));
      vi.spyOn(cards[0], "getBoundingClientRect").mockReturnValue({
        top: 0,
        bottom: 60,
        left: 0,
        right: 300,
        width: 300,
        height: 60,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });
      vi.spyOn(cards[1], "getBoundingClientRect").mockReturnValue({
        top: 60,
        bottom: 120,
        left: 0,
        right: 300,
        width: 300,
        height: 60,
        x: 0,
        y: 60,
        toJSON: () => ({}),
      });

      // Clique rápido (< 220ms) não ativa o arraste
      fireEvent.pointerDown(cards[1], { button: 0, clientX: 100, clientY: 90 });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(cards[1]).not.toHaveAttribute("data-dragging");
      fireEvent.pointerUp(window);

      // Segurar o clique ativa o arraste e permite soltar sobre outro card
      fireEvent.pointerDown(cards[1], { button: 0, clientX: 100, clientY: 90 });
      act(() => {
        vi.advanceTimersByTime(230);
      });
      expect(cards[1]).toHaveAttribute("data-dragging", "true");

      fireEvent.pointerMove(window, { clientX: 100, clientY: 20 });
      expect(document.querySelector(".drag-ghost")).toBeInTheDocument();
      expect(cards[0].style.transform).toContain("translate3d(");

      fireEvent.pointerUp(window);
      expect(document.querySelector(".drag-ghost")).toHaveAttribute("data-dropping", "true");

      act(() => {
        vi.advanceTimersByTime(220);
      });
      expect(onMoveNote).toHaveBeenCalledWith("n2", "n1");
      expect(document.querySelector(".drag-ghost")).not.toBeInTheDocument();

      // Segurar em um botão interno não inicia o arraste do card
      const doneButtons = screen.getAllByRole("button", { name: "Concluir nota" });
      fireEvent.pointerDown(doneButtons[0], { button: 0, clientX: 20, clientY: 20 });
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(cards[0]).not.toHaveAttribute("data-dragging");
      fireEvent.pointerUp(window);
    } finally {
      vi.useRealTimers();
    }
  });
});
