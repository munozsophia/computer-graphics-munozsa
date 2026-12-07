// main.js: loads the shaders and models, runs the levels and draws every frame.
//
//   state.js     the settings the interface changes
//   ui.js        builds the panels
//   textures.js  procedural textures for blending
//   audio.js     the synthesized beat
//   show.js      level 4: the timed show and the interactive mode

import { parseOBJ } from "./obj-loader.js";
import {
    loadText, loadImage, showError, getWebGL2Context, resizeCanvasToDisplaySize,
    createProgram, createAttributeBuffer, createTexture, OrbitCamera,
} from './helpers.js';
import { EFFECTS, makeState } from './state.js';
import { PHOTO_TEXTURES, brighten } from './textures.js';
import { setupUI } from './ui.js';
import { Synth } from './audio.js';
import { Show, Interactive, SECTION_COUNT } from './show.js';

const { mat3, mat4 } = glMatrix;

// models
const GROUND = mat4.create();
mat4.translate(GROUND, GROUND, [0.031, -0.34, 0.006]);
mat4.scale(GROUND, GROUND, [2.4165, 2.4165, 2.4165]);

// the tilings are flat meshes in the xy plane, so turn them to lie on the ground (xz plane)
const TILING_GROUND = mat4.clone(GROUND);
mat4.rotateX(TILING_GROUND, TILING_GROUND, -Math.PI / 2);

// the floor under the city: the original plane, or one of the tilings (they have no texture)
const TILING_NAMES = ['hexagon', 'square', 'triangle', 'semi1', 'semi2', 'semi3', 'semi4', 'semi5', 'semi6', 'semi7', 'semi8'];
function groundPart(ground) {
    if (ground === 'original') {
        return { obj: 'models/city/groundplane.obj', texture: 'models/city/groundplane.png', flat: true, matrix: GROUND, dim: 0.28 };
    }
    return { obj: `models/tilings/${ground}.obj`, texture: null, flat: true, matrix: TILING_GROUND, dim: 0.5, fallback: [0.75, 0.8, 1.0] };
}

const MODELS = {
    city: {
        distance: 3.1,
        parts: [{ obj: 'models/city/city.obj', texture: 'models/city/city.png', flat: true }],   // the ground is added in loadModel
    },
    ogre: {
        distance: 3.4,
        parts: [{ obj: 'models/ogre/bs_rest.obj', texture: 'models/ogre/diffuse.png', flat: false }],
    },
};

const FIELD_OF_VIEW = (45 * Math.PI) / 180;
const TIME_WRAP_SECONDS = 1000;
const BACKGROUND = [0.02, 0.025, 0.06];

// every uniform the fragment shaders and the vertex shader use
const UNIFORM_NAMES = [
    'uModel', 'uView', 'uProjection', 'uNormalMatrix',
    'uTexture', 'uTexture2', 'uHasTexture', 'uFallbackColor', 'uBlend', 'uTexScale', 'uTexScroll', 'uTexGlow', 'uNight', 'uDim',
    'uDirDir', 'uDirColor', 'uDirIntensity',
    'uPointPos', 'uPointColor', 'uPointIntensity',
    'uAmbient', 'uAmbientColor', 'uShininess', 'uSpecular',
    'uCameraPos', 'uTime', 'uBeat', 'uWaveAge', 'uWave', 'uFog', 'uFogColor', 'uColorA', 'uColorB', 'uParamA', 'uParamB',
];

let gl;
let programs = {}; // effect id -> { program, uniforms }
let camera;
let currentModel = null; // { parts: [...] }
let latestLoadId = 0;
let photoTextures = {};
let state;
let synth;
let show;
let interactive;
let ui;
let lastTimeMs = 0;
let waveStart = -100;      // time of the last kick (or space bar)
let previousBeat = 0;
let captionTimer = null;
let lastCaption = '';

main().catch(showError);

