// wire.frag: the barycentric coordinates are small near a triangle's edges, so the edges can glow.
// uParamA = line thickness in pixels, uParamB = how bright the surface is, uColorA = edge color
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    vec3 base = lighting(baseColor(), N, V) * uParamB;

    vec3 fw = fwidth(vBary); // how fast bary changes per pixel
    vec3 edges = smoothstep(vec3(0.0), fw * uParamA, vBary); // 0 on an edge, 1 inside
    float edge = 1.0 - min(min(edges.x, edges.y), edges.z);

    float shimmer = 0.65 + 0.35 * sin(uTime * 3.0 + vWorldPosition.y * 9.0);
    vec3 glow = uColorA * edge * uDim * shimmer * (1.0 + 2.5 * uBeat);
    fragColor = vec4(finish(base + glow), 1.0);
}
