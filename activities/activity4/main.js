// main.js: loads the two shaders, sets up the camera and controls, and draws every frame.
// The ray tracing itself happens in shaders/ray.frag (one ray per pixel).

const canvas = document.getElementById('canvas');
const gl = canvas.getContext('webgl2');

let uniforms = {}; // uniform locations, by name

// orbit camera (angles in radians)
const camera = { yaw: 0.5, pitch: 0.35, radius: 9, target: [0, 1, 0] };
let dragging = false;
let lastX = 0;
let lastY = 0;

main().catch(showError);

async function main() {
    if (!gl) throw new Error('WebGL2 is not available in this browser.');

    // load both shader files at the same time, then compile and link
    const [vertexSource, fragmentSource] = await Promise.all([
        loadText('shaders/ray.vert'),
        loadText('shaders/ray.frag'),
    ]);
    const program = createProgram(vertexSource, fragmentSource);
    gl.useProgram(program);

    for (const name of ['uResolution', 'uCameraPos', 'uCameraTarget', 'uTime', 'uLightPos',
                        'uShininess', 'uShadows', 'uReflections', 'uMoving', 'uMaxDepth']) {
        uniforms[name] = gl.getUniformLocation(program, name);
    }
    gl.bindVertexArray(gl.createVertexArray()); // empty vao: the vertex shader makes the triangle

    setupControls();
    requestAnimationFrame(render);
}

// loading and compiling

async function loadText(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error('Could not load ' + url + '. Run a local server (see README).');
    }
    return response.text();
}

function compile(type, source, label) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(label + ' failed:\n' + gl.getShaderInfoLog(shader));
    }
    return shader;
}

function createProgram(vertexSource, fragmentSource) {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource, 'ray.vert'));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource, 'ray.frag'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error('link failed:\n' + gl.getProgramInfoLog(program));
    }
    return program;
}

function showError(error) {
    const box = document.getElementById('error');
    box.hidden = false;
    box.textContent = error.message || String(error);
    console.error(error);
}

// controls

function setupControls() {
    canvas.addEventListener('pointerdown', (e) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { dragging = false; });
    window.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        camera.yaw -= (e.clientX - lastX) * 0.01;
        camera.pitch = Math.min(1.4, Math.max(0.02, camera.pitch + (e.clientY - lastY) * 0.01));
        lastX = e.clientX;
        lastY = e.clientY;
    });
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        camera.radius = Math.min(25, Math.max(3, camera.radius * (1 + e.deltaY * 0.001)));
    }, { passive: false });
}

const ui = (id) => document.getElementById(id);

// drawing

function render(timeMs) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);

    const t = timeMs / 1000;

    // camera position on a sphere around the target
    const cp = camera.pitch;
    const cy = camera.yaw;
    const pos = [
        camera.target[0] + camera.radius * Math.cos(cp) * Math.sin(cy),
        camera.target[1] + camera.radius * Math.sin(cp),
        camera.target[2] + camera.radius * Math.cos(cp) * Math.cos(cy),
    ];

    // the light circles the scene when animation is on
    const moving = ui('animate').checked;
    const a = moving ? t * 0.8 : 0;
    const lightPos = [4 * Math.cos(a), parseFloat(ui('lightHeight').value), 4 * Math.sin(a)];

    gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
    gl.uniform3fv(uniforms.uCameraPos, pos);
    gl.uniform3fv(uniforms.uCameraTarget, camera.target);
    gl.uniform1f(uniforms.uTime, t % 1000);
    gl.uniform3fv(uniforms.uLightPos, lightPos);
    gl.uniform1f(uniforms.uShininess, parseFloat(ui('shininess').value));
    gl.uniform1i(uniforms.uShadows, ui('shadows').checked ? 1 : 0);
    gl.uniform1i(uniforms.uReflections, ui('reflections').checked ? 1 : 0);
    gl.uniform1f(uniforms.uMoving, moving ? 1 : 0);
    gl.uniform1i(uniforms.uMaxDepth, parseInt(ui('bounces').value));

    // one full-screen triangle: the fragment shader traces a ray for every pixel
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(render);
}
