// ui.js: builds the control panels from small config lists and keeps them in step with `state`.
import { EFFECTS } from './state.js';
import { TEXTURES } from './textures.js';

// state paths like "p1.intensity"
const getPath = (obj, path) => path.split('.').reduce((o, k) => o[k], obj);
function setPath(obj, path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    keys.reduce((o, k) => o[k], obj)[last] = value;
}

const TEXTURE_OPTIONS = TEXTURES;      // [id, label] pairs

// level 1: basics
const LEVEL1 = [
    { path: 'animate', label: 'point lights circle the city', type: 'check' },
    { path: 'dir.on', label: 'directional light (moonlight)', type: 'check' },
    { path: 'p1.on', label: 'point light (magenta)', type: 'check' },
    { path: 'ambient.value', label: 'ambient light', type: 'range', min: 0, max: 1, step: 0.01 },
    { path: 'texChoice', label: 'texture', type: 'select', options: [['model', 'the model\'s own'], ...TEXTURE_OPTIONS] },
];

// level 2: everything about lights, material and texture
const LEVEL2 = [
    { title: 'Directional light' },
    { path: 'dir.on', label: 'on', type: 'check' },
    { path: 'dir.color', label: 'color', type: 'color' },
    { path: 'dir.intensity', label: 'intensity', type: 'range', min: 0, max: 3, step: 0.01 },
    { path: 'dir.azimuth', label: 'direction (angle)', type: 'range', min: 0, max: 6.28, step: 0.01 },
    { path: 'dir.elevation', label: 'height (angle)', type: 'range', min: 0, max: 1.5, step: 0.01 },
    { title: 'Point light 1' },
    { path: 'p1.on', label: 'on', type: 'check' },
    { path: 'p1.color', label: 'color', type: 'color' },
    { path: 'p1.intensity', label: 'intensity', type: 'range', min: 0, max: 5, step: 0.01 },
    { path: 'p1.radius', label: 'orbit radius', type: 'range', min: 0, max: 2, step: 0.01 },
    { path: 'p1.height', label: 'height', type: 'range', min: 0.05, max: 1.5, step: 0.01 },
    { path: 'p1.speed', label: 'orbit speed', type: 'range', min: 0, max: 3, step: 0.01 },
    { title: 'Point light 2' },
    { path: 'p2.on', label: 'on', type: 'check' },
    { path: 'p2.color', label: 'color', type: 'color' },
    { path: 'p2.intensity', label: 'intensity', type: 'range', min: 0, max: 5, step: 0.01 },
    { path: 'p2.radius', label: 'orbit radius', type: 'range', min: 0, max: 2, step: 0.01 },
    { path: 'p2.height', label: 'height', type: 'range', min: 0.05, max: 1.5, step: 0.01 },
    { title: 'Ambient + material' },
    { path: 'ambient.value', label: 'ambient', type: 'range', min: 0, max: 1, step: 0.01 },
    { path: 'ambient.color', label: 'ambient color', type: 'color' },
    { path: 'material.shininess', label: 'shininess (matte to glossy)', type: 'range', min: 1, max: 300, step: 1 },
    { path: 'material.specular', label: 'specular strength', type: 'range', min: 0, max: 3, step: 0.01 },
    { title: 'Texture' },
    { path: 'texture2', label: 'second texture', type: 'select', options: TEXTURE_OPTIONS },
    { path: 'groundTexture', label: 'ground texture', type: 'select', options: [['same', 'same as the city'], ['plain', 'ground\'s own'], ...TEXTURE_OPTIONS] },
    { path: 'blend', label: 'blend: model to second', type: 'range', min: 0, max: 1, step: 0.01 },
    { path: 'texScale', label: 'tiling (repeats per unit)', type: 'range', min: 0.5, max: 24, step: 0.1 },
    { path: 'texScroll', label: 'scroll speed', type: 'range', min: 0, max: 4, step: 0.05 },
    { path: 'night', label: 'night tint (0 = original)', type: 'range', min: 0, max: 1, step: 0.01 },
    { path: 'fog', label: 'fog (distance fade)', type: 'range', min: 0, max: 2, step: 0.01 },
];

