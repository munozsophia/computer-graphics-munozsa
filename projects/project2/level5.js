// level5.js
// Level 5: the whole Moon as a globe of cubes, sampled from the uncropped NASA images
// needs level2.js (loadImage, readPixels), level4.js (style palettes, glowTint, colorfulGroundColor, option helpers)

const LEVEL5_HEIGHT_FILE = "images/moon-full-height.png";
const LEVEL5_COLOR_FILE = "images/moon-full-color.png";

const LEVEL5_RINGS = [24, 48, 96, 192]; // rings of cubes from the south pole to the north pole
const LEVEL5_RADIUS = 14; // radius of the moon in world units
const LEVEL5_BASE_DEPTH = 0.8; // columns reach down to this fraction of the radius, so the globe has no holes
const LEVEL5_COLOR_BOOST = 1.4; // the moon photo is dark, brighten it a little
const LEVEL5_CAMERA_DISTANCE = 46;
const LEVEL5_CAMERA_TILT = 0.35; // radians above the equator
const LEVEL5_ORBIT_SPEED = 0.12;
const LEVEL5_STAR_COUNT = 700;
const LEVEL5_STAR_RADIUS = 280;
const LEVEL5_SUN_DISTANCE = 260;

let level5Style = "realistic";
let level5Rings = 96;
let level5Exaggeration = 20; // percent of the radius that the tallest column rises
let level5Orbit = true;
let level5SunAnimate = true;
let level5SunAzimuth = 0.6; // radians
let level5SunElevation = 10 * Math.PI / 180; // radians
let level5Angle = 0.5;
let level5LastTime = null;
let level5Active = false;

let level5Status = "loading"; // "loading" | "ready" | "error"
let level5Error = "";
let level5Height = null; // { width, height, values } one value per pixel, 0..1
let level5Color = null; // { width, height, values } three values per pixel, 0..1
let level5Samples = []; // one entry per cube: position on the sphere, size, sampled height and color
let level5Stars = [];
let level5List = null;
let level5GlobeCount = 0;
const level5Random = makeRandom(5150);

// load both full images and keep one height value and one rgb color per pixel
function loadLevel5Images() {
    if (level5Status === "ready") {
        return Promise.resolve();
    }

    level5Status = "loading";

    return Promise.all([loadImage(LEVEL5_HEIGHT_FILE), loadImage(LEVEL5_COLOR_FILE)])
        .then(([heightImage, colorImage]) => {
            const heightPixels = readPixels(heightImage);
            const colorPixels = readPixels(colorImage);

            const hw = heightPixels.width;
            const hh = heightPixels.height;
            const heights = new Float32Array(hw * hh);
            for (let i = 0; i < hw * hh; i++) {
                heights[i] = heightPixels.data[i * 4] / 255;
            }

            const cw = colorPixels.width;
            const ch = colorPixels.height;
            const colors = new Float32Array(cw * ch * 3);
            for (let i = 0; i < cw * ch; i++) {
                colors[i * 3 + 0] = colorPixels.data[i * 4 + 0] / 255;
                colors[i * 3 + 1] = colorPixels.data[i * 4 + 1] / 255;
                colors[i * 3 + 2] = colorPixels.data[i * 4 + 2] / 255;
            }

            level5Height = { width: hw, height: hh, values: heights };
            level5Color = { width: cw, height: ch, values: colors };
            level5Status = "ready";
        })
        .catch((error) => {
            level5Status = "error";
            level5Error = error.message;
        });
}

// average the pixels of an equirectangular image under a small patch of the sphere
// u runs 0..1 around the equator (wraps), v runs 0..1 from the north pole to the south pole
function sampleRegion(image, channels, uCenter, vCenter, halfU, halfV) {
    const x0 = Math.floor((uCenter - halfU) * image.width);
    const x1 = Math.max(x0 + 1, Math.ceil((uCenter + halfU) * image.width));
    const y0 = Math.max(0, Math.floor((vCenter - halfV) * image.height));
    const y1 = Math.min(image.height, Math.max(y0 + 1, Math.ceil((vCenter + halfV) * image.height)));

    const sum = [0, 0, 0];
    let count = 0;

    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const wrappedX = ((x % image.width) + image.width) % image.width; // longitude wraps around
            const p = (y * image.width + wrappedX) * channels;

            for (let c = 0; c < channels; c++) {
                sum[c] += image.values[p + c];
            }
            count++;
        }
    }
    return [sum[0] / count, sum[1] / count, sum[2] / count];
}

