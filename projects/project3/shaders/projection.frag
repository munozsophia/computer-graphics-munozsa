// projection.frag: projection mapping, like BLINK. an animated pattern is "projected" onto the city
// by world position (not by the model's UV coordinates), from three directions (triplanar),
// so it flows across walls, roofs and the ground as if a projector were shining on them.
// uParamA = pattern scale, uParamB = scroll speed, uColorA / uColorB = the two projector colors

// one flat pattern: moving stripes, a flickering grid of cells and thin grid lines
vec3 pattern(vec2 p) {
    p *= uParamA;
    float t = uTime * uParamB;
    float stripes = 0.5 + 0.5 * sin((p.x + 0.5 * p.y) * 6.28318 - t * 3.0);

    vec2 cell = floor(p * 2.0);
    float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float cells = step(0.6, fract(r * 5.0 + floor(t * 2.0) * 0.37));

    vec2 g = abs(fract(p * 2.0) - 0.5);
    float edge = smoothstep(0.44, 0.5, max(g.x, g.y));          // 1 on the lines between cells

    vec3 color = mix(uColorA, uColorB, stripes);
    return color * (0.25 + 0.9 * cells * stripes + 1.2 * edge);
}

void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    vec3 lit = lighting(baseColor(), N, V) * 0.5;

    // triplanar: use the pattern from the x, y and z directions, weighted by how much the surface faces each
    vec3 w = pow(abs(N), vec3(4.0));
    w /= (w.x + w.y + w.z);
    vec3 p = vWorldPosition;
    vec3 projected = w.x * pattern(p.zy) + w.y * pattern(p.xz) + w.z * pattern(p.xy);

    float amount = mix(0.55, 1.0, uDim);                         // a bit less on the dark ground
    fragColor = vec4(finish(lit + projected * amount * (1.0 + 1.2 * uBeat)), 1.0);
}
