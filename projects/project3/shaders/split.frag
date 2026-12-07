// split.frag: the vertex attribute vFlag (height) decides which light a fragment gets.
// below the split height: light A from one side, above it: light B from the other side.
// uParamA = split height (0..1), uParamB = light speed, uColorA / uColorB = the two light colors
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    vec3 base = baseColor();

    float side = smoothstep(uParamA - 0.02, uParamA + 0.02, vFlag); // 0 below, 1 above
    float a = uTime * uParamB;
    vec3 dirA = normalize(vec3(cos(a), 0.6, sin(a))); // both lights circle,
    vec3 dirB = normalize(vec3(-cos(a), 0.6, -sin(a))); // on opposite sides
    vec3 L = normalize(mix(dirA, dirB, side));
    vec3 lightColor = mix(uColorA, uColorB, side) * (1.4 + 1.2 * uBeat);

    vec3 color = uAmbient * uAmbientColor * base + oneLight(base, N, V, L, lightColor);
    fragColor = vec4(finish(color), 1.0);
}