function makeRow(cfg) {
    const row = document.createElement('label');
    row.className = 'row';
    const text = document.createElement('span');
    text.textContent = cfg.label;
    let input;
    if (cfg.type === 'select') {
        input = document.createElement('select');
        for (const [value, label] of cfg.options) {
            const o = document.createElement('option');
            o.value = value;
            o.textContent = label;
            input.appendChild(o);
        }
    } else {
        input = document.createElement('input');
        input.type = cfg.type === 'check' ? 'checkbox' : cfg.type;       // range | color | checkbox
        if (cfg.type === 'range') { input.min = cfg.min; input.max = cfg.max; input.step = cfg.step; }
    }
    input.dataset.path = cfg.path;
    input.dataset.kind = cfg.type;
    if (cfg.type === 'check') { row.append(input, text); row.classList.add('check'); }
    else row.append(text, input);
    return row;
}

function build(container, configs) {
    container.innerHTML = '';
    for (const cfg of configs) {
        if (cfg.title) {
            const h = document.createElement('h4');
            h.textContent = cfg.title;
            container.appendChild(h);
        } else container.appendChild(makeRow(cfg));
    }
}

export function setupUI(state, actions) {
    build(document.getElementById('controls-1'), LEVEL1);
    build(document.getElementById('controls-2'), LEVEL2);

    // level 3: the effect picker and its sliders (rebuilt when the effect changes)
    const effectSelect = document.getElementById('effect-select');
    for (const [id, e] of Object.entries(EFFECTS)) {
        const o = document.createElement('option');
        o.value = id;
        o.textContent = e.name;
        effectSelect.appendChild(o);
    }

    function rebuildEffectParams() {
        const e = EFFECTS[state.effect];
        const configs = [];
        if (e.a) configs.push({ path: `fx.${state.effect}.a`, label: e.a.label, type: 'range', ...e.a });
        if (e.b) configs.push({ path: `fx.${state.effect}.b`, label: e.b.label, type: 'range', ...e.b });
        if (e.colorA) configs.push({ path: `fx.${state.effect}.colorA`, label: e.colorA.label, type: 'color' });
        if (e.colorB) configs.push({ path: `fx.${state.effect}.colorB`, label: e.colorB.label, type: 'color' });
        build(document.getElementById('effect-params'), configs);
        if (!configs.length) document.getElementById('effect-params').textContent = 'This one has no settings.';
        sync();
    }

    // copy the state into every control
    function sync() {
        for (const el of document.querySelectorAll('[data-path]')) {
            const path = el.dataset.path;
            let value;
            if (path === 'texChoice') value = state.blend < 0.5 ? 'model' : state.texture2;
            else value = getPath(state, path);
            if (el.type === 'checkbox') el.checked = !!value;
            else el.value = value;
        }
        document.getElementById('model-select').value = state.model;
        document.getElementById('ground-select').value = state.ground;
        effectSelect.value = state.effect;
    }

    // one handler for every control
    document.addEventListener('input', (e) => {
        const el = e.target;
        const path = el.dataset && el.dataset.path;
        if (!path) return;
        let value;
        if (el.type === 'checkbox') value = el.checked;
        else if (el.dataset.kind === 'range') value = parseFloat(el.value);
        else value = el.value;

        if (path === 'texChoice') {
            if (value === 'model') state.blend = 0;
            else { state.texture2 = value; state.blend = 1; }
        } else setPath(state, path, value);
        if (el.tagName === 'SELECT') el.blur(); // so the space bar and number keys go to the show
    });

    document.getElementById('model-select').addEventListener('change', (e) => {
        state.model = e.target.value;
        document.getElementById('ground-row').hidden = state.model !== 'city';   // only the city has a floor
        actions.loadModel(state.model);
        e.target.blur();
    });
    document.getElementById('ground-select').addEventListener('change', (e) => {
        state.ground = e.target.value;
        actions.setGround();
        e.target.blur();
    });
    effectSelect.addEventListener('change', (e) => {
        state.effect = e.target.value;
        rebuildEffectParams();
        e.target.blur();
    });

    // level tabs
    for (const tab of document.querySelectorAll('.tab')) {
        tab.addEventListener('click', () => actions.setLevel(parseInt(tab.dataset.level, 10)));
    }

    document.getElementById('play-show').addEventListener('click', () => actions.toggleShow());
    document.getElementById('volume').addEventListener('input', (e) => actions.setVolume(parseFloat(e.target.value)));
    document.getElementById('pulse').addEventListener('input', (e) => { state.pulse = parseFloat(e.target.value); });

    rebuildEffectParams();
    return { sync, rebuildEffectParams };
}