// state.js: all the settings the interface can change, in one place.
// main.js reads this every frame and sends it to the shaders as uniforms.

// every level 3 effect: its fragment shader file, its two sliders and its two colors
export const EFFECTS = {
    blinn: { name: 'Blinn-Phong (no effect)', file: 'blinn.frag' },
    toon: {
        name: 'Toon with neon outline', file: 'toon.frag',
        a: { label: 'shading steps', min: 2, max: 8, step: 1, value: 4 },
        b: { label: 'outline width', min: 0, max: 0.6, step: 0.01, value: 0.28 },
        colorA: { label: 'outline color', value: '#ff2bd6' },
    },
    wire: {
        name: 'Wire glow (barycentric edges)', file: 'wire.frag',
        a: { label: 'line thickness (px)', min: 0.3, max: 4, step: 0.1, value: 1.3 },
        b: { label: 'surface brightness', min: 0, max: 1, step: 0.01, value: 0.4 },
        colorA: { label: 'edge color', value: '#19e6ff' },
    },
    neonrim: {
        name: 'Neon rim (fresnel) + bands', file: 'neonrim.frag',
        a: { label: 'rim sharpness', min: 0.5, max: 6, step: 0.1, value: 2.5 },
        b: { label: 'band density', min: 0, max: 40, step: 1, value: 14 },
    },
    split: {
        name: 'Split lights (vertex flag)', file: 'split.frag',
        a: { label: 'split height', min: 0, max: 1, step: 0.01, value: 0.35 },
        b: { label: 'light speed', min: 0, max: 4, step: 0.1, value: 1 },
        colorA: { label: 'lower light color', value: '#ff2bd6' },
        colorB: { label: 'upper light color', value: '#19e6ff' },
    },
    windows: {
        name: 'Dark pixels glow (windows)', file: 'windows.frag',
        a: { label: 'darkness threshold', min: 0, max: 1, step: 0.01, value: 0.2 },
        b: { label: 'flicker rate', min: 0.5, max: 8, step: 0.1, value: 2 },
        colorA: { label: 'window color 1', value: '#ffb000' },
        colorB: { label: 'window color 2', value: '#ff2bd6' },
    },
    projection: {
        name: 'Projection mapping (world space)', file: 'projection.frag',
        a: { label: 'pattern scale', min: 0.5, max: 6, step: 0.1, value: 2.2 },
        b: { label: 'scroll speed', min: 0, max: 4, step: 0.1, value: 1 },
        colorA: { label: 'projector color 1', value: '#19e6ff' },
        colorB: { label: 'projector color 2', value: '#ff2bd6' },
    },
    glass: {
        name: 'Stained glass (nearest vertex)', file: 'glass.frag',
        a: { label: 'color variation', min: 0.5, max: 8, step: 0.1, value: 2.5 },
        b: { label: 'glass strength', min: 0, max: 1, step: 0.01, value: 0.9 },
    },
};

// keys 1 to 8 pick these in interactive mode
export const EFFECT_ORDER = ['blinn', 'toon', 'wire', 'neonrim', 'split', 'windows', 'glass', 'projection'];

function defaultEffectValues() {
    const fx = {};
    for (const [id, e] of Object.entries(EFFECTS)) {
        fx[id] = {
            a: e.a ? e.a.value : 0,
            b: e.b ? e.b.value : 0,
            colorA: e.colorA ? e.colorA.value : '#ff2bd6',
            colorB: e.colorB ? e.colorB.value : '#19e6ff',
        };
    }
    return fx;
}

export function makeState() {
    return {
        level: 1,
        mode: 'manual', // manual | interactive | show
        model: 'city',
        ground: 'original',        // the floor under the city: original or a tiling
        effect: 'blinn',
        fx: defaultEffectValues(),

        dir: { on: true, color: '#8fa8ff', intensity: 0.55, azimuth: 0.8, elevation: 0.7 },
        p1: { on: true, color: '#ff2bd6', intensity: 2.4, radius: 0.8, height: 0.4, speed: 0.6, phase: 0 },
        p2: { on: true, color: '#19e6ff', intensity: 2.4, radius: 0.8, height: 0.4, speed: 0.6, phase: Math.PI },
        ambient: { value: 0.35, color: '#6070b0' },
        material: { shininess: 40, specular: 0.8 },

        texture2: 'walkway',
        groundTexture: 'road',      // the floor's own texture: 'same' as the city, 'plain', or a texture id
        blend: 0,
        texScale: 8,
        texScroll: 0.5,
        texGlow: false,
        night: 0.55,
        fog: 0.8,                  // distance fog into the dark background
        wave: true,                // a ring of light runs out from the center on every kick

        animate: true, // do the point lights circle the city
        pulse: 0.8, // how much the lights jump on the kick drum
        volume: 0.6,
        flash: 0, // set to 1 by the space bar, falls back to 0
    };
}