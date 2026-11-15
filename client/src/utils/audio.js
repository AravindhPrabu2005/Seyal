// Synthesized Audio System using Web Audio API

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.ambientSource = null;
    this.ambientGain = null;
    this.ambientType = null;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.ctx = new AudioContext();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Play a gentle notification chime
  playChime(volume = 0.5) {
    this.init();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime + idx * 0.08);

      gain.gain.setValueAtTime(0, this.ctx.currentTime + idx * 0.08);
      gain.gain.linearRampToValueAtTime(volume * 0.4, this.ctx.currentTime + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + idx * 0.08 + 0.8);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(this.ctx.currentTime + idx * 0.08);
      osc.stop(this.ctx.currentTime + idx * 0.08 + 0.85);
    });
  }

  // Play Pomodoro Work/Break Complete Celebration Bell
  playBell(volume = 0.6) {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, this.ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.3); // A5

    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.8);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 2.0);
  }

  // Play triumphant Celebration Fanfare (Ascending chord sequence)
  playCelebration(volume = 0.5) {
    try {
      this.init();
      if (!this.ctx) return;

      // C5, E5, G5, B5, C6 (Ascending triumphant arpeggio)
      const chord = [523.25, 659.25, 783.99, 987.77, 1046.5];
      chord.forEach((freq, idx) => {
        const startTime = this.ctx.currentTime + idx * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(volume * 0.45, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.9);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.95);
      });
    } catch (e) {
      // Audio playback fails gracefully if blocked by browser policy
    }
  }

  // Alarm Tone (Urgent repeating alert)
  playAlarmTone(soundType = 'bell', volume = 0.7) {
    this.init();
    if (!this.ctx) return;

    const count = 3;
    for (let i = 0; i < count; i++) {
      const startTime = this.ctx.currentTime + i * 0.25;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      if (soundType === 'digital') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, startTime);
        osc.frequency.setValueAtTime(1760, startTime + 0.1);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, startTime);
        osc.frequency.setValueAtTime(880, startTime + 0.1);
      }

      gain.gain.setValueAtTime(volume * 0.5, startTime);
      gain.gain.linearRampToValueAtTime(0.001, startTime + 0.18);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.2);
    }
  }

  // Play subtle crisp task complete pop/chime
  playComplete(volume = 0.5) {
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, this.ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(1174.66, this.ctx.currentTime + 0.12); // D6

      gain.gain.setValueAtTime(0, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(volume * 0.4, this.ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.28);
    } catch (e) {}
  }

  // Play positive success confirmation sound
  playSuccess(volume = 0.5) {
    try {
      this.init();
      if (!this.ctx) return;

      const notes = [523.25, 783.99]; // C5, G5
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        const startTime = this.ctx.currentTime + idx * 0.09;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(volume * 0.35, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.38);
      });
    } catch (e) {}
  }

  // Play subtle UI button click
  playClick() {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  // Start Ambient Background Focus Sounds (White Noise / Rain / Ticking)
  startAmbient(type = 'whitenoise', volume = 0.2) {
    this.stopAmbient();
    this.init();
    if (!this.ctx) return;

    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'whitenoise') {
      // True uniform broadband white noise with smooth masking texture
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.45;
      }
    } else if (type === 'rain') {
      // Realistic soothing rain: deep atmospheric brown-pink wash + individual droplet impulses + natural swell
      let lastOut = 0.0;
      let dropletDecay = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Lowpass pink/brown filter for wet background wash
        lastOut = (lastOut + 0.045 * white) / 1.045;
        let sample = lastOut * 3.2;

        // Random rain droplets (sharp tiny water impulses with decay)
        if (Math.random() < 0.005) {
          dropletDecay = (Math.random() * 0.7 + 0.3) * (Math.random() > 0.5 ? 1 : -1);
        }
        if (Math.abs(dropletDecay) > 0.001) {
          sample += dropletDecay * 0.6;
          dropletDecay *= 0.93;
        }

        // Natural gentle undulating swell (varying shower intensity)
        const swell = 0.88 + 0.12 * Math.sin((i / bufferSize) * Math.PI * 6);
        data[i] = sample * swell;
      }
    } else if (type === 'tick') {
      // Periodic clock clicks
      for (let i = 0; i < bufferSize; i++) {
        if (i % this.ctx.sampleRate < 45) {
          data[i] = (Math.random() * 2 - 1) * 0.5;
        } else {
          data[i] = 0;
        }
      }
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Dedicated filter shaping for distinctive sonic profiles
    let lastNode = noise;
    if (type === 'whitenoise') {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4500, this.ctx.currentTime);
      noise.connect(filter);
      lastNode = filter;
    } else if (type === 'rain') {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, this.ctx.currentTime);
      noise.connect(filter);
      lastNode = filter;
    }

    const gainNode = this.ctx.createGain();
    const finalVol = type === 'whitenoise' ? volume * 0.22 : volume * 0.35;
    gainNode.gain.setValueAtTime(finalVol, this.ctx.currentTime);

    lastNode.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    noise.start();
    this.ambientSource = noise;
    this.ambientGain = gainNode;
    this.ambientType = type;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('seyal_ambient_changed', {
        detail: { isPlaying: true, type, volume }
      }));
    }
  }

  setAmbientVolume(volume) {
    if (this.ambientGain && this.ctx) {
      const finalVol = this.ambientType === 'whitenoise' ? volume * 0.22 : volume * 0.35;
      this.ambientGain.gain.setValueAtTime(finalVol, this.ctx.currentTime);
    }
  }

  getAmbientStatus() {
    return {
      isPlaying: Boolean(this.ambientSource),
      type: this.ambientType,
    };
  }

  stopAmbient() {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch (e) {
        // ignore
      }
      this.ambientSource = null;
      this.ambientType = null;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('seyal_ambient_changed', {
          detail: { isPlaying: false, type: null }
        }));
      }
    }
  }
}

const soundInstance = new SoundSystem();
export const sounds = new Proxy(soundInstance, {
  get(target, prop) {
    if (prop in target) {
      const val = target[prop];
      return typeof val === 'function' ? val.bind(target) : val;
    }
    // Return a safe no-op function for any unknown sound method to prevent runtime crashes
    return () => {};
  },
});
