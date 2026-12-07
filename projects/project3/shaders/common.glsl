#version 300 es
precision highp float;
// common.glsl: put in front of every fragment shader by main.js.
// it holds the inputs, the uniforms and the Blinn-Phong lighting function.

in vec2 vTexCoord;
in vec3 vWorldNormal;
in vec3 vWorldPosition;
in vec3 vBary;
in float vFlag;
flat in vec3 vCornerHash;

out vec4 fragColor;

// textures
uniform sampler2D uTexture; // the model's own texture
uniform sampler2D uTexture2; // a procedural texture to blend in
uniform bool uHasTexture;
uniform vec3 uFallbackColor;
uniform float uBlend; // 0 = model texture, 1 = second texture
uniform float uTexScale; // how many times the second texture repeats per world unit
uniform float uTexScroll; // how fast the second texture moves
uniform bool uTexGlow; // false = paint it on the model, true = add it as light
uniform float uNight; // 0 = original colors, 1 = moonlit blue-gray
uniform float uDim; // 1 for the city, less for the ground plane

// lights (world space)
uniform vec3 uDirDir; // direction toward the directional light
uniform vec3 uDirColor;
uniform float uDirIntensity;
uniform vec3 uPointPos[2];
uniform vec3 uPointColor[2];
uniform float uPointIntensity[2];
uniform float uAmbient;
uniform vec3 uAmbientColor;

// material
uniform float uShininess;
uniform float uSpecular;

// scene
uniform vec3 uCameraPos;
uniform float uTime;
uniform float uBeat; // 1 on a kick drum, falls back to 0
uniform float uWaveAge; // seconds since the last kick (big when there is none)
uniform float uWave; // 1 = shockwave on, 0 = off
uniform float uFog; // how fast things fade into the background
uniform vec3 uFogColor; // the background color

// effect settings from the level 3 panel
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uParamA;
uniform float uParamB;

// the color from the model texture only
vec3 rawTexture() {
    return uHasTexture ? texture(uTexture, vTexCoord).rgb : uFallbackColor;
}

// the second texture is projected by world position from the x, y and z directions (triplanar),
// so it runs across walls, roofs and the ground instead of following the model's UV atlas.
// on the walls it moves along y (rain falls, windows scroll); on roofs and the ground along x.
vec3 secondTexture() {
    vec3 w = pow(abs(normalize(vWorldNormal)), vec3(4.0));
    w /= (w.x + w.y + w.z);
    vec3 p = vWorldPosition * uTexScale;
    float s = uTime * uTexScroll * 0.15;
    return w.x * texture(uTexture2, p.zy + vec2(0.0, s)).rgb
         + w.y * texture(uTexture2, p.xz + vec2(s, 0.0)).rgb
         + w.z * texture(uTexture2, p.xy + vec2(0.0, s)).rgb;
}

// model texture blended with the second texture, then tinted for night
vec3 baseColor() {
    vec3 c = uTexGlow ? rawTexture() : mix(rawTexture(), secondTexture(), uBlend);
    float luma = dot(c, vec3(0.299, 0.587, 0.114));
    return uDim * mix(c, luma * vec3(0.5, 0.6, 1.0), uNight);
}

// diffuse + specular from one light (Blinn-Phong)
vec3 oneLight(vec3 base, vec3 N, vec3 V, vec3 L, vec3 lightColor) {
    float diffuse = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V); // half vector
    float spec = diffuse > 0.0 ? pow(max(dot(N, H), 0.0), uShininess) : 0.0;
    return lightColor * (diffuse * base + uSpecular * spec * uDim); // the dim ground gets less shine
}

// ambient + directional + 2 point lights
vec3 lighting(vec3 base, vec3 N, vec3 V) {
    vec3 color = uAmbient * uAmbientColor * base;
    color += oneLight(base, N, V, normalize(uDirDir), uDirColor * uDirIntensity);
    for (int i = 0; i < 2; i++) {
        vec3 toLight = uPointPos[i] - vWorldPosition;
        float d = length(toLight);
        float attenuation = 1.0 / (1.0 + 1.5 * d * d); // farther = dimmer
        color += attenuation * oneLight(base, N, V, toLight / d, uPointColor[i] * uPointIntensity[i]);
    }
    return color;
}

// the surface normal, flipped to face the viewer (the meshes are open and not always wound the same way)
vec3 surfaceNormal(vec3 V) {
    vec3 N = normalize(vWorldNormal);
    return dot(N, V) < 0.0 ? -N : N;
}

float luminance(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 rainbow(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + t));
}

// the last step of every effect: the shockwave ring, then fog.
vec3 finish(vec3 color) {
    // a ring of light runs out from the center of the city after every kick
    float radius = uWaveAge * 2.4;
    float d = length(vWorldPosition.xz);
    float x = (d - radius) / 0.07;
    float ring = exp(-x * x) * exp(-uWaveAge * 2.0) * uWave;
    color += rainbow(uTime * 0.1) * ring * 2.5;

    // glow mode: the second texture is light, added on top (so lit windows and circuits really shine)
    if (uTexGlow) color += secondTexture() * uBlend * 1.6;

    // fog: the farther from the camera, the more it blends into the background
    float cameraDistance = distance(uCameraPos, vWorldPosition);
    float f = uFog * cameraDistance * 0.18;
    return mix(color, uFogColor, 1.0 - exp(-f * f));
}
