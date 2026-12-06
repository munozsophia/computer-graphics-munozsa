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
import { makeProceduralTextures } from './textures.js';
import { setupUI } from './ui.js';
import { Synth } from './audio.js';
import { Show, Interactive } from './show.js';

const { mat3, mat4 } = glMatrix;

// models
const GROUND = mat4.create();
mat4.translate(GROUND, GROUND, [0.031, -0.34, 0.006]);
mat4.scale(GROUND, GROUND, [2.4165, 2.4165, 2.4165]);

const MODELS = {
    city: {
        distance: 3.1,
        parts: [
            { obj: 'models/city/city.obj', texture: 'models/city/city.png', flat: true },
            { obj: 'models/city/groundplane.obj', texture: 'models/city/groundplane.png', flat: true, matrix: GROUND, dim: 0.28 },
        ],
    },
    ogre: {
        distance: 3.4,
        parts: [{ obj: 'models/ogre/bs_rest.obj', texture: 'models/ogre/diffuse.png', flat: false }],
    },
    crumpled: {
        distance: 3.4,
        parts: [{ obj: 'models/crumpled/CrumpledDevelopable.obj', texture: 'models/crumpled/CrumpledDevelopable.jpg', flat: false }],
    },
};

const FIELD_OF_VIEW = (45 * Math.PI) / 180;
const TIME_WRAP_SECONDS = 1000;
const BACKGROUND = [0.02, 0.025, 0.06];

// every uniform the fragment shaders and the vertex shader use
const UNIFORM_NAMES = [
    'uModel', 'uView', 'uProjection', 'uNormalMatrix',
    'uTexture', 'uTexture2', 'uHasTexture', 'uFallbackColor', 'uBlend', 'uTexScale', 'uNight', 'uDim',
    'uDirDir', 'uDirColor', 'uDirIntensity',
    'uPointPos', 'uPointColor', 'uPointIntensity',
    'uAmbient', 'uAmbientColor', 'uShininess', 'uSpecular',
    'uCameraPos', 'uTime', 'uBeat', 'uColorA', 'uColorB', 'uParamA', 'uParamB',
];

let gl;
let programs = {}; // effect id -> { program, uniforms }
let camera;
let currentModel = null; // { parts: [...] }
let latestLoadId = 0;
let proceduralTextures = {};
let state;
let synth;
let show;
let interactive;
let ui;
let lastTimeMs = 0;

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
    interactive.onEffectChanged = () => ui.rebuildEffectParams();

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

    // the procedural textures for blending
    const canvases = makeProceduralTextures();
    for (const [name, c] of Object.entries(canvases)) proceduralTextures[name] = createTexture(gl, c);

    ui = setupUI(state, {
        loadModel: (name) => loadModel(name).catch(showError),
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
    const button = document.getElementById('play-show');
    button.textContent = 'Play Show';
    button.classList.remove('playing');
    document.getElementById('show-status').textContent = '';
    document.getElementById('show-bar-fill').style.width = '0';
    ui.rebuildEffectParams();
}

// loading a model
async function loadModel(name) {
    const config = MODELS[name];
    const loadId = ++latestLoadId;
    setStatus(`Loading ${name}...`);

    const loaded = await Promise.all(config.parts.map(async (part) => {
        const [text, image] = await Promise.all([loadText(part.obj), loadImage(part.texture)]);
        return { part, mesh: parseOBJ(text), image };
    }));
    if (loadId !== latestLoadId) return;

    const parts = loaded.map(({ part, mesh, image }) => uploadPart(expandMesh(mesh, part.flat), image, part.matrix, part.dim));
    if (currentModel) currentModel.parts.forEach(deletePart);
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

function uploadPart(data, image, matrix, dim) {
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
        texture: createTexture(gl, image), matrix: matrix || mat4.create(), dim: dim || 1,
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

    resizeCanvasToDisplaySize(gl.canvas);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    // the background flashes a little on the beat
    const flashAmount = beat * 0.12;
    gl.clearColor(BACKGROUND[0] + flashAmount * 0.9, BACKGROUND[1], BACKGROUND[2] + flashAmount, 1);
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

    setLightUniforms(uniforms, seconds, beat);

    // material + texture settings
    gl.uniform1f(uniforms.uShininess, state.material.shininess);
    gl.uniform1f(uniforms.uSpecular, state.material.specular);
    gl.uniform1f(uniforms.uBlend, state.blend);
    gl.uniform1f(uniforms.uTexScale, state.texScale);
    gl.uniform1f(uniforms.uNight, state.night);

    // level 3 effect settings
    const fx = state.fx[state.effect];
    gl.uniform1f(uniforms.uParamA, fx.a);
    gl.uniform1f(uniforms.uParamB, fx.b);
    gl.uniform3fv(uniforms.uColorA, hexToRgb(fx.colorA));
    gl.uniform3fv(uniforms.uColorB, hexToRgb(fx.colorB));

    // texture unit 1 holds the second texture, unit 0 the part's own texture
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, proceduralTextures[state.texture2]);
    gl.uniform1i(uniforms.uTexture2, 1);
    gl.uniform1i(uniforms.uTexture, 0);
    gl.uniform3fv(uniforms.uFallbackColor, [1, 0, 1]);

    for (const part of currentModel.parts) {
        const normalMatrix = mat3.normalFromMat4(mat3.create(), part.matrix);
        gl.uniformMatrix4fv(uniforms.uModel, false, part.matrix);
        gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, normalMatrix);
        gl.uniform1i(uniforms.uHasTexture, part.hasUVs ? 1 : 0);
        gl.uniform1f(uniforms.uDim, part.dim);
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
    document.getElementById('show-status').textContent = `${show.sectionName}  ·  ${show.sectionIndex + 1}/8`;
    document.getElementById('show-bar-fill').style.width = `${show.progress * 100}%`;
}