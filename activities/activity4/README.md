# Bonus: Standalone Ray Tracer

Sophia Munoz, CS5160 Computer Graphics I. WebGL2, no libraries.

## Running it
The shaders are loaded from files, so serve the folder (opening `index.html` directly will not work):

```sh
python3 -m http.server 8000      # then open http://localhost:8000
```

**Controls:** drag = orbit, wheel = zoom, checkboxes for shadows / reflections / animation, sliders for max bounces, shininess and light height.

## Files
| File | What it does |
|------|--------------|
| `index.html` | Page layout and the control panel |
| `style.css` | Styling |
| `main.js` | Loads the shaders, compiles them, orbit camera, sets uniforms, draws one full-screen triangle each frame |
| `shaders/ray.vert` | Makes a full-screen triangle (no vertex buffer) |
| `shaders/ray.frag` | The ray tracer: runs once per pixel and traces one ray |

## How it works (connected to the slides)
- **Ray:** each pixel gets a ray `x = p + t d` (p = camera, d = unit direction through the pixel, built from a lookAt basis and field of view). Only `t > 0` counts.
- **Ray-sphere:** substitute the ray into `|x - c|^2 = r^2`, which gives a quadratic in t. If delta < 0 it is a miss; otherwise take the smaller positive root (the closest hit).
- **Ray-plane:** `t = (D - n.p) / (n.d)`; no hit when `n.d = 0` (parallel).
- **Ray-triangle:** hit the triangle's plane (normal = cross of two edges), then three edge tests: for each edge, `cross(edge, x - corner)` must point the same way as the normal (`dot(...) >= 0`). All three must pass for the point to be inside.
- **Loop:** `trace()` loops over every primitive and keeps the closest hit; then it shades it.
- **Shading:** ambient + Blinn-Phong diffuse and specular, a point light with attenuation, a **shadow ray** toward the light, and up to 5 **mirror bounces** (a "max bounces" slider, like the activity's `uMaxDepth`) using `reflect()`.
- **GPU:** the fragment shader runs once per pixel, so the whole ray tracer is one draw call.

Based on the ray tracing activity by Dr. Aurisano (https://jauri.github.io/ucincinnati-graphics-course/learning-tools/ray-tracing-guided/).
