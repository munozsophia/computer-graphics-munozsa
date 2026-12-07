// neonrim.frag: color depends on the angle between the normal and the view vector (fresnel),
// plus bands of color that slide up the model.
// uParamA = rim sharpness, uParamB = band density
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    vec3 lit = lighting(baseColor(), N, V) * 0.6;

    float rim = pow(1.0 - max(dot(N, V), 0.0), uParamA);
    float hue = uTime * 0.08 + vWorldPosition.y * 0.6;
    float bands = 0.5 + 0.5 * sin(vWorldPosition.y * uParamB - uTime * 3.0);

    vec3 glow = rainbow(hue) * (rim * 2.2 + 0.25 * bands) * (1.0 + uBeat) * uDim;
    fragColor = vec4(finish(lit + glow), 1.0);
}
