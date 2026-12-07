// blinn.frag: levels 1 and 2. texture + ambient + directional + point lights.
void main() {
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 N = surfaceNormal(V);
    fragColor = vec4(finish(lighting(baseColor(), N, V)), 1.0);
}
