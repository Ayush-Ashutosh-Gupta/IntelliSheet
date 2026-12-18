# IntelliSheet

> A focused study companion that turns a syllabus into structured notes, practice and tests, with two interactive playgrounds.

IntelliSheet is a web app built for students. It matches a syllabus to a level, institute, country and board, then builds structured study notes, formula sheets, practice questions and mock tests. It also includes a Physics Playground with 30 experiments and an Atomic Playground with nucleus, shell and quantum-cloud views. Everything is powered by a single AI engine that the user only ever sees as **IntelliSheet-AI**.

## Features

- **AI study notes** - structured notes and chapter summaries generated from a topic or a syllabus.
- **Universal syllabus finder** - enter any board, university, course, degree, branch, semester or exam; the app searches the web for official syllabus pages, reads the real pages, builds the topics and shows the source links it used. If nothing is found online, it falls back to a clearly marked general outline. Preset boards and universities are offered as quick examples.
- **Tests and practice** - mock test generation, practice sessions with instant feedback, and solutions.
- **Formula sheets** - quick revision sheets per chapter.
- **Physics Playground** - 30 interactive experiments: lever, pendulum, thermodynamics, pulley, inclined plane, buoyancy, reflection and refraction, shadow and eclipse, magnet and iron, ballistics, orbital motion, oscillator, collisions, string waves, wave optics, fluid dynamics, electrostatics, RLC circuits, Doppler effect, RC circuits, photoelectric effect, Lorentz force, black hole lensing, Coriolis deflection, nuclear decay, heat conduction, Michelson interferometer, quantum well, cyclotron, and gyroscope.
- **Atomic Playground** - single-atom view with a shaded nucleus and electron shells, a quantum cloud view, and a multi-atom molecule view with bonds and element labels.
- **Focus tools** - flashcards, a summariser, a video finder, a calculator, and a researcher.
- **History** - saved notes, tests and material, grouped by topic.
- **Settings** - AI settings, profile and theme (light and dark).

## Tech stack

| Layer | Tools |
| --- | --- |
| Front end | React 19, TypeScript 5.8, Vite 6 |
| Styling | Tailwind CSS 4 |
| 3D scenes | Three.js |
| Math and content | mathjs, KaTeX, marked, react-markdown |
| Motion | motion (Framer Motion) |
| Icons | lucide-react |
| Server | Express 4, tsx, esbuild |
| Build | Vite build plus esbuild bundle for the server |

## Project structure

```
IntelliSheet/
  src/
    App.tsx                 Main app and module routing
    main.tsx                Entry point
    providers.ts            AI engine wrapper (IntelliSheet-AI)
    ai-server-core.ts       Pooled key logic for the server step
    syllabus-web.ts         Universal online syllabus finder
    web-tools.ts            Server-side web search and page reader
    components/
      PhysicsPlayground.tsx
      AtomicPlayground.tsx
      SyllabusStudio.tsx
      AISettings.tsx
      ...
    lib/                    Sizing, visibility and cleanup helpers
    data/                   Element data
  server.ts                 Express server and API route
  worker-entry.js           Cloud worker entry point
  site-manifest.json        Deploy manifest
  vite.config.ts
  package.json
  LICENSE
```

## Getting started

1. Install dependencies.

   ```sh
   npm install
   ```

2. Create a `.env` file in the project root. Set the variables by name only:

   - `UNOROUTER_KEYS` - comma-separated list of pooled keys for the server step.
   - `UnoRouter_1` ... `UnoRouter_5` - optional numbered keys for the same step (tried in order).
   - `UNOROUTER_MODEL` - optional model name override for that step.

   Keys stay on the server. They never reach the browser.

3. Run the dev server.

   ```sh
   npm run dev
   ```

   The app opens on the local dev port.

4. Build for production.

   ```sh
   npm run build
   ```

5. Preview the production build.

   ```sh
   npm run preview
   ```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with tsx |
| `npm run build` | Build the client with Vite and bundle the server with esbuild |
| `npm run start` | Run the built server from `dist/server.cjs` |
| `npm run preview` | Preview the built client |
| `npm run clean` | Remove the `dist` folder |
| `npm run lint` | Type-check with `tsc --noEmit` |

## How the AI routing works

The app uses one engine called **IntelliSheet-AI**. The user never sees a provider or model name. Underneath, a request tries four steps in order, and the first answer wins:

1. A keyless browser-direct service (the user's own per-device limit).
2. A keyless browser-direct gateway.
3. The server, with pooled keys.
4. A keyless browser-direct service that is slower, so it comes last.

Each step retries once on a stall, timeout, network error, busy reply or empty answer before the chain moves on. Server keys are read from the server environment only. If a variable is empty, that step is skipped quietly. If every step fails, the user sees one short message with a retry button.

A per-device fair-use counter limits requests per minute and per day, so one user cannot use up the shared pool for everyone else.

## Performance notes

- The canvas fills the viewport and refits on resize, rotation and keyboard open.
- The 3D scenes cap the device pixel ratio at 1, use one animation loop, and pause when the tab is hidden.
- Shadow maps are off in the orbital scene; geometry is kept low (star 4 by 3, satellite 6 by 4, moon 5 by 3, ring 16 segments).
- Trails are short (10 and 8 points) and sub-steps are capped at 2.
- Touch targets are at least 44 by 44 pixels. Controls become a bottom sheet on small screens.
- No new heavy libraries were added.

## Touch controls

The app is phone-first. Drag, pinch and pan work without scroll traps. The controls panel becomes a bottom sheet on small screens. A first-open hint appears once per playground and can be dismissed.

## Deployment

The build output goes to `dist/`. The worker entry point is `worker-entry.js` and the manifest is `site-manifest.json`. Assets are served from `dist/` as a single-page app. Set the server environment variables in the hosting dashboard before deploying.

## Credits

AAG Studios - AAG AI Maniac Builder

See the [LICENSE](LICENSE) file for terms.
