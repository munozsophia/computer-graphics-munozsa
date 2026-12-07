// textures.js: the photo textures for the second-texture blend (Level 1 and 2).
// they come from ambientCG (public domain): only the Color maps, in textures/.
// the shader repeats them by world position, so they need to tile (these do).

// [id, label, file, brightness]: the dark ones are brightened, since the city is lit at night
export const PHOTO_TEXTURES = [
    ['bricks', 'Bricks', 'textures/bricks.jpg', 1.6],
    ['road', 'Road', 'textures/road.jpg', 2.8],
    ['metalplates', 'Metal plates', 'textures/metalplates.jpg', 1.9],
    ['walkway', 'Metal walkway', 'textures/walkway.jpg', 2.6],
    ['tiles081', 'Tiles A', 'textures/tiles081.jpg', 1.2],
    ['tiles059', 'Tiles B', 'textures/tiles059.jpg', 3.2],
];

// id and label for the dropdowns
export const TEXTURES = PHOTO_TEXTURES.map(([id, label]) => [id, label]);

// draw a loaded image on a canvas, brighter. some of the maps (bricks, metal plates) are almost one flat
// gray, so first stretch the contrast around the average until the pattern has a clear spread.
export function brighten(image, amount) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext('2d');
    g.drawImage(image, 0, 0);
    const data = g.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;

    // average and spread (standard deviation) of the brightness
    let sum = 0, sumSquares = 0;
    const count = px.length / 4;
    for (let i = 0; i < px.length; i += 4) {
        const v = (px[i] + px[i + 1] + px[i + 2]) / 3;
        sum += v;
        sumSquares += v * v;
    }
    const mean = sum / count;
    const spread = Math.sqrt(Math.max(1, sumSquares / count - mean * mean));

    const stretch = Math.min(8, Math.max(1, 38 / spread));    // only stretch the flat ones
    for (let i = 0; i < px.length; i += 4) {
        for (let c = 0; c < 3; c++) {
            const v = mean + (px[i + c] - mean) * stretch;     // push away from the average
            px[i + c] = Math.max(0, Math.min(255, v * amount));
        }
    }
    g.putImageData(data, 0, 0);
    return canvas;
}