async function main() {
    const canvas = document.getElementById('canvas');
    gl = getWebGL2Context(canvas);
    gl.enable(gl.DEPTH_TEST);

    state = makeState();
    synth = new Synth();
    camera = new OrbitCamera(canvas);
    show = new Show(state, synth, camera);
    interactive = new Interactive(state, synth, camera, canvas);
    interactive.onEffectChanged = () => {
        ui.rebuildEffectParams();
        showCaption(EFFECTS[state.effect].name, 2200);
    };
    setupPresentationKeys();

    // load the shared pieces and every fragment shader at the same time, then build the programs
    const effectIds = Object.keys(EFFECTS);
    const [vertexSource, common, ...fragments] = await Promise.all([
        loadText('shaders/basic.vert'),
        loadText('shaders/common.glsl'),
        ...effectIds.map((id) => loadText('shaders/' + EFFECTS[id].file)),
    ]);
    effectIds.forEach((id, i) => {
        const program = createProgram(gl, vertexSource, common + '\n' + fragments[i]);
        const uniforms = {};
        for (const name of UNIFORM_NAMES) uniforms[name] = gl.getUniformLocation(program, name);
        programs[id] = { program, uniforms };
    });

    // the photo textures for blending: until an image has loaded, its slot holds a dark gray pixel
    const placeholder = createTexture(gl, blankImage());
    for (const [name, , file, boost] of PHOTO_TEXTURES) {
        photoTextures[name] = placeholder;
        loadImage(file).then((img) => { photoTextures[name] = createTexture(gl, brighten(img, boost)); }).catch(showError);
    }

    ui = setupUI(state, {
        loadModel: (name) => loadModel(name).catch(showError),
        setGround: () => loadModel(state.model).catch(showError),
        setLevel,
        toggleShow,
        setVolume: (v) => { state.volume = v; synth.setVolume(v); },
    });

    await loadModel(state.model);
    setLevel(1);
    requestAnimationFrame(render);
}

// levels
function setLevel(level) {
    state.level = level;
    for (const tab of document.querySelectorAll('.tab')) {
        tab.classList.toggle('active', parseInt(tab.dataset.level, 10) === level);
    }
    for (const panel of document.querySelectorAll('.level')) {
        panel.hidden = parseInt(panel.dataset.level, 10) !== level;
    }

    if (show.running) stopShow();
    state.mode = level === 4 ? 'interactive' : 'manual';

    if (level === 1) {
        // level 1 is moonlight + one orbiting point light + ambient
        state.effect = 'blinn';
        state.p2.on = false;
    } else if (level === 2) {
        state.effect = 'blinn';
        state.p2.on = true;
    } else if (level === 3 && state.effect === 'blinn') {
        state.effect = 'wire';
        state.p2.on = true;
    } else if (level === 4) {
        state.p2.on = true;
    }
    ui.rebuildEffectParams();
}

function toggleShow() {
    if (show.running) stopShow();
    else {
        show.start();
        const button = document.getElementById('play-show');
        button.textContent = 'Stop the Show';
        button.classList.add('playing');
    }
}

function stopShow() {
    show.stop();
    lastCaption = '';
    const button = document.getElementById('play-show');
    button.textContent = 'Play Show';
    showCaption('', 0);
    button.classList.remove('playing');
    document.getElementById('show-status').textContent = '';
    document.getElementById('show-bar-fill').style.width = '0';
    ui.rebuildEffectParams();
}

