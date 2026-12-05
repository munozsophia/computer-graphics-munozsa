#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec3 uCameraPos;
uniform vec3 uCameraTarget;
uniform float uTime;
uniform vec3 uLightPos;
uniform float uShininess;
uniform bool uShadows;
uniform bool uReflections;
uniform float uMoving; // 1 = spheres bob, 0 = still
uniform int uMaxDepth; // how many times a ray may bounce (0 to 5)

const float FAR = 1000.0;
const float EPS = 0.001;

// scene: 3 spheres, 1 triangle, 1 plane
const int NUM_SPHERES = 3;
vec3 sphereCenter(int i) {
    float bob = uMoving * 0.3 * sin(uTime * 1.5 + float(i) * 2.0);
    if (i == 0) return vec3(-2.0, 1.0 + bob, 0.0);
    if (i == 1) return vec3( 0.0, 1.0 + bob, -1.0);
    return vec3( 2.0, 1.0 + bob, 0.5);
}
float sphereRadius(int i) { return i == 1 ? 1.2 : 1.0; }
vec3 sphereColor(int i) {
    if (i == 0) return vec3(0.9, 0.2, 0.2);
    if (i == 1) return vec3(0.2, 0.7, 0.9);
    return vec3(0.9, 0.8, 0.2);
}
float sphereMirror(int i) { return i == 1 ? 0.6 : 0.15; }

// triangle corners (a standing "sail" behind the spheres)
const vec3 TRI_A = vec3(-3.0, 0.0, -3.5);
const vec3 TRI_B = vec3( 3.0, 0.0, -3.5);
const vec3 TRI_C = vec3( 0.0, 4.0, -3.5);

// plane: y = 0, normal up
const vec3 PLANE_N = vec3(0.0, 1.0, 0.0);
const float PLANE_D = 0.0; // n . x = d

struct Hit {
    float t; // distance along the ray, FAR if nothing was hit
    vec3 normal;
    vec3 color;
    float mirror; // how reflective the surface is
};

// ray-sphere: solve a t^2 + b t + c = 0 and take the smaller positive root
float hitSphere(vec3 p, vec3 d, vec3 c, float r) {
    vec3 oc = p - c;
    float b = dot(oc, d); // d is a unit vector, so a = 1
    float cc = dot(oc, oc) - r * r;
    float delta = b * b - cc;
    if (delta < 0.0) return FAR; // no real solution: miss
    float s = sqrt(delta);
    float t = -b - s; // closer root
    if (t > EPS) return t;
    t = -b + s; // inside the sphere: use the far root
    return t > EPS ? t : FAR;
}

// ray-plane: n . (p + t d) = D  ->  t = (D - n . p) / (n . d)
float hitPlane(vec3 p, vec3 d) {
    float denom = dot(PLANE_N, d);
    if (abs(denom) < 1e-6) return FAR; // parallel to the plane
    float t = (PLANE_D - dot(PLANE_N, p)) / denom;
    return t > EPS ? t : FAR;
}

// ray-triangle: hit the triangle's plane, then check the three edges
float hitTriangle(vec3 p, vec3 d, vec3 a, vec3 b, vec3 c, out vec3 n) {
    vec3 nn = cross(b - a, c - a); // plane normal (not unit length)
    float denom = dot(nn, d);
    if (abs(denom) < 1e-6) return FAR; // parallel to the plane
    float t = dot(nn, a - p) / denom; // same formula as ray-plane
    if (t < EPS) return FAR;
    vec3 x = p + t * d; // hit point on the plane
    // x must be on the inner side of every edge (cross points the same way as nn)
    if (dot(cross(b - a, x - a), nn) < 0.0) return FAR; // edge ab
    if (dot(cross(c - b, x - b), nn) < 0.0) return FAR; // edge bc
    if (dot(cross(a - c, x - c), nn) < 0.0) return FAR; // edge ca
    n = normalize(nn);
    if (denom > 0.0) n = -n; // face the viewer
    return t;
}

// loop over all primitives and keep the closest hit
Hit trace(vec3 p, vec3 d) {
    Hit h;
    h.t = FAR; h.normal = vec3(0.0); h.color = vec3(0.0); h.mirror = 0.0;

    for (int i = 0; i < NUM_SPHERES; i++) {
        vec3 c = sphereCenter(i);
        float t = hitSphere(p, d, c, sphereRadius(i));
        if (t < h.t) {
            h.t = t;
            h.normal = normalize(p + t * d - c);
            h.color = sphereColor(i);
            h.mirror = sphereMirror(i);
        }
    }

    vec3 tn;
    float tt = hitTriangle(p, d, TRI_A, TRI_B, TRI_C, tn);
    if (tt < h.t) {
        h.t = tt; h.normal = tn;
        h.color = vec3(0.6, 0.9, 0.5);
        h.mirror = 0.1;
    }

    float tp = hitPlane(p, d);
    if (tp < h.t) {
        h.t = tp; h.normal = PLANE_N;
        vec3 x = p + tp * d;
        float checker = mod(floor(x.x) + floor(x.z), 2.0); // checkerboard floor
        h.color = mix(vec3(0.15), vec3(0.85), checker);
        h.mirror = 0.2;
    }
    return h;
}

// Blinn-Phong with an optional shadow ray toward the light
vec3 shade(vec3 x, vec3 n, vec3 viewDir, vec3 base) {
    vec3 toLight = uLightPos - x;
    float dist = length(toLight);
    vec3 l = toLight / dist;

    float lit = 1.0;
    if (uShadows) {
        Hit s = trace(x + n * EPS * 5.0, l); // does anything block the light?
        if (s.t < dist) lit = 0.0;
    }

    vec3 h = normalize(l + viewDir);
    float diffuse = max(dot(n, l), 0.0);
    float specular = pow(max(dot(n, h), 0.0), uShininess);
    float atten = 1.0 / (1.0 + 0.02 * dist * dist);

    vec3 ambient = 0.15 * base;
    return ambient + lit * atten * 3.0 * (diffuse * base + 0.5 * specular * vec3(1.0));
}

vec3 skyColor(vec3 d) {
    return mix(vec3(0.75, 0.85, 1.0), vec3(0.2, 0.4, 0.8), clamp(d.y, 0.0, 1.0));
}

void main() {
    // camera basis (lookAt): forward, right, up
    vec3 f = normalize(uCameraTarget - uCameraPos);
    vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
    vec3 u = cross(r, f);

    // pixel -> point on the image plane, one ray per pixel
    vec2 ndc = (gl_FragCoord.xy / uResolution) * 2.0 - 1.0;
    ndc.x *= uResolution.x / uResolution.y;
    float fovScale = tan(radians(45.0) * 0.5);
    vec3 d = normalize(f + (ndc.x * r + ndc.y * u) * fovScale);
    vec3 p = uCameraPos;

    vec3 color = vec3(0.0);
    float weight = 1.0; // how much of the final color this bounce contributes
    for (int bounce = 0; bounce < 5; bounce++) {
        Hit h = trace(p, d);
        if (h.t >= FAR) {
            color += weight * skyColor(d);
            break;
        }
        vec3 x = p + h.t * d;
        vec3 local = shade(x, h.normal, -d, h.color);
        float m = uReflections ? h.mirror : 0.0;
        color += weight * (1.0 - m) * local;
        if (m <= 0.0 || bounce >= uMaxDepth) {
            color += weight * m * local; // out of bounces: use the local color for the mirror part
            break;
        }
        weight *= m;
        p = x + h.normal * EPS * 5.0; // mirror bounce: new ray from the hit point
        d = reflect(d, h.normal);
    }

    fragColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0); // gamma
}
