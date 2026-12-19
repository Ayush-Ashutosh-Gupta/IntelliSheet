# IntelliSheet

IntelliSheet is a complete study workspace for students. It turns any syllabus, topic or chapter into clear notes, formula sheets, practice questions, mock tests and revision tools. It also includes two interactive 3D playgrounds for physics and atomic structure.

Every AI feature in the app runs through one engine called **IntelliSheet-AI**. The app handles streaming replies, automatic retries and provider failover behind the scenes, so users only see a simple loading state, clear results or a clear error with a retry button.

## Who it is for

- School students preparing for board exams.
- College and university students working through semesters, branches and specialisations.
- Competitive exam candidates revising formulas, concepts and practice sets.
- Teachers and tutors who want ready study material for a course or chapter.
- Self-learners who want a structured path from syllabus to revision.

## Key features

### AI study notes

- Generate structured notes for any topic, chapter or full subject.
- Choose the detail level and learning style that fits the student.
- Competitive notes focus on exam patterns, key facts and common traps.
- Notes render clean Markdown, tables, code blocks, math and chemical formulas.
- Formula sheets collect the important formulas and definitions for quick revision.

### Practice, tests and solutions

- Build mock tests with the question types and difficulty you need.
- Practice mode gives instant feedback and explanations for each answer.
- Solutions show full worked steps for generated questions.
- Every generated test or practice set can be saved to History.

### Focus tools

- **Flashcards** for fast recall and spaced revision.
- **Summariser** to turn long material into short revision notes.
- **Video finder** to find relevant learning videos for a topic.
- **Researcher** for deeper, structured topic briefs.
- **Calculator AI** for step-by-step math and science calculations.

### Universal syllabus finder

IntelliSheet does not limit users to a fixed list of boards or universities.

1. Enter what you study: board, university, exam, degree, branch, semester or year.
2. The app searches the web for official syllabus pages for that institute and course.
3. It filters for official domains and reads the real pages, including PDF documents.
4. It builds the subject and chapter list from the content of those pages.
5. It shows the source links it used, so every topic can be checked at the source.

If no official syllabus can be found online, the app falls back to a generated syllabus clearly marked as **General outline**. The outline note tells the user to confirm the exact syllabus on their official board or university website. Old preset boards and courses stay available as quick examples, but any board, university, course or exam can be entered.

### Physics Playground

A hands-on lab with 30 experiments, each with real controls, live readouts and 3D or 2D visuals:

lever, pendulum, thermodynamics, pulley, inclined plane, buoyancy, reflection and refraction, shadow and eclipse, magnet and iron, ballistics, orbital motion, oscillator, collisions, string waves, wave optics, fluid dynamics, electrostatics, RLC circuits, Doppler effect, RC circuits, photoelectric effect, Lorentz force, black hole lensing, Coriolis deflection, nuclear decay, heat conduction, Michelson interferometer, quantum well, cyclotron and gyroscope.

- Adjust real parameters such as mass, length, gravity, damping, temperature and voltage.
- Controls persist per experiment and become a bottom sheet on small screens.
- The canvas refits on resize, rotation and keyboard changes.
- Render loops pause when the tab is hidden.

### Atomic Playground

- Single-atom view with a shaded nucleus and correct electron shells.
- Quantum cloud view for orbital shapes.
- Molecule view with bonds and element labels.
- Element picker, guided tour and build mode.

### History and personalisation

- Saved notes, tests, formula sheets and study material grouped by topic.
- Settings for profile, appearance and AI preferences.
- Light and dark theme.
- Phone-first layout with touch-friendly controls.

## The IntelliSheet-AI engine

The app presents one AI identity to users: **IntelliSheet-AI**. Provider and model names are never shown in the interface.

- **Streaming replies:** requests read streamed output as it arrives. A slow start or a long reply no longer causes a premature timeout.
- **Stall detection:** if a step stops sending data, it is treated as stalled and the next step is tried.
- **Automatic failover:** a request tries the configured steps in a fixed order and uses the first good answer.
- **Retry on failure:** short network errors, busy replies, bad replies and empty answers are retried automatically. JSON generators retry the whole generation and validate the result.
- **Clear loading and error states:** users see what is happening during a request. If all steps fail, one short message appears with a **Try again** action.
- **Server-side keys:** an optional pooled-key server step is available. Keys stay on the server and never reach the browser. If it is not configured, that step is skipped quietly.
- **Fair use:** a per-device counter limits requests per minute and per day so shared capacity stays available for everyone.

## Tech stack

