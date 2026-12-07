// toon.frag: the lit brightness is cut into a few flat steps, edges seen at a grazing angle get an outline.
// (no outline on the ground plane, uDim < 1 there)
// uParamA = number of steps, uParamB = outline width, uColorA = outline color
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    vec3 lit = lighting(baseColor(), N, V);

    float lum = max(luminance(lit), 0.001);
    float stepped = floor(lum * uParamA + 0.5) / uParamA; // snap to the nearest step
    vec3 color = lit * (stepped / lum);

    float rim = 1.0 - max(dot(N, V), 0.0);
    if (rim > 1.0 - uParamB && uDim >= 1.0) color = uColorA * (1.0 + uBeat); // outline, flashes on the kick
    fragColor = vec4(finish(color), 1.0);
}
