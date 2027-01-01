import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

/** Duração da animação de soltar (ghost voltando para a vaga). */
const DROP_MS = 200;
/** Inclinação base do card "levantado", em graus (anti-horário). */
const BASE_TILT = -3;
/** Distância da borda da lista que dispara a rolagem automática. */
const EDGE_SCROLL_PX = 40;

type Slot = { left: number; top: number; width: number; height: number };

type Offset = { dx: number; dy: number };

type Session = {
  sourceId: string;
  ids: string[];
  elements: HTMLLIElement[];
  /** Posição original de cada card, em coordenadas do conteúdo da lista. */
  slots: Slot[];
  sourceIndex: number;
  targetIndex: number;
  grid: boolean;
  gap: number;
  pointerX: number;
  pointerY: number;
  grabX: number;
  grabY: number;
  host: HTMLElement;
  ghost: HTMLDivElement;
  tiltLayer: HTMLDivElement;
  tilt: number;
  lastX: number;
  frame: number | null;
  settleTimer: number | null;
  dropping: boolean;
  detach: () => void;
};

type Options = {
  listRef: RefObject<HTMLUListElement | null>;
  onCommit: (sourceId: string, targetId: string) => void;
};

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toContentSlot(el: HTMLElement, list: HTMLElement, listRect: DOMRect): Slot {
  const rect = el.getBoundingClientRect();
  return {
    left: rect.left - listRect.left + list.scrollLeft,
    top: rect.top - listRect.top + list.scrollTop,
    width: rect.width,
    height: rect.height,
  };
}

function reorderedIndexes(length: number, from: number, to: number): number[] {
  const order = Array.from({ length }, (_, index) => index);
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  return order;
}

/** Deslocamento de cada card para simular a nova ordem sem mexer no DOM. */
function computeOffsets(session: Session): Offset[] {
  const { slots, sourceIndex, targetIndex, grid, gap } = session;
  const order = reorderedIndexes(slots.length, sourceIndex, targetIndex);
  const offsets: Offset[] = slots.map(() => ({ dx: 0, dy: 0 }));

  if (grid) {
    order.forEach((index, position) => {
      offsets[index] = {
        dx: slots[position].left - slots[index].left,
        dy: slots[position].top - slots[index].top,
      };
    });
    return offsets;
  }

  let y = slots[0]?.top ?? 0;
  for (const index of order) {
    offsets[index] = { dx: 0, dy: y - slots[index].top };
    y += slots[index].height + gap;
  }
  return offsets;
}

