# Blink City: Project 3 (Graphics-BLINK)

Sophia Munoz · CS5160 Computer Graphics I · WebGL2 + JavaScript, no graphics frameworks (gl-matrix is only for matrix math).

A neon light, color and texture show for 3D models. The main model is Keenan Crane's *Chiba City Blues*,
re-lit as a city at night. A second model, *Jerry the Ogre*, can be picked from the dropdown. The city's floor can also be swapped for any of Keenan Crane's regular and semi-regular **tilings** (hexagons, squares, triangles, 8 semi-regular) with the **Ground** dropdown.

## Run it
The files are loaded with `fetch`, so serve the folder (do not just open `index.html`):

```sh
python3 -m http.server 8000     # then open http://localhost:8000
```

## Controls
Drag = orbit · shift/right-drag = pan · wheel = zoom · R = reset view.
**Presentation keys:** **H** hides the panels, **F** fullscreen, **P** plays or stops the show. Captions name each section of the show.

| Tab | What it does |
|-----|--------------|
| **L1 Lights** | Directional light + orbiting point light + ambient, Blinn-Phong per pixel. Swap the texture. |
| **L2 Controls** | Light colors, intensities, positions, orbit speed, ambient, shininess, specular strength, second texture, blend, tiling, scroll speed, night tint. |
| **L3 Weird** | 7 extra fragment shaders you can switch between, each with its own sliders and colors. |
| **L4 Party** | **Play the 72 s show** (timed, synced to a synthesized beat), or interactive mode: mouse moves the magenta light, keys **1-8** switch effect (and play a note), **space** flashes, **C** changes palette, **M** toggles music. |

## Files
| File | Role |
|------|------|
| `index.html`, `style.css` | page, header, panels |
| `main.js` | loads shaders/models, de-indexes meshes, sets uniforms, draws every frame |
| `state.js` | every setting the interface changes, and the list of L3 effects |
| `ui.js` | builds the control panels and connects them to the state |
| `textures.js` | six photo textures from ambientCG (bricks, road, metal plates, metal walkway, two tile patterns) |
| `audio.js` | synthesized beat (Web Audio): kick, hat, clap, bass, arpeggio; reports the kick for pulsing |
| `show.js` | the timed show and the interactive mode |
| `shaders/basic.vert` | vertex shader (all effects) |
| `shaders/common.glsl` | uniforms + Blinn-Phong lighting, put in front of every fragment shader |
| `shaders/*.frag` | `blinn`, `toon`, `wire`, `neonrim`, `split`, `windows`, `glass`, `projection` |
| `helpers.js`, `obj-loader.js`, `lib/` | provided starter code |

## The graphics, and where it is in the code
- **Pipeline.** JavaScript uploads vertex buffers once, then each frame sets uniforms and calls `drawArrays`. `basic.vert` runs per vertex
  (`gl_Position = uProjection * uView * uModel * aPosition`), the rasterizer interpolates the `out` variables across each triangle, and a fragment
  shader runs per pixel. Each effect is its own fragment shader compiled into its own program and switched with `useProgram` (`programs[state.effect]` in `main.js`).
- **Spaces.** Lighting is done in world space: `vWorldPosition` and `vWorldNormal` (normal matrix = inverse transpose of the model matrix, `uNormalMatrix`).
  The view vector comes from `uCameraPos`. The ground plane gets its own model matrix so it lines up with the city.
- **Blinn-Phong** (`oneLight` in `common.glsl`): ambient + diffuse `max(N·L, 0)` + specular `max(N·H, 0)^shininess` with half vector `H = normalize(L + V)`.
  The directional light has a constant `L`; a point light uses `L = normalize(lightPos - fragmentPos)` and fades with distance (`1 / (1 + 1.5 d²)`).
  Normals are re-normalized in the fragment shader because interpolation shortens them. The city uses flat per-triangle normals so buildings stay sharp.
- **Texturing.** UV coordinates are interpolated with barycentric weights, `texture()` samples them, and `mix()` blends the model texture with a second one (`uBlend`).
- **Second texture in world space (triplanar).** The city's own texture is a baked UV atlas, so a second texture sampled with those UVs looks like a patchwork. `secondTexture()` in `common.glsl` instead uses the world position: it samples the texture along x, y and z and mixes the three by how much the normal points that way (`pow(abs(N), 4)`). The pattern then runs straight across walls, roofs and the ground, and scrolls with `uTime * uTexScroll`.
  The night tint mixes the color with a blue-gray version of its luminance.
- **Barycentric coordinates and per-vertex attributes** (`expandMesh` in `main.js`). The indexed mesh is turned into plain triangles so each triangle owns its 3 vertices, and three extra
  attribute buffers are added: `aBary` (which corner), `aFlag` (height 0..1) and `aCornerHash` (a random number per corner).
- **L3 effects.**
  - *Wire glow*: `fwidth(vBary)` gives a pixel-sized edge band, so triangle edges glow at a constant pixel width.
  - *Stained glass*: the largest barycentric weight is the nearest corner; its hash picks the color.
  - *Split lights*: `vFlag` (height) chooses which of two lights lights each fragment.
  - *Dark pixels glow*: dark texels (luminance below a threshold) are replaced by a color that flickers per grid cell.
  - *Toon*: lit brightness is rounded to a few steps; a fresnel term (`1 - N·V`) draws the outline.
  - *Neon rim*: fresnel glow plus color bands that slide up the model.
  - *Projection mapping*: a moving pattern is projected by **world position** instead of UVs, from the x, y and z directions at once (triplanar, weighted by the normal), so it flows over walls, roofs and the ground like a projector.
- **Tilings as the ground.** The tiling meshes are flat polygon meshes in the xy plane with no UVs or normals. `groundPart()` in `main.js` turns them to lie on the ground with `mat4.rotateX(-90°)`, draws them with a plain fallback color instead of a texture, and the same shaders work unchanged (flat normals come from `expandMesh`). Polygons with more than 3 corners are split into triangles, which is why the wire glow shows triangle edges inside each tile.
- **Shockwave and fog** (`finish()` in `common.glsl`, the last step of every effect). A ring of light expands over the ground and buildings after each kick (distance from the center vs. time since the kick, `uWaveAge`). Fog blends the color into the background by distance from the camera, `1 - exp(-(k d)²)`.
- **L4.** The audio clock drives everything: `audio.js` schedules the music a little ahead and records each kick; `getBeat()` returns 1 on a kick and falls back to 0,
  which is sent to the shaders as `uBeat` to pulse lights, glow and the background. `show.js` picks the effect from the clock time and moves the lights and camera.

## Future work
City as an equalizer (music spectrum to buildings), normal maps for the ogre (the repository includes one), bloom, loading your own music file, shadows for the city.

## Credits
Chiba City Blues, Jerry the Ogre and the tilings: Keenan Crane, public domain ([model repository](https://www.cs.cmu.edu/~kmcrane/Projects/ModelRepository/)).
Starter code, `helpers.js`, `obj-loader.js`: Dr. Jillian Aurisano. gl-matrix: MIT license.


## Credits (textures)
Photo textures (Bricks064, Road015A, MetalPlates004, MetalWalkway001, Tiles059, Tiles081) are from [ambientCG](https://ambientcg.com), public domain. Only the Color maps are used, in `textures/`; the dark ones are brightened when loaded (`brighten()` in `textures.js`).