// place cubes on the sphere in rings of latitude
// rings near the poles get fewer cubes so the cubes stay about the same size everywhere
function sampleGlobe() {
    const n = level5Rings;
    const samples = [];
    let minH = Infinity, maxH = -Infinity;

    for (let i = 0; i < n; i++) {
        const lat = -Math.PI / 2 + (i + 0.5) * Math.PI / n;
        const perRing = Math.max(1, Math.round(2 * n * Math.cos(lat)));

        for (let j = 0; j < perRing; j++) {
            const lon = -Math.PI + (j + 0.5) * 2 * Math.PI / perRing;

            // how much of the image this cube covers, in image fractions
            const halfV = (Math.PI / n / 2) / Math.PI;
            const halfU = Math.min(0.5, (Math.PI / n / 2) / Math.max(0.05, Math.cos(lat)) / (2 * Math.PI));
            const u = (lon + Math.PI) / (2 * Math.PI);
            const v = 0.5 - lat / Math.PI;

            const height = sampleRegion(level5Height, 1, u, v, halfU, halfV)[0];
            const color = sampleRegion(level5Color, 3, u, v, halfU, halfV);

            minH = Math.min(minH, height);
            maxH = Math.max(maxH, height);
            samples.push({
                lat, lon, perRing, height, color,
                halfNorth: LEVEL5_RADIUS * Math.PI / n / 2,
                halfEast: LEVEL5_RADIUS * Math.PI * Math.cos(lat) / perRing
            });
        }
    }

    // stretch the heights to fill 0..1 so the relief is easy to see
    for (const s of samples) {
        s.t = (s.height - minH) / Math.max(0.001, maxH - minH);
    }
    level5Samples = samples;
}

// model matrix for a column standing on the sphere
// local y = straight out from the center, local x = east, local z = south
function columnMatrix(s, top) {
    const cosLat = Math.cos(s.lat), sinLat = Math.sin(s.lat);
    const cosLon = Math.cos(s.lon), sinLon = Math.sin(s.lon);

    const normal = [cosLat * cosLon, sinLat, -cosLat * sinLon];
    const east = [-sinLon, 0, -cosLon];
    const south = [sinLat * cosLon, -cosLat, -sinLat * sinLon]; // east x normal

    const bottom = LEVEL5_RADIUS * LEVEL5_BASE_DEPTH;
    const halfLength = (top - bottom) / 2;
    const center = (top + bottom) / 2;
    const ex = s.halfEast * 1.03; // a little bigger so neighbors touch
    const ez = s.halfNorth * 1.03;

    // column-major: three scaled axes, then the translation
    return new Float32Array([
        east[0] * ex, east[1] * ex, east[2] * ex, 0,
        normal[0] * halfLength, normal[1] * halfLength, normal[2] * halfLength, 0,
        south[0] * ez, south[1] * ez, south[2] * ez, 0,
        normal[0] * center, normal[1] * center, normal[2] * center, 1
    ]);
}

