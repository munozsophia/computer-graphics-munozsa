// windows.frag: texture pixels that are dark are replaced with a glowing color that flickers per cell.
// uParamA = darkness threshold, uParamB = flicker rate, uColorA / uColorB = the two window colors
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    vec3 lit = lighting(baseColor(), N, V);

    float lum = luminance(rawTexture());
    float dark = 1.0 - smoothstep(uParamA - 0.05, uParamA + 0.05, lum); // 1 where the texture is dark

    vec2 cell = floor(vTexCoord * 90.0); // a grid of little windows
    float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float on = step(0.45, fract(r * 7.0 + floor(uTime * uParamB) * 0.37)); // each cell blinks on its own
    vec3 windowColor = mix(uColorA, uColorB, r);

    fragColor = vec4(finish(lit + dark * on * windowColor * (1.0 + 1.5 * uBeat)), 1.0);
}
