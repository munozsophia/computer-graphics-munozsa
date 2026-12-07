// glass.frag: every fragment takes the color of the nearest triangle corner (the largest barycentric weight).
// vCornerHash holds one random number per corner. uParamA = color variation, uParamB = how strong
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);

    int k = vBary.x > vBary.y ? (vBary.x > vBary.z ? 0 : 2) : (vBary.y > vBary.z ? 1 : 2);
    float h = vCornerHash[k]; // the nearest corner's number
    vec3 tint = rainbow(h * uParamA + uTime * 0.05);

    vec3 lit = lighting(baseColor(), N, V);
    vec3 glass = uDim * lighting(tint, N, V) * (1.0 + 0.8 * uBeat) + 0.12 * tint * uDim;
    fragColor = vec4(finish(mix(lit, glass, uParamB)), 1.0);
}
