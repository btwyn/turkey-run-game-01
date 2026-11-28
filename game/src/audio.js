// All sound is synthesised with WebAudio — no audio files. A tiny helper builds
// short oscillator/noise blips (gobble, boing, whoosh, sting, fanfare) and a mute
// toggle. The context is created lazily on the first user gesture, so loading the
// page never asks the browser for sound.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** One oscillator note with a pitch slide and an exponential fade. */
  function tone(type, from, to, seconds, when, volume) {
    if (!context || muted) return;
    const start = context.currentTime + (when || 0);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, from), start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
    gain.gain.setValueAtTime(volume || 0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  /** A burst of filtered noise, for whooshes, thuds and feather rustles. */
  function noise(seconds, when, volume, lowpass) {
    if (!context || muted) return;
    const start = context.currentTime + (when || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume || 0.2, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    gobble() {
      // Three quick descending "gob-gob-gob" clucks.
      tone('square', 320, 180, 0.09, 0, 0.16);
      tone('square', 300, 160, 0.09, 0.11, 0.16);
      tone('square', 280, 140, 0.12, 0.22, 0.18);
    },
    jump() {
      tone('sine', 280, 620, 0.16, 0, 0.22);
    },
    slide() {
      noise(0.18, 0, 0.14, 900);
    },
    corn() {
      tone('triangle', 880, 1320, 0.1, 0, 0.2);
      tone('triangle', 1320, 1760, 0.08, 0.08, 0.14);
    },
    whoosh() {
      noise(0.22, 0, 0.2, 2400);
    },
    hit() {
      tone('sawtooth', 220, 60, 0.3, 0, 0.26);
      noise(0.2, 0, 0.22, 700);
    },
    caught() {
      // A sad little descending sting: dinner is served.
      tone('sawtooth', 392, 392, 0.22, 0, 0.2);
      tone('sawtooth', 330, 330, 0.22, 0.22, 0.2);
      tone('sawtooth', 262, 196, 0.5, 0.44, 0.22);
    },
    escape() {
      // A bright rising fanfare: freedom!
      const notes = [523, 659, 784, 1047];
      for (let i = 0; i < notes.length; i += 1) tone('triangle', notes[i], notes[i], 0.22, i * 0.13, 0.22);
      tone('triangle', 1319, 1319, 0.4, 0.55, 0.2);
    },
    click() {
      tone('sine', 660, 660, 0.05, 0, 0.14);
    },
  };
}
