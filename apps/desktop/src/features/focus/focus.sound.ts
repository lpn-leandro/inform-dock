type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as Window & { webkitAudioContext?: AudioContextCtor };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

let sharedContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;
  if (!sharedContext) {
    sharedContext = new Ctor();
  }
  if (sharedContext.state === "suspended") {
    void sharedContext.resume().catch(() => {});
  }
  return sharedContext;
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  peakGain = 0.08,
): void {
  const now = ctx.currentTime + startOffset;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);

  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

/** Efeito sonoro curto ao iniciar o bloco de foco ou pausa. */
export function playFocusStart(): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    playTone(ctx, 523.25, 0, 0.14, 0.07);
    playTone(ctx, 659.25, 0.09, 0.22, 0.08);
  } catch {
    // Áudio é opcional; falhas em ambientes sem dispositivo não devem afetar o timer.
  }
}

/** Efeito sonoro ao finalizar um bloco de foco ou pausa. */
export function playFocusFinish(): void {
  try {
    const ctx = getContext();
    if (!ctx) return;
    playTone(ctx, 587.33, 0, 0.18, 0.08);
    playTone(ctx, 739.99, 0.13, 0.18, 0.08);
    playTone(ctx, 880.0, 0.26, 0.36, 0.09);
  } catch {
    // Áudio é opcional; falhas em ambientes sem dispositivo não devem afetar o timer.
  }
}
