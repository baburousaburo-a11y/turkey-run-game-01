// All sound is synthesized with WebAudio oscillators: no audio files, no
// network, nothing to load. The context is created on the first user
// gesture (browsers block sound before one) and every effect is a short
// envelope on a plain waveform, so a silent browser never breaks the game.

/** Build the sound board. Call `unlock()` from a user gesture first. */
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Create the context (and resume it) from a key press or click. */
  function unlock() {
    if (ensure() && context.state === 'suspended') {
      context.resume().catch(() => {});
    }
  }

  /** One blip: a waveform sliding from `fromHz` to `toHz` over `seconds`. */
  function blip({ type = 'sine', fromHz = 440, toHz = 440, seconds = 0.12, delay = 0, volume = 1 }) {
    if (muted || !ensure() || context.state !== 'running') return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(fromHz, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  /** A short burst of filtered noise, for thuds and whooshes. */
  function noise({ seconds = 0.15, delay = 0, volume = 0.8, lowHz = 400 }) {
    if (muted || !ensure() || context.state !== 'running') return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowHz;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get isMuted() {
      return muted;
    },
    jump() {
      blip({ type: 'square', fromHz: 280, toHz: 620, seconds: 0.14, volume: 0.5 });
    },
    doubleJump() {
      blip({ type: 'square', fromHz: 420, toHz: 880, seconds: 0.12, volume: 0.4 });
    },
    corn() {
      blip({ type: 'sine', fromHz: 880, toHz: 1320, seconds: 0.1, volume: 0.6 });
      blip({ type: 'sine', fromHz: 1320, toHz: 1760, seconds: 0.12, delay: 0.07, volume: 0.4 });
    },
    feather() {
      blip({ type: 'triangle', fromHz: 660, toHz: 990, seconds: 0.12, volume: 0.6 });
      blip({ type: 'triangle', fromHz: 990, toHz: 1320, seconds: 0.12, delay: 0.09, volume: 0.6 });
      blip({ type: 'triangle', fromHz: 1320, toHz: 1980, seconds: 0.18, delay: 0.18, volume: 0.5 });
    },
    hit() {
      noise({ seconds: 0.22, volume: 0.9, lowHz: 320 });
      blip({ type: 'sawtooth', fromHz: 160, toHz: 55, seconds: 0.25, volume: 0.7 });
    },
    throwKnife() {
      noise({ seconds: 0.18, volume: 0.35, lowHz: 2400 });
    },
    gobble() {
      // The turkey's own call: four quick low gobbles, rising at the end.
      const notes = [180, 150, 170, 140, 220];
      notes.forEach((hz, i) => {
        blip({ type: 'square', fromHz: hz, toHz: hz * 0.82, seconds: 0.09, delay: i * 0.09, volume: 0.4 });
      });
    },
    escaped() {
      [523, 659, 784, 1047].forEach((hz, i) => {
        blip({ type: 'triangle', fromHz: hz, toHz: hz, seconds: 0.22, delay: i * 0.13, volume: 0.6 });
      });
    },
    caught() {
      [392, 330, 262, 196].forEach((hz, i) => {
        blip({ type: 'sawtooth', fromHz: hz, toHz: hz * 0.94, seconds: 0.28, delay: i * 0.16, volume: 0.45 });
      });
    },
  };
}
