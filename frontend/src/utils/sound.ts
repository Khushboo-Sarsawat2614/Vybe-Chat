export type VybeSoundPreset = 'vybe-chime' | 'crystal-ping' | 'synth-pulse';

export function playVybeChime(
  enabled: boolean,
  pitch = 587.33,
  preset: VybeSoundPreset = 'vybe-chime',
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (preset === 'crystal-ping') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch * 1.4, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.9, ctx.currentTime + 0.12);
    } else if (preset === 'synth-pulse') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(pitch * 0.75, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.15, ctx.currentTime + 0.16);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, ctx.currentTime + 0.14);
    }

    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore browser autoplay restrictions
  }
}