// loading a model
async function loadModel(name) {
    const config = { ...MODELS[name] };
    if (name === 'city') config.parts = [...config.parts, groundPart(state.ground)];
    const loadId = ++latestLoadId;
    setStatus(`Loading ${name}...`);

    const loaded = await Promise.all(config.parts.map(async (part) => {
        const [text, image] = await Promise.all([loadText(part.obj), part.texture ? loadImage(part.texture) : blankImage()]);
        return { part, mesh: parseOBJ(text), image };
    }));
    if (loadId !== latestLoadId) return;

    const parts = loaded.map(({ part, mesh, image }) => uploadPart(expandMesh(mesh, part.flat), image, part.matrix, part.dim, part.fallback));
    if (currentModel) currentModel.parts.forEach(deletePart);
    if (name === 'city') parts[parts.length - 1].isGround = true;   // the last part is the floor
    currentModel = { parts };
    camera.reset();
    camera.distance = config.distance;

    const triangles = parts.reduce((sum, p) => sum + p.vertexCount / 3, 0);
    setStatus(`${name}: ${triangles.toLocaleString()} triangles`);
}

// turn the indexed mesh into plain triangles (3 own vertices each), and add:
// aBary: which corner of its triangle each vertex is (for the wire glow and nearest-vertex effects)
// aFlag: height of the vertex in the model, 0 to 1 (for the split lights)
// aCornerHash: one random number per corner, the same on all 3 vertices (for the stained glass)
// flat = true makes one normal per triangle, so the boxy buildings keep sharp edges
function expandMesh(mesh, flat) {
    const count = mesh.indices.length;
    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const bary = new Float32Array(count * 3);
    const flags = new Float32Array(count);
    const hashes = new Float32Array(count * 3);

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 1; i < mesh.positions.length; i += 3) {
        minY = Math.min(minY, mesh.positions[i]);
        maxY = Math.max(maxY, mesh.positions[i]);
    }
    const heightRange = maxY - minY || 1;

    const P = mesh.positions;
    const hashOf = (i) => {
        const s = Math.sin(P[3 * i] * 127.1 + P[3 * i + 1] * 311.7 + P[3 * i + 2] * 74.7) * 43758.5453;
        return s - Math.floor(s);
    };

    for (let t = 0; t < count; t += 3) {
        const ids = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
        const hash = ids.map(hashOf);

        let faceNormal = null;
        if (flat) {
            const [a, b, c] = ids.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
            const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
            const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
            const len = Math.hypot(...n) || 1;
            faceNormal = [n[0] / len, n[1] / len, n[2] / len];
        }

        for (let k = 0; k < 3; k++) {
            const i = ids[k];
            const o = t + k;
            positions.set(P.subarray(3 * i, 3 * i + 3), 3 * o);
            normals.set(flat ? faceNormal : mesh.normals.subarray(3 * i, 3 * i + 3), 3 * o);
            uvs.set(mesh.uvs.subarray(2 * i, 2 * i + 2), 2 * o);
            bary[3 * o + k] = 1;
            flags[o] = (P[3 * i + 1] - minY) / heightRange;
            hashes.set(hash, 3 * o);
        }
    }
    return { positions, normals, uvs, bary, flags, hashes, hasUVs: mesh.hasUVs, vertexCount: count };
}

// a 1x1 white image for parts that have no texture
function blankImage() {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    c.getContext('2d').fillStyle = '#fff';
    c.getContext('2d').fillRect(0, 0, 1, 1);
    return c;
}

function uploadPart(data, image, matrix, dim, fallback) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffers = [
        createAttributeBuffer(gl, 0, data.positions, 3),
        createAttributeBuffer(gl, 1, data.normals, 3),
        createAttributeBuffer(gl, 2, data.uvs, 2),
        createAttributeBuffer(gl, 3, data.bary, 3),
        createAttributeBuffer(gl, 4, data.flags, 1),
        createAttributeBuffer(gl, 5, data.hashes, 3),
    ];
    gl.bindVertexArray(null);
    return {
        vao, buffers, vertexCount: data.vertexCount, hasUVs: data.hasUVs,
        texture: createTexture(gl, image), matrix: matrix || mat4.create(), dim: dim || 1, fallback: fallback || [1, 0, 1],
    };
}

function deletePart(part) {
    gl.deleteVertexArray(part.vao);
    part.buffers.forEach((b) => gl.deleteBuffer(b));
    gl.deleteTexture(part.texture);
}

