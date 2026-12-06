#version 300 es
// basic.vert: transforms each vertex and passes data to the fragment shader.
// the mesh is de-indexed in main.js so every triangle has its own 3 vertices.

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aTexCoord;
layout(location = 3) in vec3 aBary;         // (1,0,0) (0,1,0) (0,0,1) for the 3 corners
layout(location = 4) in float aFlag;        // 0 at the bottom of the model, 1 at the top
layout(location = 5) in vec3 aCornerHash;   // a random number for each corner of the triangle

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;
uniform mat3 uNormalMatrix;

out vec2 vTexCoord;
out vec3 vWorldNormal;
out vec3 vWorldPosition;
out vec3 vBary;
out float vFlag;
flat out vec3 vCornerHash;   // flat: not interpolated, all 3 corners carry the same value

void main() {
    vec4 worldPosition = uModel * vec4(aPosition, 1.0);

    vTexCoord = aTexCoord;
    vWorldNormal = uNormalMatrix * aNormal;
    vWorldPosition = worldPosition.xyz;
    vBary = aBary;
    vFlag = aFlag;
    vCornerHash = aCornerHash;

    gl_Position = uProjection * uView * worldPosition;
}
