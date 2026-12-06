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
uniform float uTexScale; // tiling of the second texture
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

// effect settings from the level 3 panel
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uParamA;
uniform float uParamB;

// the color from the model texture only
vec3 rawTexture() {
    return uHasTexture ? texture(uTexture, vTexCoord).rgb : uFallbackColor;
}

// model texture blended with the second texture, then tinted for night
vec3 baseColor() {
    vec3 c = mix(rawTexture(), texture(uTexture2, vTexCoord * uTexScale).rgb, uBlend);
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
