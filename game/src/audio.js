// Sunnypatch Valley's sounds are all synthesized with the Web Audio API —
// no sound files, nothing to download. A few short tones: a soft plip for
// planting, a patter for watering, a chime for harvest, a ding for coins.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    plant() { tone(420, 0.12, 'sine', 0.12); tone(630, 0.1, 'sine', 0.08, 0.06); },
    water() {
      for (let i = 0; i < 5; i += 1) tone(900 + i * 120, 0.07, 'triangle', 0.05, i * 0.05);
    },
    harvest() { tone(523, 0.12, 'sine', 0.12); tone(784, 0.18, 'sine', 0.12, 0.08); },
    coin() { tone(988, 0.1, 'sine', 0.1); tone(1319, 0.16, 'sine', 0.1, 0.07); },
    error() { tone(160, 0.15, 'square', 0.05); },
    day() { tone(392, 0.12, 'sine', 0.09); tone(523, 0.12, 'sine', 0.09, 0.1); tone(659, 0.2, 'sine', 0.09, 0.2); },
  };
}
