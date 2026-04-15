const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let noiseBuffer: AudioBuffer | null = null;
const getNoiseBuffer = (ctx: AudioContext) => {
  if (noiseBuffer) return noiseBuffer;
  const bufferSize = ctx.sampleRate * 2;
  noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
};

const CHORDS = [
  [53, 57, 60, 64, 67], // Fmaj9 (Wonder, uplifting)
  [48, 52, 55, 59, 62], // Cmaj9 (Resolution, calm)
  [45, 48, 52, 55, 62], // Am11 (Slight mystery, depth)
  [43, 50, 53, 57, 60], // G11 (Suspense, floating)
];

const PRESETS = [
  { // 0: Ethereal
    bpm: 70, duckingDepth: 0.4, duckingDuration: 0.5, arp: false,
    kickPattern: (s: number) => s % 16 === 0,
    hatPattern: (s: number) => false,
    padOsc: 'sine' as OscillatorType, kickFreq: 60,
    kickDecay: 0.6, hatType: 'soft', sfxOsc: 'sine' as OscillatorType, sfxOctave: 2, sfxChaos: 0.1, burstSpeed: 0.06
  },
  { // 1: Deep Space
    bpm: 60, duckingDepth: 0.5, duckingDuration: 0.6, arp: false,
    kickPattern: (s: number) => s % 16 === 0,
    hatPattern: (s: number) => s % 8 === 4,
    padOsc: 'triangle' as OscillatorType, kickFreq: 45,
    kickDecay: 0.8, hatType: 'dark', sfxOsc: 'triangle' as OscillatorType, sfxOctave: 1, sfxChaos: 0.08, burstSpeed: 0.08
  },
  { // 2: Crystal Cave
    bpm: 85, duckingDepth: 0.3, duckingDuration: 0.3, arp: true,
    kickPattern: (s: number) => s % 16 === 0 || s % 16 === 10,
    hatPattern: (s: number) => s % 4 === 2,
    padOsc: 'sine' as OscillatorType, kickFreq: 80,
    kickDecay: 0.3, hatType: 'bright', sfxOsc: 'sine' as OscillatorType, sfxOctave: 3, sfxChaos: 0.04, burstSpeed: 0.03
  },
  { // 3: Neon Cyber
    bpm: 100, duckingDepth: 0.6, duckingDuration: 0.25, arp: true,
    kickPattern: (s: number) => s % 4 === 0,
    hatPattern: (s: number) => s % 2 === 1,
    padOsc: 'sawtooth' as OscillatorType, kickFreq: 90,
    kickDecay: 0.2, hatType: 'noisy', sfxOsc: 'square' as OscillatorType, sfxOctave: 2, sfxChaos: 0.02, burstSpeed: 0.02
  },
  { // 4: Lo-Fi Zen
    bpm: 75, duckingDepth: 0.5, duckingDuration: 0.35, arp: false,
    kickPattern: (s: number) => s % 16 === 0 || s % 16 === 11,
    hatPattern: (s: number) => s % 2 === 0,
    padOsc: 'triangle' as OscillatorType, kickFreq: 70,
    kickDecay: 0.4, hatType: 'lofi', sfxOsc: 'triangle' as OscillatorType, sfxOctave: 2, sfxChaos: 0.06, burstSpeed: 0.05
  }
];

class AudioEngine {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null;
  duckingGain: GainNode | null = null;
  musicGain: GainNode | null = null;
  sfxGain: GainNode | null = null;
  beatGain: GainNode | null = null;
  delayNode: DelayNode | null = null;
  feedbackGain: GainNode | null = null;
  delayFilter: BiquadFilterNode | null = null;

  isMasterMuted = true;
  masterVol = 0.5;
  soundscape = 0;
  musicVol = 0.3;
  beatVol = 0.3;
  hoverVol = 0.3;
  clickVol = 0.3;

  currentStep = 0;
  nextNoteTime = 0;
  currentChordIndex = 0;
  musicTimeout: number | null = null;
  lastHoverTime = 0;

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();

    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.gain.value = this.isMasterMuted ? 0 : this.masterVol;

