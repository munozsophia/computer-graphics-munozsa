// audio.js: a tiny synthesized beat (Web Audio, no audio files).
// a scheduler plays one 16th note at a time a little ahead of the audio clock,
// and remembers when each kick drum plays so the lights can pulse with it.

const BPM = 124;
const STEP_SECONDS = 60 / BPM / 4;                 // one 16th note
const ROOTS = [110, 87.31, 98, 82.41];             // bass note for each bar: A F G E
const ARP = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 392]; // a minor pentatonic

export class Synth {
    constructor() {
        this.ctx = null;
        this.playing = false;
        this.level = 1;          // 0 kick only ... 3 everything
        this.kicks = [];         // audio clock times of scheduled kick drums
        this.volume = 0.6;
    }

    // browsers only allow sound after a click or key press, so the context is made lazily
    ensure() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.master = this.ctx.createGain();
            this.master.gain.value = this.volume;
            const compressor = this.ctx.createDynamicsCompressor();
            this.master.connect(compressor);
            compressor.connect(this.ctx.destination);
            this.noise = this.makeNoise();
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    setVolume(v) {
        this.volume = v;
        if (this.master) this.master.gain.value = v;
    }

    makeNoise() {
        const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }

    start() {
        this.ensure();
        this.stop();
        this.step = 0;
        this.kicks = [];
        this.nextTime = this.ctx.currentTime + 0.1;
        this.startTime = this.nextTime;
        this.playing = true;
        this.timer = setInterval(() => this.schedule(), 25);
    }

    stop() {
        clearInterval(this.timer);
        this.playing = false;
    }

    // seconds since the music started (the show follows this clock so they stay in sync)
    getTime() {
        return this.ctx ? this.ctx.currentTime - this.startTime : 0;
    }

    // 1 right on a kick drum, falling toward 0 after it
    getBeat() {
        if (!this.ctx || !this.playing) return 0;
        const now = this.ctx.currentTime;
        let last = -1;
        for (const t of this.kicks) if (t <= now) last = t;
        if (last < 0) return 0;
        return Math.exp(-(now - last) * 7);
    }

    schedule() {
        while (this.nextTime < this.ctx.currentTime + 0.12) {
            this.playStep(this.step, this.nextTime);
            this.nextTime += STEP_SECONDS;
            this.step++;
        }
        this.kicks = this.kicks.filter((t) => t > this.ctx.currentTime - 1);
    }

    playStep(step, t) {
        const s = step % 16;
        const bar = Math.floor(step / 16) % 4;
        if (s % 4 === 0) { this.kick(t); this.kicks.push(t); }
        if (this.level >= 1 && s % 4 === 2) this.hat(t, 0.18);
        if (this.level >= 1 && [0, 3, 6, 10].includes(s)) this.bass(t, ROOTS[bar]);
        if (this.level >= 2 && (s === 4 || s === 12)) this.clap(t);
        if (this.level >= 2 && s % 2 === 0) this.pluck(t, ARP[(step / 2 + bar) % ARP.length | 0], 0.1);
        if (this.level >= 3 && s % 2 === 1) this.hat(t, 0.08);
    }

    kick(t) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        g.gain.setValueAtTime(1, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.35);
    }

    hat(t, volume) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noise;
        const f = this.ctx.createBiquadFilter();
        f.type = 'highpass'; f.frequency.value = 7000;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(volume, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        src.connect(f); f.connect(g); g.connect(this.master);
        src.start(t, Math.random()); src.stop(t + 0.06);
    }

    clap(t) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noise;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 1600;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        src.connect(f); f.connect(g); g.connect(this.master);
        src.start(t, Math.random()); src.stop(t + 0.18);
    }

    bass(t, freq) {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = 420;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        o.connect(f); f.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.22);
    }

    pluck(t, freq, volume) {
        const o = this.ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = freq;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(volume, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.18);
    }

    // a short note for the interactive mode (works without the music playing)
    blip(freq) {
        this.ensure();
        this.pluck(this.ctx.currentTime, freq, 0.25);
    }
}