| Layer | Technology |
| --- | --- |
| Front end | React 19, TypeScript 5.8, Vite 6 |
| Styling | Tailwind CSS 4, custom glass UI |
| 3D and visuals | Three.js |
| Math and content | mathjs, KaTeX, marked, react-markdown |
| Motion | motion |
| Icons | lucide-react |
| Server | Express 4, tsx, dotenv |
| Bundling | Vite for the client, esbuild for the server |
| Quality | TypeScript strict type-check, physics and math test script |

## Project structure

```
IntelliSheet/
  index.html                  App shell and metadata
  server.ts                   Express server, API routes and Vite middleware
  worker-entry.js             Worker entry point for hosted deployment
  site-manifest.json          Deployment manifest
  vite.config.ts              Vite configuration
  tsconfig.json               TypeScript configuration
  package.json                Scripts and dependencies
  .env.example                Empty environment variable template
  scripts/
    test-physics-math.ts      Physics and math test suite
  src/
    main.tsx                  Browser entry point
    App.tsx                   Main app, module routing and AI generators
    providers.ts              IntelliSheet-AI engine with streaming and failover
    ai-server-core.ts         Optional server key pool
    syllabus.ts               Syllabus types, presets and helpers
    syllabus-web.ts           Universal online syllabus pipeline
    web-tools.ts              Server-side web search and page reader
    theme.ts                  Theme helpers
    index.css                 Global styles
    components/
      AISettings.tsx          AI preference controls
      AtomicPlayground.tsx    Atomic structure playground
      PhysicsPlayground.tsx   Physics experiments playground
      SyllabusStudio.tsx      Syllabus editor, sources and outline label
      TrackFields.tsx         Universal course and institute form
      MarkdownRenderer.tsx    Markdown, math and credits renderer
      ErrorBoundary.tsx       App error boundary
    lib/
      three-cleanup.ts        Three.js cleanup helpers
      use-container-size.ts   Responsive canvas sizing
      use-page-visible.ts     Tab visibility hook
    data/
      elements118.ts          Element data for the Atomic Playground
  LICENSE
```

## Getting started

### Prerequisites

- Node.js 20 or newer
- npm

### Install

```sh
npm install
```

### Environment variables

The app works without any keys. The optional server step adds pooled capacity for AI requests. Copy the template and fill only the values you need:

```sh
cp .env.example .env
```

The template lists empty fields for:

- Up to five numbered pooled keys for the optional server step.
- A comma-separated pooled keys field for the same step.
- An optional model override for that step.

Rules for keys:

- Keep all values empty in `.env.example`.
- Put real values only in your local `.env` or in the hosting dashboard.
- Never commit `.env` and never paste real keys into the README, source files or the browser.
- Empty fields are skipped quietly. The server reads keys only from the server environment.
- `.env` is listed in `.gitignore`, so local values stay out of version control.

### Run locally

```sh
npm run dev
```

This starts the Express server with Vite middleware on port `3000`. Open `http://localhost:3000`.

## Building and running in production

Build the client:

```sh
npm run build
```

Build the server bundle:

```sh
npm run build:server
```

Run the production server from the bundled output:

```sh
NODE_ENV=production npm start
```

In production mode the server serves the built client from `dist/` and provides the API routes. Set environment variables in the hosting dashboard before deploying. The worker entry point is `worker-entry.js` and the deployment manifest is `site-manifest.json`.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Express dev server with tsx and Vite middleware |
| `npm run build` | Build the client with Vite into `dist/` |
| `npm run build:server` | Bundle the server into `dist/server.cjs` with esbuild |
| `npm start` | Run the built server from `dist/server.cjs` |
| `npm run preview` | Preview the built client with Vite |
| `npm run clean` | Remove the `dist` folder |
| `npm run lint` | Type-check the whole project with `tsc --noEmit` |

## Testing

Run the type-check:

```sh
npm run lint
```

Run the physics and math test suite:

```sh
npx tsx scripts/test-physics-math.ts
```

Build both targets as a final check:

```sh
npm run build
npm run build:server
```

A healthy run exits with code `0` and ends with `ALL MATH TESTS PASSED`.

## Performance and accessibility

- The 3D scenes cap device pixel ratio, reuse one animation loop and pause when the tab is hidden.
- Geometry segment counts are kept low and trails are short.
- 2D canvases cache static backgrounds and grids.
- Touch targets are at least 44 by 44 pixels and controls adapt to small screens.
- Controls never trap page scroll, and a first-open hint can be dismissed.

## Credits

AAG Studios - AAG AI Maniac Builder

See [LICENSE](LICENSE) for the licence terms.