function setStatus(text) {
    document.getElementById('status').textContent = text;
}

// helper
function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

// drawing
function render(timeMs) {
    const seconds = (timeMs / 1000) % TIME_WRAP_SECONDS;
    const dt = Math.min(0.1, (timeMs - lastTimeMs) / 1000);
    lastTimeMs = timeMs;

    // level 4: advance show, or follow the mouse in interactive mode
    if (state.mode === 'show') {
        if (show.update()) stopShow(); // true when time is over
        else updateShowStatus();
    } else if (state.mode === 'interactive') {
        interactive.update();
    }

    state.flash = Math.max(0, state.flash - dt * 3);
    const beat = Math.min(1, Math.max(synth.getBeat(), state.flash));
    if (beat > 0.6 && previousBeat <= 0.6) waveStart = seconds;   // a new kick: start a new ring
    previousBeat = beat;
    let waveAge = seconds - waveStart;
    if (waveAge < 0 || waveAge > 99) waveAge = 99;

    resizeCanvasToDisplaySize(gl.canvas);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    // the background flashes a little on the beat
    const flashAmount = beat * 0.12;
    const clear = [BACKGROUND[0] + flashAmount * 0.9, BACKGROUND[1], BACKGROUND[2] + flashAmount];
    gl.clearColor(clear[0], clear[1], clear[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const { program, uniforms } = programs[state.effect];
    gl.useProgram(program);

    // camera
    const view = camera.getViewMatrix();
    const aspect = gl.canvas.width / gl.canvas.height;
    const projection = mat4.perspective(mat4.create(), FIELD_OF_VIEW, aspect, 0.05, 100);
    gl.uniformMatrix4fv(uniforms.uView, false, view);
    gl.uniformMatrix4fv(uniforms.uProjection, false, projection);
    gl.uniform3fv(uniforms.uCameraPos, camera.getPosition());
    gl.uniform1f(uniforms.uTime, seconds);
    gl.uniform1f(uniforms.uBeat, beat);
    gl.uniform1f(uniforms.uWaveAge, waveAge);
    gl.uniform1f(uniforms.uWave, state.wave ? 1 : 0);
    gl.uniform1f(uniforms.uFog, state.fog);
    gl.uniform3fv(uniforms.uFogColor, clear);

    setLightUniforms(uniforms, seconds, beat);

    // material + texture settings
    gl.uniform1f(uniforms.uShininess, state.material.shininess);
    gl.uniform1f(uniforms.uSpecular, state.material.specular);
    gl.uniform1f(uniforms.uBlend, state.blend);
    gl.uniform1f(uniforms.uTexScale, state.texScale);
    gl.uniform1f(uniforms.uTexScroll, state.texScroll);
    gl.uniform1i(uniforms.uTexGlow, state.texGlow ? 1 : 0);
    gl.uniform1f(uniforms.uNight, state.night);

    // level 3 effect settings
    const fx = state.fx[state.effect];
    gl.uniform1f(uniforms.uParamA, fx.a);
    gl.uniform1f(uniforms.uParamB, fx.b);
    gl.uniform3fv(uniforms.uColorA, hexToRgb(fx.colorA));
    gl.uniform3fv(uniforms.uColorB, hexToRgb(fx.colorB));

    // texture unit 1 holds the second texture, unit 0 the part's own texture
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, photoTextures[state.texture2]);
    gl.uniform1i(uniforms.uTexture2, 1);
    gl.uniform1i(uniforms.uTexture, 0);

    for (const part of currentModel.parts) {
        const normalMatrix = mat3.normalFromMat4(mat3.create(), part.matrix);
        gl.uniformMatrix4fv(uniforms.uModel, false, part.matrix);
        gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, normalMatrix);
        gl.uniform1i(uniforms.uHasTexture, part.hasUVs ? 1 : 0);
        gl.uniform1f(uniforms.uDim, part.dim);
        // the floor can have its own texture, different from the city's
        const ownGround = part.isGround && state.groundTexture !== 'same';
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, photoTextures[ownGround ? state.groundTexture : state.texture2]);
        gl.uniform1f(uniforms.uBlend, ownGround ? (state.groundTexture === 'plain' ? 0 : 1) : state.blend);
        gl.uniform3fv(uniforms.uFallbackColor, part.fallback);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, part.texture);
        gl.bindVertexArray(part.vao);
        gl.drawArrays(gl.TRIANGLES, 0, part.vertexCount);
    }
    gl.bindVertexArray(null);

    requestAnimationFrame(render);
}

