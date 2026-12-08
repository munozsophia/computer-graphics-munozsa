# CS5160 · Computer Graphics I

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![Canvas API](https://img.shields.io/badge/Canvas_API-555555)
![WebGL2](https://img.shields.io/badge/WebGL2-990000?logo=webgl&logoColor=white)

Coursework for **CS5160 Computer Graphics I** at the University of Cincinnati — building a
rendering pipeline from the ground up: pinhole projection, line and triangle rasterization,
depth buffering and shading on the 2D canvas, then moving to the GPU with WebGL2.

| | |
|---|---|
| **Instructor** | Dr. Jillian Aurisano |
| **Student** | Sophia Munoz · [munozsa@mail.uc.edu](mailto:munozsa@mail.uc.edu) |
| **About me** | Interested in computer graphics and web application development |
| **Last updated** | December 6, 2026 |

---

## Featured: Project 3 — Graphics-BLINK: Blink City
 
<img src="projects/project3/images/project3-level4.png" alt="Project 3: a neon city with a stained glass shader" width="70%">

A WebGL2 festival of light, color and texture: Keenan Crane's *Chiba City Blues* re-lit as a neon city at night.
Blinn-Phong lighting with directional and point lights, seven swappable fragment shaders (toon, wire glow, neon rim,
split lights, glowing windows, stained glass, projection mapping), photo textures projected by world position,
and a 72 second light show synced to a beat synthesized in the browser, plus an interactive mode.
 
| Level | What it adds |
|:-:|---|
| 0 | Header, info and hosting |
| 1 | Blinn-Phong lights (directional, point, ambient) and a texture swap |
| 2 | Interface for the lights, material, textures and the ground |
| 3 | Seven unusual shaders switched with `useProgram` |
| 4 | Timed show and interactive party with synthesized music |
 
[📖 Full Write-Up](projects/project3) · [▶️ Watch the Demo](https://youtu.be/vaZA9w5dyzQ)

---

## Featured: Project 2 — Cube World: Mission Control

<img src="projects/project2/images/project2-level4-realistic.png" alt="Project 2, Level 4: cube moon, cube Earth and sun" width="70%">

A WebGL2 landscape and skyscape built from **one model: a 2×2×2 cube**. A satellite-style camera orbits a lunar
surface sampled from real NASA elevation data, while cube astronauts, satellites and asteroids fly along Bezier
curves. Everything is drawn with a single instanced draw call.

| Level | What it adds |
|:-:|---|
| 0 | A single spinning cube and the page header |
| 1 | Procedural crater landscape: translation, y-scaling, vertex colors, orbiting look-at camera |
| 2 | Heights and colors sampled from NASA's CGI Moon Kit images, with a resolution selector |
| 3 | Sky objects built from cubes, moving on cubic Bezier curves with rotation, scaling and respawning |
| 4 | Sun lighting with heightfield shadows, starfield skybox, cube Earth, ground haze, and a realistic / colorful toggle |

[📖 Full Write-Up](projects/project2) · [▶️ Watch the Demo](https://youtu.be/XYNQev5NaLc)

---

## Featured: Project 1 — Pinhole Camera, Rasterized Display

<img src="projects/project1/images/project1-level3-rendered.png" alt="Project 1, Level 3: filled, shaded triangles" width="70%">

A first-person trench-run minigame: collect every diamond without running out of health.
The same game is rendered at three levels of fidelity, each written by hand:

| Level | Renderer |
|:-:|---|
| 1 | Wireframe with the canvas line API |
| 2 | 320×200 pixel grid with a DDA line-drawing algorithm |
| 3 | Filled triangles — edge functions, barycentric coordinates, `1/z` depth buffer, Lambertian shading, Sutherland–Hodgman near-plane clipping |

[📖 Full Write-Up](projects/project1) · [▶️ Watch the Demo](https://youtu.be/mena3BZRrkg)

---

## Coursework

### Projects

| # | Project | Concepts | Status |
|:-:|---|---|:-:|
| 1 | [**Pinhole Camera, Rasterized Display**](projects/project1) | Perspective projection, rasterization, z-buffer, clipping, shading, collision detection | ✅ |
| 2 | [**Cube World: Mission Control**](projects/project2) | WebGL2, instanced rendering, matrices, procedural and image-sampled terrain, Bezier curves, Lambert and color shading, heightfield shadows, haze, skybox | ✅ |
| 3 | [**Graphics-BLINK: Blink City**](projects/project3) | Blinn-Phong lighting, directional and point lights, texturing, triplanar projection, barycentric coordinates, custom fragment shaders, Web Audio sync | ✅ |

### Homeworks

| # | Homework | Concepts |
|:-:|---|---|
| 2 | [**First Rendering Algorithm**](homeworks/homework2) | Rendering a wireframe cube with a pinhole camera; keyboard camera movement |

### In-class activities

| # | Activity | Concepts |
|:-:|---|---|
| 1 | [**Practice Line Drawing**](activities/activity1) | Pixelated line rasterization, handling steep slopes and reversed endpoints |
| 2 | [**WebGL Cubes**](activities/activity2/webgl-cubes-v3) | WebGL cubes starter activity |
| 3 | [**Camera Move**](activities/activity3/camera-move) | Moving the camera in WebGL |
| 4 | [**Standalone Ray Tracer (bonus)**](activities/activity4) | Ray-sphere, ray-plane and ray-triangle intersection, shadow rays, mirror reflections in a fragment shader |

---

## Running the code

Everything runs in the browser — no build step.

```bash
git clone https://github.com/munozsophia/computer-graphics-munozsa.git
cd computer-graphics-munozsa

# serve the repo locally, then open the page you want in the browser
python3 -m http.server 8000
```

| Open | Page |
|---|---|
| `http://localhost:8000/projects/project1/` | Project 1 Minigame |
| `http://localhost:8000/projects/project2/` | Project 2 Cube World |
| `http://localhost:8000/projects/project3/` | Project 3 Blink City |
| `http://localhost:8000/homeworks/homework2/first-algo-munozsa.html` | Homework 2 Cube |
| `http://localhost:8000/activities/activity1/psuedopixel-line-drawing-munozsa.html` | Activity 1 Lines |
| `http://localhost:8000/activities/activity4/` | Activity 4 Ray Tracer |

The WebGL activities and Project 2 load shaders and image files, so they need to be opened
through the local server above (not by double-clicking the HTML file). Each WebGL folder may
also include its own `package.json`; check that folder's README if it has one.

---

## Repository structure

```text
computer-graphics-munozsa/
├── README.md
├── projects/
│   ├── project1/      # Pinhole Camera, Rasterized Display (canvas)
│   ├── project2/      # Cube World: Mission Control (WebGL2)
│   └── project3/      # Graphics-BLINK: Blink City (WebGL2)
├── homeworks/
│   └── homework2/     # First Rendering Algorithm
└── activities/
    ├── activity1/     # Practice Line Drawing
    ├── activity2/     # WebGL Cubes (webgl-cubes-v3)
    ├── activity3/     # Camera Move (camera-move)
    └── activity4/     # Standalone Ray Tracer (bonus)
```

Each folder has its own README covering goals, process, implementation and results.

---

<sub>Repository: [github.com/munozsophia/computer-graphics-munozsa](https://github.com/munozsophia/computer-graphics-munozsa)</sub>