function buildLevel5Stars() {
    const style = LEVEL4_STYLES[level5Style];
    level5Stars = [];

    for (let i = 0; i < LEVEL5_STAR_COUNT; i++) {
        const y = level5Random() * 2 - 1;
        const angle = level5Random() * Math.PI * 2;
        const ring = Math.sqrt(1 - y * y);
        const size = style.starSize[0] + (style.starSize[1] - style.starSize[0]) * level5Random() * level5Random();
        const color = style.stars[Math.floor(level5Random() * style.stars.length)];
        const bright = 0.55 + 0.45 * level5Random();

        const model = mat4.multiply(
            mat4.translation(ring * Math.cos(angle) * LEVEL5_STAR_RADIUS, y * LEVEL5_STAR_RADIUS, ring * Math.sin(angle) * LEVEL5_STAR_RADIUS),
            mat4.multiply(
                mat4.rotationY(level5Random() * 6.28),
                mat4.multiply(mat4.rotationX(level5Random() * 6.28), mat4.scaling(size, size, size))
            )
        );
        level5Stars.push({ model, tint: glowTint([color[0] * bright, color[1] * bright, color[2] * bright]) });
    }
}

function level5SunDirection() {
    const c = Math.cos(level5SunElevation);
    return [c * Math.cos(level5SunAzimuth), Math.sin(level5SunElevation), c * Math.sin(level5SunAzimuth)];
}

// write the globe cubes (and the stars) into the instance list
function writeLevel5Globe() {
    const style = LEVEL4_STYLES[level5Style];

    level5GlobeCount = level5Samples.length;
    level5List = createInstanceList(level5GlobeCount + level5Stars.length + 3);

    const rise = LEVEL5_RADIUS * level5Exaggeration / 100;

    for (let i = 0; i < level5Samples.length; i++) {
        const s = level5Samples[i];
        const top = LEVEL5_RADIUS + s.t * rise;

        let tint;
        if (level5Style === "colorful") {
            tint = colorfulGroundColor(s.t);
        } else {
            tint = [
                Math.min(1, s.color[0] * LEVEL5_COLOR_BOOST),
                Math.min(1, s.color[1] * LEVEL5_COLOR_BOOST),
                Math.min(1, s.color[2] * LEVEL5_COLOR_BOOST)
            ];
        }
        setInstance(level5List, i, columnMatrix(s, top), tint[0], tint[1], tint[2]);
    }

    for (let i = 0; i < level5Stars.length; i++) {
        const star = level5Stars[i];
        setInstance(level5List, level5GlobeCount + i, star.model, star.tint[0], star.tint[1], star.tint[2]);
    }
}

function applyLevel5Style() {
    const style = LEVEL4_STYLES[level5Style];

    setClearColor(style.clear);
    renderSettings.colorSteps = style.colorSteps;
    renderSettings.ambient = style.ambient;
    renderSettings.fogAmount = 0; // no haze in space
    skyTintHook = null;
}

function updateLevel5Readout() {
    const readout = document.getElementById("level5-count");
    if (!readout) {
        return;
    }

    if (level5Status === "ready") {
        readout.textContent = level5List ? (level5List.length / INSTANCE_FLOATS).toLocaleString() + " cubes" : "";
    } else if (level5Status === "loading") {
        readout.textContent = "loading images...";
    } else {
        readout.textContent = level5Error + " Put the full images in images/ and serve the folder.";
    }
}

// sample the images again for the current ring count, then rewrite the list
function rebuildLevel5() {
    applyLevel5Style();
    buildLevel5Stars();

    if (level5Status !== "ready") {
        level5Samples = [];
        level5GlobeCount = 0;
        level5List = createInstanceList(level5Stars.length + 3);
        for (let i = 0; i < level5Stars.length; i++) {
            setInstance(level5List, i, level5Stars[i].model, level5Stars[i].tint[0], level5Stars[i].tint[1], level5Stars[i].tint[2]);
        }
    } else {
        sampleGlobe();
        writeLevel5Globe();
    }
    updateLevel5Readout();
}

function setupLevel5() {
    level5Active = true;

    camera.target = [0, 0, 0];
    camera.up = [0, 1, 0];

    setCubeColorSet("terrain");
    renderSettings.useLighting = true;
    level5LastTime = null;

    rebuildLevel5();
    loadLevel5Images().then(() => {
        if (level5Active) {
            rebuildLevel5();
        }
    });
}