// work out the light positions and colors for this frame and send them to the shader
function setLightUniforms(uniforms, seconds, beat) {
    const s = state;
    const jump = 1 + beat * s.pulse; // lights get brighter on the kick drum

    // directional light: a direction from two angles
    const dir = s.dir;
    const dirVector = [
        Math.cos(dir.elevation) * Math.sin(dir.azimuth),
        Math.sin(dir.elevation),
        Math.cos(dir.elevation) * Math.cos(dir.azimuth),
    ];
    gl.uniform3fv(uniforms.uDirDir, dirVector);
    gl.uniform3fv(uniforms.uDirColor, hexToRgb(dir.color));
    gl.uniform1f(uniforms.uDirIntensity, dir.on ? dir.intensity : 0);

    // point lights circle the city; in interactive mode light 1 follows the mouse
    const positions = [];
    const colors = [];
    const intensities = [];
    [s.p1, s.p2].forEach((p, i) => {
        const angle = (s.animate ? seconds * p.speed : 0) + p.phase;
        let x = p.radius * Math.cos(angle);
        let z = p.radius * Math.sin(angle);
        if (i === 0 && s.mode === 'interactive' && interactive.mouse) {
            x = p.mouseX;
            z = p.mouseZ;
        }
        positions.push(x, p.height, z);
        colors.push(...hexToRgb(p.color));
        intensities.push(p.on ? p.intensity * jump : 0);
    });
    gl.uniform3fv(uniforms.uPointPos, positions);
    gl.uniform3fv(uniforms.uPointColor, colors);
    gl.uniform1fv(uniforms.uPointIntensity, intensities);

    gl.uniform1f(uniforms.uAmbient, s.ambient.value);
    gl.uniform3fv(uniforms.uAmbientColor, hexToRgb(s.ambient.color));
}

function updateShowStatus() {
    document.getElementById('show-status').textContent = `${show.sectionName}  ·  ${show.sectionIndex + 1}/${SECTION_COUNT}`;
    if (show.sectionName !== lastCaption) {          // a new section starts: show its name big
        lastCaption = show.sectionName;
        showCaption(show.sectionName, 3500);
    }
    document.getElementById('show-bar-fill').style.width = `${show.progress * 100}%`;
}
// captions
function showCaption(text, milliseconds) {
    const caption = document.getElementById('caption');
    clearTimeout(captionTimer);
    if (!text) { caption.classList.remove('visible'); return; }
    caption.textContent = text;
    caption.classList.add('visible');
    captionTimer = setTimeout(() => caption.classList.remove('visible'), milliseconds);
}

// presentation keys: H hides the panels, F goes fullscreen, P plays or stops the show
function setupPresentationKeys() {
    window.addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
        if (e.repeat || e.metaKey || e.ctrlKey) return;
        const key = e.key.toLowerCase();
        if (key === 'h') {
            document.body.classList.toggle('clean');
        } else if (key === 'f') {
            if (document.fullscreenElement) document.exitFullscreen();
            else document.documentElement.requestFullscreen();
        } else if (key === 'p') {
            if (!show.running && state.level !== 4) setLevel(4);
            toggleShow();
        }
    });
}
