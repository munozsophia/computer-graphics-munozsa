// textures.js: small procedural textures drawn on a canvas.
// level 2 can blend one of these with the model's own texture.

const SIZE = 512;

function makeCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    return canvas;
}

function neonGrid() {
    const canvas = makeCanvas();
    const g = canvas.getContext('2d');
    g.fillStyle = '#0a0620';
    g.fillRect(0, 0, SIZE, SIZE);
    g.strokeStyle = '#ff2bd6';
    g.lineWidth = 6;
    g.shadowColor = '#ff2bd6';
    g.shadowBlur = 14;
    for (let i = 0; i <= 8; i++) {
        const p = (i * SIZE) / 8;
        g.beginPath(); g.moveTo(p, 0); g.lineTo(p, SIZE); g.stroke();
        g.beginPath(); g.moveTo(0, p); g.lineTo(SIZE, p); g.stroke();
    }
    return canvas;
}

function stripes() {
    const canvas = makeCanvas();
    const g = canvas.getContext('2d');
    const colors = ['#19e6ff', '#ff2bd6', '#ffb000', '#6a2cff'];
    for (let i = 0; i < 16; i++) {
        g.fillStyle = colors[i % colors.length];
        g.fillRect(0, (i * SIZE) / 16, SIZE, SIZE / 16);
    }
    return canvas;
}

function checker() {
    const canvas = makeCanvas();
    const g = canvas.getContext('2d');
    for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
            g.fillStyle = (x + y) % 2 === 0 ? '#f0f0ff' : '#14102e';
            g.fillRect((x * SIZE) / 8, (y * SIZE) / 8, SIZE / 8, SIZE / 8);
        }
    }
    return canvas;
}

function plasma() {
    const canvas = makeCanvas();
    const g = canvas.getContext('2d');
    const image = g.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const u = (x / SIZE) * Math.PI * 4;
            const v = (y / SIZE) * Math.PI * 4;
            const s = Math.sin(u) + Math.sin(v) + Math.sin(u + v) + Math.sin(Math.hypot(u - 6, v - 6));
            const i = (y * SIZE + x) * 4;
            image.data[i] = 128 + 127 * Math.sin(s);
            image.data[i + 1] = 128 + 127 * Math.sin(s + 2.1);
            image.data[i + 2] = 128 + 127 * Math.sin(s + 4.2);
            image.data[i + 3] = 255;
        }
    }
    g.putImageData(image, 0, 0);
    return canvas;
}

function stars() {
    const canvas = makeCanvas();
    const g = canvas.getContext('2d');
    g.fillStyle = '#05061a';
    g.fillRect(0, 0, SIZE, SIZE);
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 260; i++) {
        g.fillStyle = `hsl(${Math.floor(random() * 360)}, 80%, ${60 + random() * 40}%)`;
        const r = 1 + random() * 3;
        g.fillRect(random() * SIZE, random() * SIZE, r, r);
    }
    return canvas;
}

export const TEXTURE_NAMES = ['grid', 'stripes', 'checker', 'plasma', 'stars'];

export function makeProceduralTextures() {
    return { grid: neonGrid(), stripes: stripes(), checker: checker(), plasma: plasma(), stars: stars() };
}