function computeTargetIndex(session: Session, list: HTMLElement): number {
  const listRect = list.getBoundingClientRect();
  const x = session.pointerX - listRect.left + list.scrollLeft;
  const y = session.pointerY - listRect.top + list.scrollTop;

  if (session.grid) {
    let best = session.sourceIndex;
    let bestDistance = Number.POSITIVE_INFINITY;
    session.slots.forEach((slot, index) => {
      const distance = Math.hypot(
        x - (slot.left + slot.width / 2),
        y - (slot.top + slot.height / 2),
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return best;
  }

  let target = 0;
  session.slots.forEach((slot, index) => {
    if (index !== session.sourceIndex && y > slot.top + slot.height / 2) target += 1;
  });
  return target;
}

function applyOffsets(session: Session): Offset[] {
  const offsets = computeOffsets(session);
  session.elements.forEach((el, index) => {
    const { dx, dy } = offsets[index];
    el.style.transform = dx || dy ? `translate3d(${dx}px, ${dy}px, 0)` : "";
  });
  return offsets;
}

function positionGhost(session: Session): void {
  const hostRect = session.host.getBoundingClientRect();
  const x = session.pointerX - session.grabX - hostRect.left;
  const y = session.pointerY - session.grabY - hostRect.top;
  session.ghost.style.transform = `translate3d(${x}px, ${y}px, 0)`;
}

function updateTarget(session: Session, list: HTMLElement): void {
  const next = computeTargetIndex(session, list);
  if (next === session.targetIndex) return;
  session.targetIndex = next;
  applyOffsets(session);
}

/** Remove o ghost e devolve os cards ao fluxo normal sem animação residual. */
function teardown(session: Session): void {
  session.detach();
  if (session.frame !== null) cancelAnimationFrame(session.frame);
  if (session.settleTimer !== null) window.clearTimeout(session.settleTimer);
  session.frame = null;
  session.settleTimer = null;
  session.ghost.remove();
  for (const el of session.elements) {
    el.style.transition = "none";
    el.style.transform = "";
  }
  void session.elements[0]?.offsetHeight;
  for (const el of session.elements) el.style.transition = "";
}

function createGhost(source: HTMLLIElement, grabX: number, grabY: number) {
  const ghost = document.createElement("div");
  ghost.className = "drag-ghost";
  ghost.setAttribute("aria-hidden", "true");

  const tiltLayer = document.createElement("div");
  tiltLayer.className = "drag-ghost-tilt";
  tiltLayer.style.transformOrigin = `${grabX}px ${grabY}px`;

  const clone = source.cloneNode(true) as HTMLLIElement;
  for (const attr of ["data-dragging", "data-note-id", "data-pressing", "style"]) {
    clone.removeAttribute(attr);
  }
  clone.style.width = `${source.offsetWidth || source.getBoundingClientRect().width}px`;
  for (const node of clone.querySelectorAll("button, input, textarea, select, a")) {
    node.setAttribute("tabindex", "-1");
  }

  tiltLayer.appendChild(clone);
  ghost.appendChild(tiltLayer);
  return { ghost, tiltLayer };
}

/**
 * Arrastar e soltar animado: o card sai do lugar inclinado e com sombra,
 * deixa uma vaga tracejada, os vizinhos deslizam para abrir espaço e, ao
 * soltar, o card assenta na nova posição antes da ordem ser gravada.
 */
export function useNoteDrag({ listRef, onCommit }: Options) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const finish = useCallback(
    (commit: boolean) => {
      const session = sessionRef.current;
      const list = listRef.current;
      if (!session || session.dropping) return;
      session.dropping = true;
      session.detach();
      if (session.frame !== null) {
        cancelAnimationFrame(session.frame);
        session.frame = null;
      }

      if (!commit) session.targetIndex = session.sourceIndex;
      const offsets = applyOffsets(session);

      const slot = session.slots[session.sourceIndex];
      const offset = offsets[session.sourceIndex];
      const listRect = list?.getBoundingClientRect();
      const hostRect = session.host.getBoundingClientRect();
      const destX =
        (listRect?.left ?? 0) - (list?.scrollLeft ?? 0) + slot.left + offset.dx - hostRect.left;
      const destY =
        (listRect?.top ?? 0) - (list?.scrollTop ?? 0) + slot.top + offset.dy - hostRect.top;

      session.ghost.dataset.dropping = "true";
      session.ghost.style.transform = `translate3d(${destX}px, ${destY}px, 0)`;
      session.tiltLayer.style.transform = "rotate(0deg)";

      const targetId =
        session.targetIndex !== session.sourceIndex ? session.ids[session.targetIndex] : null;

      session.settleTimer = window.setTimeout(
        () => {
          session.settleTimer = null;
          flushSync(() => {
            if (targetId) onCommitRef.current(session.sourceId, targetId);
            setDraggingId(null);
          });
          teardown(session);
          if (sessionRef.current === session) sessionRef.current = null;
        },
        prefersReducedMotion() ? 0 : DROP_MS,
      );
    },
    [listRef],
  );

  const start = useCallback(
    (sourceId: string, clientX: number, clientY: number) => {
      const list = listRef.current;
      if (!list || sessionRef.current) return;

      const elements = Array.from(list.querySelectorAll<HTMLLIElement>("li.task[data-note-id]"));
      const ids = elements.map((el) => el.dataset.noteId ?? "");
      const sourceIndex = ids.indexOf(sourceId);
      if (sourceIndex === -1) return;

      const listRect = list.getBoundingClientRect();
      const slots = elements.map((el) => toContentSlot(el, list, listRect));
      const grid = window.getComputedStyle(list).display === "grid";
      const gap =
        !grid && slots.length > 1
          ? Math.max(0, slots[1].top - (slots[0].top + slots[0].height))
          : 0;

      const source = elements[sourceIndex];
      const sourceRect = source.getBoundingClientRect();
      const grabX = clientX - sourceRect.left;
      const grabY = clientY - sourceRect.top;
      const host = list.closest<HTMLElement>(".panel") ?? document.body;
      const { ghost, tiltLayer } = createGhost(source, grabX, grabY);
      host.appendChild(ghost);

      const handlePointerMove = (event: PointerEvent) => {
        const current = sessionRef.current;
        if (!current || current.dropping) return;
        current.pointerX = event.clientX;
        current.pointerY = event.clientY;
        positionGhost(current);
        updateTarget(current, list);
      };
      const handlePointerUp = () => finish(true);
      const handlePointerCancel = () => finish(false);
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopImmediatePropagation();
        finish(false);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerCancel);
      window.addEventListener("keydown", handleKeyDown, true);

      const session: Session = {
        sourceId,
        ids,
        elements,
        slots,
        sourceIndex,
        targetIndex: sourceIndex,
        grid,
        gap,
        pointerX: clientX,
        pointerY: clientY,
        grabX,
        grabY,
        host,
        ghost,
        tiltLayer,
        tilt: 0,
        lastX: clientX,
        frame: null,
        settleTimer: null,
        dropping: false,
        detach: () => {
          window.removeEventListener("pointermove", handlePointerMove);
          window.removeEventListener("pointerup", handlePointerUp);
          window.removeEventListener("pointercancel", handlePointerCancel);
          window.removeEventListener("keydown", handleKeyDown, true);
        },
      };
      sessionRef.current = session;
      positionGhost(session);
      window.getSelection()?.removeAllRanges();
      setDraggingId(sourceId);

      if (typeof window.requestAnimationFrame !== "function") return;
      const tick = () => {
        const current = sessionRef.current;
        if (current !== session || session.dropping) return;

        // Rolagem automática perto das bordas da lista.
        if (list.scrollHeight > list.clientHeight) {
          const rect = list.getBoundingClientRect();
          let delta = 0;
          if (session.pointerY < rect.top + EDGE_SCROLL_PX) {
            delta = -Math.ceil((rect.top + EDGE_SCROLL_PX - session.pointerY) / 3);
          } else if (session.pointerY > rect.bottom - EDGE_SCROLL_PX) {
            delta = Math.ceil((session.pointerY - (rect.bottom - EDGE_SCROLL_PX)) / 3);
          }
          if (delta !== 0) {
            list.scrollTop += delta;
            updateTarget(session, list);
          }
        }

        // Inclinação suave que reage à velocidade horizontal do arraste.
        const velocity = session.pointerX - session.lastX;
        session.lastX = session.pointerX;
        const targetTilt = clamp(BASE_TILT + velocity * 0.6, -10, 6);
        session.tilt += (targetTilt - session.tilt) * 0.2;
        session.tiltLayer.style.transform = `rotate(${session.tilt.toFixed(2)}deg)`;

        session.frame = window.requestAnimationFrame(tick);
      };
      session.frame = window.requestAnimationFrame(tick);
    },
    [listRef, finish],
  );

  const cancel = useCallback(() => finish(false), [finish]);

  useEffect(() => {
    return () => {
      const session = sessionRef.current;
      if (session) teardown(session);
      sessionRef.current = null;
    };
  }, []);

  return { draggingId, start, cancel };
}
