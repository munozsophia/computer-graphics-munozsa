// show.js: level 4. a timed light show (synced to the synth) and an interactive mode.
import { EFFECTS, EFFECT_ORDER } from './state.js';

const SHOW_LENGTH = 72; // seconds = 9 sections of 8 seconds

// each section picks an effect and how busy the music is
const SECTIONS = [
    { name: 'Intro: Blinn-Phong', effect: 'blinn', synth: 1 },
    { name: 'Neon rim', effect: 'neonrim', synth: 1, tex: 'metalplates', glow: 0.6 },
    { name: 'Drop: wire glow', effect: 'wire', synth: 2 },
    { name: 'The city wakes up', effect: 'windows', synth: 2, tex: 'walkway', glow: 0.8 },
    { name: 'Toon', effect: 'toon', synth: 3 },
    { name: 'Split lights', effect: 'split', synth: 3, tex: 'tiles081', glow: 0.8 },
    { name: 'Stained glass', effect: 'glass', synth: 3, tex: 'tiles059', glow: 0.7 },
    { name: 'Projection mapping', effect: 'projection', synth: 3 },
    { name: 'Finale: everything', effect: 'cycle', synth: 3, tex: 'cycle', glow: 0.7 },
];

function hsl(h, s = 100, l = 55) {
    h = ((h % 360) + 360) % 360;
    return `hsl(${h}, ${s}%, ${l}%)`;
}

// the canvas needs hex colors for the <input type=color>, so convert once
function toHex(cssColor) {
    const c = document.createElement('canvas').getContext('2d');
    c.fillStyle = cssColor;
    return c.fillStyle;
}

export const SECTION_COUNT = SECTIONS.length;

export class Show {
    constructor(state, synth, camera) {
        this.state = state;
        this.synth = synth;
        this.camera = camera;
        this.running = false;
        this.sectionName = '';
        this.sectionIndex = 0;
        this.lastSection = -1;
        this.snapshot = null;
    }

    start() {
        this.snapshot = JSON.parse(JSON.stringify(this.state));
        this.state.mode = 'show';
        this.running = true;
        this.lastSection = -1;
        this.synth.level = 1;
        this.synth.start();
    }

    // put the settings back the way they were before the show
    stop() {
        this.running = false;
        this.synth.stop();
        if (this.snapshot) {
            const mode = this.state.mode;
            Object.assign(this.state, this.snapshot);
            this.state.mode = mode === 'show' ? 'interactive' : mode;
            this.snapshot = null;
        }
    }

    // called every frame while the show runs, changes the state from the music clock
    update() {
        const t = Math.max(0, this.synth.getTime()); // the music starts a moment after the click
        if (t >= SHOW_LENGTH) { this.stop(); return true; } // true = the show ended

        const s = this.state;
        const index = Math.min(SECTIONS.length - 1, Math.floor(t / 8));
        const section = SECTIONS[index];
        if (index !== this.lastSection) {
            this.lastSection = index;
            this.sectionIndex = index;
            this.synth.level = section.synth;
            this.sectionName = section.name;
        }

        // the effect: the finale changes it on every bar
        s.effect = section.effect === 'cycle'
            ? EFFECT_ORDER[(Math.floor(t * 124 / 60 / 2)) % EFFECT_ORDER.length]
            : section.effect;

        // colors drift around the color wheel
        const hue = t * 22;
        s.p1.color = toHex(hsl(hue + 300));
        s.p2.color = toHex(hsl(hue + 180));
        s.dir.color = toHex(hsl(hue + 230, 60, 70));
        for (const id of Object.keys(EFFECTS)) {
            s.fx[id].colorA = toHex(hsl(hue + 300));
            s.fx[id].colorB = toHex(hsl(hue + 170));
        }

        // lights sweep in and out and bob up and down
        s.p1.radius = 0.9 + 0.35 * Math.sin(t * 0.7);
        s.p2.radius = 0.9 + 0.35 * Math.cos(t * 0.6);
        s.p1.height = 0.45 + 0.3 * Math.sin(t * 0.9);
        s.p2.height = 0.45 + 0.3 * Math.sin(t * 0.8 + 2);
        s.p1.speed = 0.5 + 0.5 * index / (SECTIONS.length - 1);
        s.p2.speed = s.p1.speed;
        s.night = 0.65 + 0.2 * Math.sin(t * 0.4);

        // the camera slowly circles and breathes
        this.camera.azimuth = 0.6 + t * 0.14;
        this.camera.elevation = 0.28 + 0.14 * Math.sin(t * 0.35);
        this.camera.distance = 3.1 + 0.4 * Math.sin(t * 0.25);

        // the finale also blends a second texture in on the beat
        // sections with a texture blend it in (it pulses a little on the beat);
        // the finale changes texture every bar
        const texList = ['bricks', 'road', 'metalplates', 'walkway', 'tiles081', 'tiles059'];
        s.texGlow = false;
        if (section.tex) {
            s.texture2 = section.tex === 'cycle' ? texList[Math.floor(t / 2) % texList.length] : section.tex;
            s.blend = section.glow * (0.7 + 0.5 * this.synth.getBeat());
        } else s.blend = 0;
        return false;
    }

    get progress() {
        return Math.min(1, this.synth.getTime() / SHOW_LENGTH);
    }
}

// interactive mode
const NOTES = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
const PALETTES = [
    ['#ff2bd6', '#19e6ff'], ['#ffb000', '#ff2b2b'], ['#7cff4a', '#19e6ff'], ['#9a5cff', '#ff7ad9'],
];

export class Interactive {
    constructor(state, synth, camera, canvas) {
        this.state = state;
        this.synth = synth;
        this.camera = camera;
        this.palette = 0;
        this.mouse = null; // normalized mouse position, or null when it has not moved yet

        canvas.addEventListener('pointermove', (e) => {
            if (e.buttons !== 0) return; // dragging orbits the camera instead
            const r = canvas.getBoundingClientRect();
            this.mouse = [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
        });

        window.addEventListener('keydown', (e) => {
            if (state.mode !== 'interactive' || e.repeat) return;
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
            this.onKey(e);
        });
    }

    onKey(e) {
        const s = this.state;
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= EFFECT_ORDER.length) {
            s.effect = EFFECT_ORDER[n - 1];
            s.flash = 1;
            this.synth.blip(NOTES[n - 1]);
            this.onEffectChanged && this.onEffectChanged();
        } else if (e.key === ' ') {
            e.preventDefault();
            s.flash = 1;
            this.synth.blip(110);
        } else if (e.key === 'c' || e.key === 'C') {
            this.palette = (this.palette + 1) % PALETTES.length;
            const [a, b] = PALETTES[this.palette];
            s.p1.color = a; s.p2.color = b;
            for (const id of Object.keys(s.fx)) { s.fx[id].colorA = a; s.fx[id].colorB = b; }
            s.flash = 0.6;
        } else if (e.key === 'm' || e.key === 'M') {
            if (this.synth.playing) this.synth.stop();
            else { this.synth.level = 3; this.synth.start(); }
        }
    }

    // the mouse position moves light 1 over the city
    update() {
        if (!this.mouse) return;
        const az = this.camera.azimuth;
        const right = [Math.cos(az), -Math.sin(az)]; // camera right on the ground (x, z)
        const toward = [Math.sin(az), Math.cos(az)]; // toward the camera on the ground
        const x = this.mouse[0] * 1.3;
        const y = this.mouse[1] * 1.0;
        this.state.p1.mouseX = right[0] * x + toward[0] * y;
        this.state.p1.mouseZ = right[1] * x + toward[1] * y;
    }
}