function updateLevel5(timeSeconds) {
    const dt = level5LastTime === null ? 0 : Math.min(timeSeconds - level5LastTime, 0.1);
    level5LastTime = timeSeconds;

    // camera circles the moon
    if (level5Orbit) {
        level5Angle += dt * LEVEL5_ORBIT_SPEED;
    }
    camera.eye = [
        LEVEL5_CAMERA_DISTANCE * Math.cos(LEVEL5_CAMERA_TILT) * Math.cos(level5Angle),
        LEVEL5_CAMERA_DISTANCE * Math.sin(LEVEL5_CAMERA_TILT),
        LEVEL5_CAMERA_DISTANCE * Math.cos(LEVEL5_CAMERA_TILT) * Math.sin(level5Angle)
    ];

    // the sun is the light, moving it changes the phase of the moon
    if (level5SunAnimate) {
        level5SunAzimuth += dt * 0.15;
        const slider = document.getElementById("level5-azimuth");
        if (slider) {
            slider.value = Math.round((((level5SunAzimuth * 180 / Math.PI) % 360) + 360) % 360);
        }
    }
    const sun = level5SunDirection();
    renderSettings.lightDir = sun;

    // the sun is three glowing cubes at different angles, written after the stars
    const style = LEVEL4_STYLES[level5Style];
    const spin = timeSeconds * 0.3;
    const sunBase = mat4.translation(sun[0] * LEVEL5_SUN_DISTANCE, sun[1] * LEVEL5_SUN_DISTANCE, sun[2] * LEVEL5_SUN_DISTANCE);
    const sunCubes = [
        [mat4.rotationY(spin), style.sunCore],
        [mat4.multiply(mat4.rotationX(Math.PI / 4), mat4.rotationY(spin * 0.8)), style.sunRays],
        [mat4.multiply(mat4.rotationZ(Math.PI / 4), mat4.rotationY(-spin * 0.6)), style.sunRays]
    ];
    let index = level5GlobeCount + level5Stars.length;
    for (const [rotation, color] of sunCubes) {
        const model = mat4.multiply(sunBase, mat4.multiply(rotation, mat4.scaling(9, 9, 9)));
        const tint = glowTint(color);

        setInstance(level5List, index++, model, tint[0], tint[1], tint[2]);
    }

    uploadInstances(level5List);
}

function leaveLevel5() {
    level5Active = false;
    leaveLevel4(); // puts the clear color, color, haze and light back to their defaults
}

function buildLevel5Options(container) {
    addSelect(container, "Style:", [["realistic", "Realistic"], ["colorful", "Colorful"]], level5Style, (value) => {
        level5Style = value;
        rebuildLevel5();
    });
    addSelect(container, "Rings:", LEVEL5_RINGS.map((n) => [n, n + " rings"]), level5Rings, (value) => {
        level5Rings = Number(value);
        rebuildLevel5();
    });
    addSlider(container, "Height exaggeration", "level5-height", 0, 60, level5Exaggeration, (value) => {
        level5Exaggeration = value;
        if (level5Status === "ready") {
            writeLevel5Globe();
        }
    });
    addCheckbox(container, "Orbit camera", level5Orbit, (value) => { level5Orbit = value; });
    addCheckbox(container, "Sun day cycle", level5SunAnimate, (value) => { level5SunAnimate = value; });
    addSlider(container, "Sun direction", "level5-azimuth", 0, 360,
        Math.round((((level5SunAzimuth * 180 / Math.PI) % 360) + 360) % 360), (degrees) => {
            level5SunAzimuth = degrees * Math.PI / 180;
        });
    addSlider(container, "Sun height", "level5-elevation", -80, 80, Math.round(level5SunElevation * 180 / Math.PI), (degrees) => {
        level5SunElevation = degrees * Math.PI / 180;
    });

    const count = document.createElement("span");
    count.id = "level5-count";
    container.appendChild(count);

    const note = document.createElement("span");
    note.className = "note";
    note.textContent = "Source: NASA SVS CGI Moon Kit.";
    container.appendChild(note);

    updateLevel5Readout();
}