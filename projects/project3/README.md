# Project 3 - Graphics-BLINK: Blink City

## The Project's Overview

### **Goals**

The goal of this project was to build a festival of **light, color and texture** in **WebGL2**. The project is built up over five levels: Blinn-Phong lighting, interface controls, unusual shaders that can be swapped with `useProgram`, and finally a timed and interactive light "party".

**Live version:** *https://blink-city-lights.vercel.app/*

[Watch the Demo!](https://youtu.be/vaZA9w5dyzQ)

<img src="images/project3-level4.png" alt="Project 3, the light show running" width="75%">

### **Process**

**Design**

<img src="images/project3-design-sketch-1.jpg" alt="Project 3, the light show running" width="75%">

My design is a **neon city at night**. The main model is Keenan Crane's *Chiba City Blues*, re-lit with moonlight, an orbiting point light, a magenta point light and a dark blue ambient term. Every effect is built to make the city look like it is alive. Like windows that flicker on, stained-glass buildings, a wire-frame city, a shockwave ring that expands from the center on every kick drum, and fog that hides the horizon. You can also select a second model (*Jerry the Ogre*) from a dropdown, and the floor under the city can be replaced with one of Keenan Crane's tilings (hexagons, squares, triangles, or one of eight semi-regular tilings).

**Models and textures**

| Item | Where it comes from |
|---|---|
| **Chiba City Blues** (main model) | Keenan Crane's model repository, public domain |
| **Jerry the Ogre** | Keenan Crane's model repository, public domain |
| **Ground tilings** (11 of them) | Keenan Crane's model repository, public domain |
| **Photo textures** (bricks, road, metal plates, metal walkway, two tile patterns) | [ambientCG](https://ambientcg.com), public domain, Color maps only |
| **Music** | Synthesized in the browser with the Web Audio API (kick, hat, clap, bass, arpeggio), so there is no audio file |

**Experience**

Drag to orbit, shift or right-drag to pan, scroll to zoom and press **R** to reset the view. Each level has a tab in the control panel:

| Tab | What you can do |
|---|---|
| **L1 Lights** | Turn the directional light, the orbiting point light and the magenta point light on and off, change the ambient light, and swap the texture |
| **L2 Controls** | Light colors, intensities, positions and orbit speed. Shininess and specular strength. Second texture, blend, tiling and scroll speed. Ground texture, night tint, fog, and shockwave |
| **L3 Weird** | Seven extra fragment shaders, each with its own sliders and colors, switched by compiling each into its own program |
| **L4 Party** | **Play the Show**, or play with it live: the mouse moves the magenta light, keys **1-8** switch effect and play a note, **space** flashes, **C** changes the color palette and **M** turns the music on and off |

**Presentation Keys:** **H** hides the panels, **F** goes fullscreen and **P** plays or stops the show.

---

#### **Implementation**

**File Structure**

| File | Responsibility |
|---|---|
| **`index.html`** | Page structure, header, tabs, canvas, caption |
| **`style.css`** | Styling for the panels, tabs and caption, and the presentation mode |
| **`main.js`** | Loads the shaders, models and textures, de-indexes the meshes, sets the uniforms and draws every frame |
| **`state.js`** | Every setting the interface changes, and the list of L3 effects |
| **`ui.js`** | Builds the control panels and connects them to the state |
| **`textures.js`** | The photo texture list, and the contrast and brightness adjustment applied when they load |
| **`audio.js`** | Synthesized beat with the Web Audio API. It reports each kick so it can pulse the visuals |
| **`show.js`** | The timed show (9 sections) and the interactive mode |
| **`shaders/basic.vert`** | The vertex shader used by every effect |
| **`shaders/common.glsl`** | Uniforms and Blinn-Phong lighting, put in front of every fragment shader |
| **`shaders/*.frag`** | `blinn`, `toon`, `wire`, `neonrim`, `split`, `windows`, `glass`, `projection` |
| **`models/`** | `city/`, `ogre/` and `tilings/` |
| **`textures/`** | The six photo textures |
| **`helpers.js`, `obj-loader.js`, `lib/`** | Provided starter code and gl-matrix |

The page loads the shaders and models with `fetch`, so it has to be served (not opened as a file).

**Level 1:** *Lights and Texture Swap*

The city is lit per pixel with **Blinn-Phong** shading by a **directional light** (moonlight), an orbiting **point light**, a second magenta point light, and an ambient term. The texture dropdown switches between the model's own texture and any of the photo textures.

**Level 2:** *Controls*

Every light has a color picker, an intensity slider and, for point lights, orbit radius, height and speed. The material has shininess and specular sliders. The texture group lets you choose the second texture, how strongly it is blended in, how often it tiles, how fast it scrolls, and which texture the **ground** gets (the same as the city, its own, or any of the six).

**Level 3:** *Unusual Shaders*

Seven fragment shaders, each compiled into its own program and switched with `gl.useProgram`:

| Effect | Idea |
|---|---|
| **Toon with neon outline** | Brightness is rounded to a few steps, and a fresnel term draws the outline |
| **Wire glow** | Barycentric coordinates make triangle edges glow with a constant pixel width |
| **Neon rim** | Fresnel glow plus color bands that slide up the model |
| **Split lights** | A per-vertex height value chooses which of two lights lights each pixel |
| **Dark pixels glow (windows)** | Dark texels are replaced by a color that flickers per grid cell |
| **Stained glass** | The nearest triangle corner picks the color, from a random hash per corner |
| **Projection mapping** | A moving pattern is projected by world position, as if from a projector |

<img src="images/project3-level3-wire-glow.png" alt="Wire glow on the city" width="45%"> <img src="images/project3-level3-projection-mapping.png" alt="Projection mapping" width="45%">

**Level 4:** *The Party*

A **show** in 9 sections (intro, neon rim, wire glow drop, windows, toon, split lights, stained glass, projection mapping, finale). The synthesized music is scheduled ahead of the audio clock and the show reads the same clock, so the visuals stay in sync with the beat. On every kick the lights get brighter, the background pulses and a **shockwave ring** expands over the city. The finale cycles through every effect and every texture. In **interactive mode** the viewer plays the city with the mouse and the keyboard.

---

**Applied Computer Graphics Concepts**

*The pipeline.* JavaScript uploads the vertex buffers once. Each frame it sets the uniforms and calls `drawArrays`. `basic.vert` runs once per vertex (`gl_Position = uProjection * uView * uModel * aPosition`), the rasterizer interpolates the `out` variables across each triangle, and a fragment shader runs once per pixel. Each effect is a different fragment shader, switched with `useProgram` (`programs[state.effect]` in `main.js`).

*Spaces.* Lighting is done in **world space**. The vertex shader sends `vWorldPosition` and `vWorldNormal` (the normal is transformed by the inverse transpose of the model matrix, `uNormalMatrix`) to the fragment shader, and the view vector comes from the camera position `uCameraPos`. The ground has its own model matrix so it lines up with the city.

*Blinn-Phong* (`oneLight` in `common.glsl`).

```glsl
float diffuse  = max(dot(N, L), 0.0);
vec3  H        = normalize(L + V);
float specular = pow(max(dot(N, H), 0.0), uShininess);
```

The directional light has a constant `L`. A point light uses `L = normalize(lightPos - fragmentPos)` and fades with distance (`1 / (1 + 1.5 d²)`). The normal is re-normalized in the fragment shader because interpolation shortens it, and the city uses flat per-triangle normals so the buildings stay sharp.

*Texturing.* UV coordinates are interpolated with barycentric weights, `texture()` samples the image, and `mix()` blends the model's texture with a second one (`uBlend`).

*Second texture in world space (triplanar).* The city's own texture is a baked UV atlas, so a second texture sampled with those UVs looks like a patchwork. `secondTexture()` in `common.glsl` uses the **world position** instead: it samples the texture along the x, y and z directions and mixes the three by how much the normal points that way (`pow(abs(N), 4)`). The pattern then runs straight across walls, roofs and the ground, and scrolls with `uTime * uTexScroll`.

*Barycentric coordinates and extra vertex attributes* (`expandMesh` in `main.js`). The indexed mesh is turned into plain triangles so that every triangle owns its three vertices, and three extra attribute buffers are added: `aBary` (which corner this vertex is), `aFlag` (height from 0 to 1) and `aCornerHash` (a random number per corner). These feed the wire glow, split lights and stained glass effects.

*Tilings as the ground.* The tilings are flat polygon meshes in the xy plane with no UVs or normals. `groundPart()` in `main.js` rotates them to lie on the ground with `mat4.rotateX(-90°)` and gives them a plain fallback color or a photo texture. Polygons with more than three corners are split into triangles, which is why the wire glow shows triangle edges inside each tile.

*Shockwave and fog* (`finish()` in `common.glsl`, the last step of every effect). A ring of light expands from the center after each kick (the distance from the center against the time since the kick, `uWaveAge`). Fog blends the color into the background by distance from the camera, `1 - exp(-(k d)²)`.

*Synchronizing with music.* `audio.js` schedules the notes a little ahead of the Web Audio clock and records each kick time. `getBeat()` returns 1 on a kick and falls back to 0, which is sent to the shaders as `uBeat`. `show.js` chooses the effect and moves the lights and camera from the same clock.

---

**Challenges**

- Pressing play made the show crash for a moment, because the audio clock starts slightly in the future, which made the section number negative. The fix was to clamp the time to 0.
- The ground was too bright and overpowered the city, so the ground has its own dimming factor (`uDim`) that also scales its specular highlights.
- Some of the photo textures are almost flat gray, so `brighten()` in `textures.js` stretches their contrast around the average when they load.

**Future work**

- A city that acts as an equalizer (music spectrum mapped to building height or glow)
- Normal maps (the ogre repository includes one), so the moving lights catch bumps in the bricks and plates
- Bloom as a post-process
- Loading your own music file
- Shadows for the city

---

**Credits**

- *Chiba City Blues*, *Jerry the Ogre* and the tilings: Keenan Crane, public domain ([model repository](https://www.cs.cmu.edu/~kmcrane/Projects/ModelRepository/)).
- Photo textures (Bricks064, Road015A, MetalPlates004, MetalWalkway001, Tiles059, Tiles081): [ambientCG](https://ambientcg.com), public domain.
- Starter code, `helpers.js` and `obj-loader.js`: Dr. Jillian Aurisano. gl-matrix: MIT license.
- **AI use:** I used Claude (Anthropic) to help debug code I ran.