    this.duckingGain = this.ctx.createGain();
    this.duckingGain.connect(this.masterGain);
    this.duckingGain.gain.value = 1.0;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVol;
    this.musicGain.connect(this.duckingGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 1.0;
    this.sfxGain.connect(this.duckingGain);

    this.beatGain = this.ctx.createGain();
    this.beatGain.gain.value = this.beatVol;
    this.beatGain.connect(this.masterGain); // Beat bypasses ducking

    // Lush Delay Network
    this.delayNode = this.ctx.createDelay(2.0);
    this.delayNode.delayTime.value = (60 / PRESETS[this.soundscape].bpm) * 0.75; // Dotted 8th
    
    this.feedbackGain = this.ctx.createGain();
    this.feedbackGain.gain.value = 0.6; // Lush tails

    this.delayFilter = this.ctx.createBiquadFilter();
    this.delayFilter.type = 'lowpass';
    this.delayFilter.frequency.value = 1500;

    this.delayNode.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayFilter);
    this.delayFilter.connect(this.delayNode);
    this.delayNode.connect(this.duckingGain); // Delay gets ducked too!

    this.musicGain.connect(this.delayNode);
    this.sfxGain.connect(this.delayNode);

    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.schedule();
  }

  toggleMasterMute() {
    this.isMasterMuted = !this.isMasterMuted;
    if (!this.ctx && !this.isMasterMuted) {
      this.init();
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.isMasterMuted ? 0 : this.masterVol, this.ctx.currentTime, 0.1);
      if (!this.isMasterMuted && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }
    return this.isMasterMuted;
  }

  setSoundscape(index: number) {
    this.soundscape = index;
    if (this.delayNode && this.ctx) {
      this.delayNode.delayTime.setTargetAtTime((60 / PRESETS[index].bpm) * 0.75, this.ctx.currentTime, 0.1);
    }
  }

  setVolume(type: 'master' | 'music' | 'beat' | 'click' | 'hover', val: number) {
    const normalized = val / 100;
    if (type === 'master') {
      this.masterVol = normalized;
      if (this.masterGain && !this.isMasterMuted) {
        this.masterGain.gain.setTargetAtTime(normalized, this.ctx?.currentTime || 0, 0.1);
      }
    }
    if (type === 'music') { 
      this.musicVol = normalized; 
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(normalized, this.ctx?.currentTime || 0, 0.1); 
    }
    if (type === 'beat') { 
      this.beatVol = normalized; 
      if (this.beatGain) this.beatGain.gain.setTargetAtTime(normalized, this.ctx?.currentTime || 0, 0.1); 
    }
    if (type === 'click') { this.clickVol = normalized; }
    if (type === 'hover') { this.hoverVol = normalized; }
  }

  schedule() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const preset = PRESETS[this.soundscape];
    const stepDuration = 60 / preset.bpm / 4; // 16th note

    // Catch up if tab was backgrounded
    if (this.nextNoteTime < now - 0.5) {
      this.nextNoteTime = now + 0.1;
    }

    // Schedule ahead
    while (this.nextNoteTime < now + 0.15) {
      this.playStep(this.currentStep, this.nextNoteTime, preset);
      this.nextNoteTime += stepDuration;
      this.currentStep++;
    }

    if (this.musicTimeout) window.clearTimeout(this.musicTimeout);
    this.musicTimeout = window.setTimeout(() => this.schedule(), 50);
  }

  playStep(step: number, time: number, preset: typeof PRESETS[0]) {
    const bar = Math.floor(step / 16);
    this.currentChordIndex = Math.floor(bar / 2) % CHORDS.length;
    const chord = CHORDS[this.currentChordIndex];

    // Pad / Chords (Every 2 bars)
    if (step % 32 === 0) {
      this.playChord(time, chord, preset);
    }

    // Bass (Every bar)
    if (step % 16 === 0) {
      this.playBass(time, chord[0] - 12, preset);
    }

    // Arp (8th notes)
    if (preset.arp && step % 2 === 0) {
      const arpPattern = [0, 2, 1, 3, 2, 4, 3, 1];
      const noteIndex = arpPattern[(step / 2) % arpPattern.length];
      const note = chord[noteIndex] + 12; // 1 octave up
      this.playArpNote(time, note, preset);
    }

    // Drums
    if (preset.kickPattern(step)) {
      this.playKick(time, preset);
      this.triggerDucking(time, preset.duckingDepth, preset.duckingDuration);
    }

    if (preset.hatPattern(step)) {
      this.playHat(time, preset);
    }
  }

  triggerDucking(time: number, depth: number, duration: number) {
    if (!this.duckingGain) return;
    this.duckingGain.gain.cancelScheduledValues(time);
    // Instant drop for punchiness
    this.duckingGain.gain.setValueAtTime(1.0 - depth, time);
    // Smooth curve back up
    this.duckingGain.gain.exponentialRampToValueAtTime(1.0, time + duration);
  }

  playChord(time: number, chord: number[], preset: typeof PRESETS[0]) {
    if (!this.ctx || this.musicVol === 0 || this.isMasterMuted) return;

    chord.forEach((midi) => {
      const freq = m2f(midi);
      const osc1 = this.ctx!.createOscillator();
      const osc2 = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      const filter = this.ctx!.createBiquadFilter();

      osc1.type = preset.padOsc;
      osc2.type = preset.padOsc;

      // Lush detune
      osc1.frequency.value = freq;
      osc2.frequency.value = freq * 1.005;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, time);
      filter.frequency.exponentialRampToValueAtTime(preset.padOsc === 'sawtooth' ? 1500 : 800, time + 2);
      filter.frequency.exponentialRampToValueAtTime(400, time + 8);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain!);

      gain.gain.setValueAtTime(0, time);
      const maxGain = (preset.padOsc === 'sawtooth' ? 0.04 : 0.08) / chord.length;
      gain.gain.linearRampToValueAtTime(maxGain, time + 2);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 8);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + 8);
      osc2.stop(time + 8);
    });
  }

  playBass(time: number, midi: number, preset: typeof PRESETS[0]) {
    if (!this.ctx || this.musicVol === 0 || this.isMasterMuted) return;
    const freq = m2f(midi);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = preset.padOsc === 'sawtooth' ? 'sawtooth' : 'sine';
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.15, time + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 2);

    osc.connect(gain);
    gain.connect(this.musicGain!);

    osc.start(time);
    osc.stop(time + 2);
  }

  playArpNote(time: number, midi: number, preset: typeof PRESETS[0]) {
    if (!this.ctx || this.musicVol === 0 || this.isMasterMuted) return;
    const freq = m2f(midi);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = preset.padOsc === 'sawtooth' ? 'square' : 'sine';
    osc.frequency.value = freq;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, time);
    filter.frequency.exponentialRampToValueAtTime(500, time + 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.05, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);

    osc.start(time);
    osc.stop(time + 0.5);
  }

  playKick(time: number, preset: typeof PRESETS[0]) {
    if (!this.ctx || this.beatVol === 0 || this.isMasterMuted) return;
    
    // 1. Sub Body (The boom)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    
    subOsc.type = preset.padOsc === 'sawtooth' ? 'triangle' : 'sine';
    
    subOsc.connect(filter);
    filter.connect(subGain);
    subGain.connect(this.beatGain!);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(preset.hatType === 'lofi' ? 150 : 400, time);
    filter.frequency.exponentialRampToValueAtTime(50, time + preset.kickDecay);

    subOsc.frequency.setValueAtTime(preset.kickFreq * 2, time);
    subOsc.frequency.exponentialRampToValueAtTime(preset.kickFreq / 2, time + 0.1);
    subOsc.frequency.exponentialRampToValueAtTime(10, time + preset.kickDecay);

    subGain.gain.setValueAtTime(1.0, time);
    subGain.gain.exponentialRampToValueAtTime(0.001, time + preset.kickDecay);

    subOsc.start(time);
    subOsc.stop(time + preset.kickDecay);

    // 2. Transient Click (Only for punchier presets to blend better)
    if (preset.hatType !== 'soft' && preset.hatType !== 'lofi') {
      const clickOsc = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      clickOsc.type = 'square';
      clickOsc.connect(clickGain);
      clickGain.connect(this.beatGain!);

      clickOsc.frequency.setValueAtTime(preset.hatType === 'noisy' ? 4000 : 1500, time);
      clickOsc.frequency.exponentialRampToValueAtTime(100, time + 0.02);

      clickGain.gain.setValueAtTime(0.2, time);
      clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.02);

      clickOsc.start(time);
      clickOsc.stop(time + 0.02);
    }
  }

  playHat(time: number, preset: typeof PRESETS[0]) {
    if (!this.ctx || this.beatVol === 0 || this.isMasterMuted) return;
    
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = getNoiseBuffer(this.ctx);
    
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.beatGain!);

    if (preset.hatType === 'dark') {
      filter.type = 'bandpass';
      filter.frequency.value = 4000;
      filter.Q.value = 1;
    } else if (preset.hatType === 'lofi') {
      filter.type = 'bandpass';
      filter.frequency.value = 3000;
      filter.Q.value = 0.5;
    } else if (preset.hatType === 'noisy') {
      filter.type = 'highpass';
      filter.frequency.value = 6000;
    } else {
      filter.type = 'highpass';
      filter.frequency.value = 8000;
    }

    const decay = preset.hatType === 'lofi' ? 0.08 : 0.05;

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(preset.hatType === 'noisy' ? 0.15 : 0.2, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    noiseSource.start(time);
    noiseSource.stop(time + decay);
  }

  playHoverSpark() {
    if (!this.ctx && !this.isMasterMuted) this.init();
    if (!this.ctx || this.hoverVol === 0 || this.isMasterMuted) return;
    
    const now = this.ctx.currentTime;
    const preset = PRESETS[this.soundscape];
    
    // Use preset-specific chaos for debounce
    if (now - this.lastHoverTime < preset.sfxChaos) return;
    this.lastHoverTime = now;

    const chord = CHORDS[this.currentChordIndex];
    const octave = preset.sfxOctave * 12;
    const midi = chord[Math.floor(Math.random() * chord.length)] + octave;
    const freq = m2f(midi);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    const filter = this.ctx.createBiquadFilter();
    
    osc.type = preset.sfxOsc;
    osc.frequency.value = freq;

    panner.pan.value = (Math.random() * 2) - 1;

    filter.type = 'lowpass';
    filter.frequency.value = preset.sfxOsc === 'sine' ? 5000 : 2000;

    gain.gain.setValueAtTime(0, now);
    let volMult = 0.05;
    if (preset.sfxOsc === 'sine') volMult = 0.06;
    if (preset.sfxOsc === 'triangle') volMult = 0.18;
    if (preset.sfxOsc === 'square') volMult = 0.03;
    
    gain.gain.linearRampToValueAtTime(this.hoverVol * volMult, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.sfxGain!);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  playBurst() {
    if (!this.ctx && !this.isMasterMuted) this.init();
    if (!this.ctx || this.clickVol === 0 || this.isMasterMuted) return;
    
    const now = this.ctx.currentTime;
    const preset = PRESETS[this.soundscape];
    const chord = CHORDS[this.currentChordIndex];

    for(let i=0; i<6; i++) {
      const midi = chord[i % chord.length] + (preset.sfxOctave * 12) + (Math.floor(i/3)*12);
      const freq = m2f(midi);
      const t = now + i * preset.burstSpeed;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner();
      const filter = this.ctx.createBiquadFilter();
      
      osc.type = preset.sfxOsc;
      osc.frequency.value = freq;

      panner.pan.value = (i % 2 === 0 ? 1 : -1) * 0.5;

      filter.type = 'lowpass';
      filter.frequency.value = preset.sfxOsc === 'sine' ? 5000 : 2500;

      gain.gain.setValueAtTime(0, t);
      let volMult = 0.08;
      if (preset.sfxOsc === 'sine') volMult = 0.08;
      if (preset.sfxOsc === 'triangle') volMult = 0.25;
      if (preset.sfxOsc === 'square') volMult = 0.05;
      
      gain.gain.linearRampToValueAtTime(this.clickVol * volMult, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.5);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxGain!);

      osc.start(t);
      osc.stop(t + 1.5);
    }
  }
}

export const audioEngine = new AudioEngine();
