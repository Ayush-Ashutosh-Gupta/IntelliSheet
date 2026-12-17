import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { disposeObject3D, releaseRenderer } from '../lib/three-cleanup';
import { usePageVisible } from '../lib/use-page-visible';
import { useIsCompact } from '../lib/use-container-size';
import {
  ArrowLeft, Play, Pause, RotateCcw, StepForward, BarChart2, X, Zap, Target,
  Repeat, Compass, Activity, CircleDot, Waves, Droplet, Thermometer, Radio,
  Sun, Maximize2, ZoomIn, ZoomOut, RefreshCw, Box, Layers, Search, Flame,
  Plus, Trash2, SlidersHorizontal, Info, Scale, Anchor, ArrowUpRight, Magnet,
  Lightbulb, Battery, Cpu, Orbit, Atom, Sparkles, ZapOff, RadioReceiver,
  Eye, Minimize2, Settings2, ChevronDown, ChevronUp
} from 'lucide-react';

function cn(...inputs: (string | boolean | undefined | null)[]) {
  return inputs.filter(Boolean).join(' ');
}

const MathEq: React.FC<{ tex: string; block?: boolean }> = ({ tex, block = false }) => {
  const html = useMemo(() => {
    try { return katex.renderToString(tex, { displayMode: block, throwOnError: false }); }
    catch { return tex; }
  }, [tex, block]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
};

export type PhysicsMode =
  | 'lever' | 'ballistics' | 'orbital' | 'gyroscope' | 'pendulum'
  | 'spring' | 'inclined_plane' | 'pulley' | 'wave_string' | 'collision';

export type GradeLevel = 'all' | 'elem' | 'hs' | 'pg';
export type CategoryFilter = 'all' | 'mechanics' | 'optics' | 'waves' | 'em' | 'thermal' | 'quantum';

interface PhysicsPlaygroundProps { onClose?: () => void; onSwitchPlayground?: (target: 'atomic' | 'physics') => void; theme?: 'dark' | 'light'; }

const formatNum = (v: number, step: number) => {
  const decimals = step.toString().split('.')[1]?.length || 0;
  return Number(v.toFixed(decimals)).toString();
};

const CSlider: React.FC<{ label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }> = ({ label, value, min, max, step = 1, unit, onChange }) => {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const decimals = step.toString().split('.')[1]?.length || 0;
  const stepValue = (dir: -1 | 1) => clamp(Number((value + dir * step).toFixed(decimals)));
  const [draft, setDraft] = useState(formatNum(value, step));
  useEffect(() => { setDraft(formatNum(value, step)); }, [value, step]);
  const commit = () => {
    const v = Number(draft);
    if (Number.isFinite(v)) onChange(clamp(Number(v.toFixed(decimals))));
    else setDraft(formatNum(value, step));
  };
  return (
    <div className="py-2">
      <label className="text-slate-200 font-semibold flex justify-between text-xs">
        <span>{label}</span>
        <span className="text-cyan-300 font-mono tabular-nums">{formatNum(value, step)} {unit}</span>
      </label>
      <div className="flex items-center gap-2 mt-2">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(stepValue(-1))}
          className="w-11 h-11 shrink-0 rounded-xl border border-slate-600 bg-slate-900 text-cyan-300 font-bold transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60">-</button>
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 accent-cyan-500 h-2 touch-pan-y" aria-label={label} />
        <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(stepValue(1))}
          className="w-11 h-11 shrink-0 rounded-xl border border-slate-600 bg-slate-900 text-cyan-300 font-bold transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60">+</button>
      </div>
      <input type="number" min={min} max={max} step={step} value={draft}
        onChange={(e) => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
        className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
        aria-label={`${label} value`} />
    </div>
  );
};

const CToggle: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, value, onChange }) => (
  <button type="button" onClick={() => onChange(!value)}
    className={`w-full py-3 rounded-xl font-bold border text-xs transition min-h-[44px] active:scale-95 ${value ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50' : 'bg-slate-900 text-slate-400 border-slate-700'}`}>
    {label}: {value ? 'On' : 'Off'}
  </button>
);

const CSelect: React.FC<{ label: string; value: any; options: { v: any; l: string }[]; onChange: (v: any) => void }> = ({ label, value, options, onChange }) => (
  <div>
    <label className="text-slate-200 font-semibold text-xs block mb-2">{label}</label>
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <button type="button" key={o.l} onClick={() => onChange(o.v)}
          className={`py-3 rounded-xl font-bold border text-xs transition min-h-[44px] active:scale-95 ${value === o.v ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-900 text-slate-400 border-slate-700'}`}>
          {o.l}
        </button>
      ))}
    </div>
  </div>
);

const modeList: { id: PhysicsMode; name: string; grade: GradeLevel; category: CategoryFilter; icon: any }[] = [
  { id: 'lever', name: 'Lever', grade: 'elem', category: 'mechanics', icon: Scale },
  { id: 'pulley', name: 'Pulley', grade: 'elem', category: 'mechanics', icon: Anchor },
  { id: 'inclined_plane', name: 'Inclined Plane', grade: 'elem', category: 'mechanics', icon: ArrowUpRight },
  { id: 'ballistics', name: 'Ballistics', grade: 'hs', category: 'mechanics', icon: Target },
  { id: 'pendulum', name: 'Pendulum', grade: 'hs', category: 'mechanics', icon: Repeat },
  { id: 'spring', name: 'Spring (Mass)', grade: 'hs', category: 'mechanics', icon: Activity },
  { id: 'wave_string', name: 'Wave on String', grade: 'hs', category: 'waves', icon: Waves },
  { id: 'collision', name: 'Collisions', grade: 'hs', category: 'mechanics', icon: Zap },
  { id: 'orbital', name: 'Orbital Motion', grade: 'hs', category: 'mechanics', icon: Orbit },
  { id: 'gyroscope', name: 'Gyroscope', grade: 'pg', category: 'mechanics', icon: RotateCcw },
];

export const PhysicsPlayground: React.FC<PhysicsPlaygroundProps> = ({ onClose, onSwitchPlayground, theme = 'dark' }) => {
  const pageVisible = usePageVisible();
  const isCompact = useIsCompact();
  const [isBooting, setIsBooting] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setIsBooting(false), 500); return () => window.clearTimeout(t); }, []);

  const [activeMode, setActiveMode] = useState<PhysicsMode>('ballistics');
  const [sidebarTab, setSidebarTab] = useState<'simulations' | 'controls'>('simulations');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<GradeLevel>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1.0);
  const [showVectors, setShowVectors] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [cameraView, setCameraView] = useState<'orbit' | 'top' | 'side'>('orbit');

  // ---- Lever ----
  const [levEffortDist, setLevEffortDist] = useState(2.5);
  const [levLoadDist, setLevLoadDist] = useState(1.2);
  const [levLoadMass, setLevLoadMass] = useState(50);
  const [levEffortForce, setLevEffortForce] = useState(250);
  // ---- Pulley ----
  const [pulCount, setPulCount] = useState<1|2|3|4>(2);
  const [pulLoadMass, setPulLoadMass] = useState(40);
  // ---- Inclined plane ----
  const [incAngle, setIncAngle] = useState(30);
  const [incMass, setIncMass] = useState(10);
  const [incFriction, setIncFriction] = useState(0.15);
  // ---- Ballistics ----
  const [balVelocity, setBalVelocity] = useState(50);
  const [balAngle, setBalAngle] = useState(45);
  const [balAzimuth, setBalAzimuth] = useState(0);
  const [balHeight, setBalHeight] = useState(2);
  const [balMass, setBalMass] = useState(2.0);
  const [balGravity, setBalGravity] = useState(9.81);
  const [balAirResist, setBalAirResist] = useState(true);
  const [balDragCoeff, setBalDragCoeff] = useState(0.47);
  const [balAirDensity, setBalAirDensity] = useState(1.225);
  const [balRadius, setBalRadius] = useState(0.15);
  // ---- Pendulum ----
  const [penLength1, setPenLength1] = useState(3.0);
  const [penMass1, setPenMass1] = useState(2.5);
  const [penAngle1, setPenAngle1] = useState(30);
  const [penDamping, setPenDamping] = useState(0.02);
  // ---- Orbital ----
  const [orbG, setOrbG] = useState(10);
  const [orbCentralMass, setOrbCentralMass] = useState(3500);
  const [orbSatRadius, setOrbSatRadius] = useState(30);
  const [orbSatVelocity, setOrbSatVelocity] = useState(34);
  const [orbSatMass, setOrbSatMass] = useState(1);
  const [orbAddMoon, setOrbAddMoon] = useState(true);
  // ---- Spring ----
  const [oscMass, setOscMass] = useState(2.0);
  const [oscSpringK, setOscSpringK] = useState(20.0);
  const [oscDampingC, setOscDampingC] = useState(0.2);
  const [oscInitialX, setOscInitialX] = useState(3.0);
  // ---- Wave ----
  const [strFreq, setStrFreq] = useState(2.5);
  const [strAmplitude, setStrAmplitude] = useState(35);
  const [strTension, setStrTension] = useState(60);
  // ---- Collision ----
  const [colMass1, setColMass1] = useState(2.0);
  const [colMass2, setColMass2] = useState(3.0);
  const [colVel1, setColVel1] = useState(8.0);
  const [colVel2, setColVel2] = useState(-4.0);
  const [colRestitution, setColRestitution] = useState(0.9);
  // ---- Gyroscope ----
  const [gyroSpinRate, setGyroSpinRate] = useState(180);
  const [gyroMass, setGyroMass] = useState(1.5);
  const [gyroTilt, setGyroTilt] = useState(0.42);

  const filteredModes = modeList.filter(m => {
    if (gradeFilter !== 'all' && m.grade !== gradeFilter) return false;
    if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
    if (searchQuery && !m.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  // ---- Telemetry ----
  const [telemetry, setTelemetry] = useState({ time: 0, kineticE: 0, potentialE: 0, totalE: 0, posX: 0, posY: 0, posZ: 0, velMag: 0, accMag: 0, custom1Name: '', custom1Val: '', custom2Name: '', custom2Val: '', custom3Name: '', custom3Val: '' });

  // ---- 3D scene ----
  const canvasRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const animFrameId = useRef<number | null>(null);
  const pageVisibleRef = pageVisible;
  const modeRef = useRef(activeMode);
  useEffect(() => { modeRef.current = activeMode; }, [activeMode]);

  // Simulation state refs (mutable, not React state, for render loop)
  const sim = useRef<any>({});
  const objectsRef = useRef<Record<string, THREE.Object3D>>({});
  const trailRef = useRef<THREE.Line | null>(null);
  const trailPointsRef = useRef<THREE.Vector3[]>([]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const el = canvasRef.current;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    const isLight = theme === 'light';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isLight ? 0xeef3f8 : 0x070b12);
    scene.fog = new THREE.FogExp2(isLight ? 0xeef3f8 : 0x070b12, 0.012);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 500);
    camera.position.set(24, 18, 24);
    camera.lookAt(0, 2, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 1024 ? 1 : 1.25));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = isLight ? 0.6 : 0.75;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xffffff, isLight ? 0xdfe9f2 : 0x1a2739, 0.5));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(20, 30, 16);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -40; key.shadow.camera.right = 40;
    key.shadow.camera.top = 40; key.shadow.camera.bottom = -40;
    key.shadow.camera.near = 5; key.shadow.camera.far = 80;
    key.shadow.bias = -0.0003;
    scene.add(key);
    const rimLight = new THREE.DirectionalLight(isLight ? 0x7dd3fc : 0x38bdf8, 1.2);
    rimLight.position.set(-22, 14, -18);
    scene.add(rimLight);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-14, 8, 22);
    scene.add(fill);

    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: isLight ? 0.18 : 0.34 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
    const grid = new THREE.GridHelper(120, 40, isLight ? 0x9db8cc : 0x41648a, isLight ? 0xb9cfe0 : 0x24384e);
    const gm = grid.material as THREE.LineBasicMaterial;
    gm.transparent = true; gm.opacity = isLight ? 0.3 : 0.45;
    grid.position.y = 0.02;
    scene.add(grid);

    // Helper builders
    const matMetal = () => new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9, clearcoat: 0.6 });
    const matSteel = () => new THREE.MeshPhysicalMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.85 });
    const matWood = () => new THREE.MeshPhysicalMaterial({ color: 0xb45309, roughness: 0.6, metalness: 0.05 });
    const matGlass = () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05, clearcoat: 1, transmission: 0.9, thickness: 0.5 });
    const matGlow = (c: number) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.2, clearcoat: 0.7 });
    const mkMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], opts: { cast?: boolean; receive?: boolean; rot?: [number, number, number] } = {}) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      if (opts.rot) m.rotation.set(...opts.rot);
      if (opts.cast !== false) m.castShadow = true;
      if (opts.receive) m.receiveShadow = true;
      return m;
    };

    // ---- Build all experiment groups (hidden except active) ----
    const groups: Record<string, THREE.Group> = {};
    const makeGroup = (name: string) => { const g = new THREE.Group(); g.visible = false; scene.add(g); groups[name] = g; return g; };

    // LEVER
    {
      const g = makeGroup('lever');
      const base = mkMesh(new THREE.BoxGeometry(6, 0.6, 4), matSteel(), [0, 0.3, 0]);
      g.add(base);
      const fulcrum = mkMesh(new THREE.CylinderGeometry(0.35, 0.5, 1.2, 24), matMetal(), [0, 0.9, 0]);
      g.add(fulcrum);
      const beam = mkMesh(new THREE.BoxGeometry(12, 0.25, 0.6), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.15, clearcoat: 0.7, emissive: 0xf59e0b, emissiveIntensity: 0.08 }), [0, 1.6, 0]);
      beam.name = 'beam'; g.add(beam);
      const loadBlock = mkMesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.2, metalness: 0.1, clearcoat: 0.8, emissive: 0xb91c1c, emissiveIntensity: 0.15 }), [-2.5, 2.4, 0]);
      loadBlock.name = 'load'; g.add(loadBlock);
      const handle = mkMesh(new THREE.CylinderGeometry(0.15, 0.15, 2.0, 16), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.4, clearcoat: 0.7 }), [3.5, 2.6, 0], { rot: [0, 0, Math.PI / 2] });
      handle.name = 'handle'; g.add(handle);
      for (let i = 0; i < 4; i++) {
        const screw = mkMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12), matMetal(), [-2.5 + i * 1.6, 0.65, 1.8]);
        g.add(screw);
      }
      const glass = mkMesh(new THREE.BoxGeometry(12.5, 3, 4.5), matGlass(), [0, 1.6, 0]);
      g.add(glass);
      objectsRef.current.leverBeam = beam;
      objectsRef.current.leverLoad = loadBlock;
      objectsRef.current.leverHandle = handle;
    }

    // BALLISTICS
    {
      const g = makeGroup('ballistics');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = mkMesh(new THREE.CylinderGeometry(0.08, 0.12, 4.5, 12), matSteel(), [Math.cos(a) * 1.6, 2.25, Math.sin(a) * 1.6]);
        leg.rotation.x = Math.cos(a) * 0.15;
        leg.rotation.z = -Math.sin(a) * 0.15;
        g.add(leg);
      }
      const plate = mkMesh(new THREE.CylinderGeometry(2.2, 2.4, 0.25, 32), matSteel(), [0, 0.12, 0]);
      g.add(plate);
      const body = mkMesh(new THREE.CylinderGeometry(0.35, 0.45, 2.0, 24), matMetal(), [0, 1.1, 0]);
      g.add(body);
      const barrel = mkMesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 24), matMetal(), [0, 3.1, 0]);
      barrel.name = 'barrel'; g.add(barrel);
      const muzzle = mkMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 24), new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 }), [0, 4.9, 0]);
      g.add(muzzle);
      const sight = mkMesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 }), [0, 5.2, 0.25]);
      g.add(sight);
      const proj = mkMesh(new THREE.SphereGeometry(0.22, 24, 18), matGlow(0x38bdf8), [0, 5.0, 0]);
      proj.name = 'projectile'; g.add(proj);
      // Target
      const target = mkMesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 24), new THREE.MeshPhysicalMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.3 }), [20, 0.05, 0]);
      target.name = 'target'; g.add(target);
      objectsRef.current.ballisticsProjectile = proj;
      objectsRef.current.ballisticsTarget = target;
      objectsRef.current.ballisticsBarrel = barrel;
    }

    // ORBITAL
    {
      const g = makeGroup('orbital');
      const star = mkMesh(new THREE.SphereGeometry(4, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.3 }), [0, 0, 0]);
      star.name = 'star'; g.add(star);
      const corona = mkMesh(new THREE.SphereGeometry(5.2, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 0, 0]);
      g.add(corona);
      const sat = mkMesh(new THREE.SphereGeometry(1.1, 24, 18), matGlow(0x38bdf8), [30, 0, 0]);
      sat.name = 'satellite'; g.add(sat);
      const panel = mkMesh(new THREE.BoxGeometry(2.4, 0.05, 1.0), matMetal(), [30, 0, 0]);
      panel.name = 'panel'; g.add(panel);
      const moon = mkMesh(new THREE.SphereGeometry(0.6, 20, 16), new THREE.MeshPhysicalMaterial({ color: 0xb6c2d4, roughness: 0.5, metalness: 0.3 }), [35, 0, 0]);
      moon.name = 'moon'; g.add(moon);
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(a) * 30, 0, Math.sin(a) * 30)); }
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 1.2, gapSize: 0.6, transparent: true, opacity: 0.6 }));
      ring.computeLineDistances();
      ring.name = 'ring'; g.add(ring);
      objectsRef.current.orbStar = star;
      objectsRef.current.orbSat = sat;
      objectsRef.current.orbPanel = panel;
      objectsRef.current.orbMoon = moon;
      objectsRef.current.orbRing = ring;
    }

    // GYROSCOPE
    {
      const g = makeGroup('gyroscope');
      const gBase = mkMesh(new THREE.CylinderGeometry(2.0, 2.3, 0.4, 48), matSteel(), [0, 0.2, 0]);
      g.add(gBase);
      const gPole = mkMesh(new THREE.CylinderGeometry(0.15, 0.15, 5.0, 24), matMetal(), [0, 2.7, 0]);
      g.add(gPole);
      const gTop = mkMesh(new THREE.SphereGeometry(0.35, 24, 18), matGlow(0xfbbf24), [0, 5.2, 0]);
      g.add(gTop);
      const precGroup = new THREE.Group(); precGroup.position.y = 5.2; g.add(precGroup);
      const tiltGroup = new THREE.Group(); tiltGroup.rotation.z = gyroTilt; precGroup.add(tiltGroup);
      const spinGroup = new THREE.Group(); tiltGroup.add(spinGroup);
      const disc = mkMesh(new THREE.CylinderGeometry(2.6, 2.6, 0.3, 64), new THREE.MeshPhysicalMaterial({ color: 0xa855f7, roughness: 0.2, metalness: 0.15, clearcoat: 0.7, emissive: 0x7c3aed, emissiveIntensity: 0.15 }), [0, 0, 0]);
      disc.rotation.x = Math.PI / 2; spinGroup.add(disc);
      const rimMesh = mkMesh(new THREE.TorusGeometry(2.6, 0.1, 16, 96), matMetal(), [0, 0, 0]);
      rimMesh.rotation.x = Math.PI / 2; spinGroup.add(rimMesh);
      for (let i = 0; i < 4; i++) {
        const spoke = mkMesh(new THREE.BoxGeometry(5.0, 0.12, 0.15), matMetal(), [0, 0, 0], { rot: [0, (i * Math.PI) / 4, 0] });
        spinGroup.add(spoke);
      }
      const hub = mkMesh(new THREE.SphereGeometry(0.4, 24, 18), matMetal(), [0, 0, 0]);
      spinGroup.add(hub);
      const knob = mkMesh(new THREE.SphereGeometry(0.28, 24, 18), matGlow(0xfbbf24), [2.6, 0.25, 0]);
      spinGroup.add(knob);
      objectsRef.current.gyroPrec = precGroup;
      objectsRef.current.gyroTilt = tiltGroup;
      objectsRef.current.gyroSpin = spinGroup;
      objectsRef.current.gyroDisc = disc;
    }

    // PENDULUM
    {
      const g = makeGroup('pendulum');
      const stand = mkMesh(new THREE.BoxGeometry(0.3, 6, 0.3), matSteel(), [0, 3, 0]);
      g.add(stand);
      const base = mkMesh(new THREE.BoxGeometry(4, 0.3, 2), matSteel(), [0, 0, 0]);
      g.add(base);
      const pivot = mkMesh(new THREE.SphereGeometry(0.25, 16, 12), matMetal(), [0, 6, 0]);
      g.add(pivot);
      const rod = mkMesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 12), matMetal(), [0, 5, 0]);
      rod.name = 'rod'; g.add(rod);
      const bob = mkMesh(new THREE.SphereGeometry(0.6, 24, 18), matGlow(0xef4444), [0, 4, 0]);
      bob.name = 'bob'; g.add(bob);
      objectsRef.current.penRod = rod;
      objectsRef.current.penBob = bob;
    }

    // SPRING
    {
      const g = makeGroup('spring');
      const wall = mkMesh(new THREE.BoxGeometry(0.5, 4, 3), matSteel(), [-8, 2, 0]);
      g.add(wall);
      const mass = mkMesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), matGlow(0x38bdf8), [2, 1.5, 0]);
      mass.name = 'mass'; g.add(mass);
      const spring = mkMesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 16), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 }), [-3, 1.5, 0], { rot: [0, 0, Math.PI / 2] });
      spring.name = 'spring'; g.add(spring);
      objectsRef.current.springMass = mass;
      objectsRef.current.springSpring = spring;
    }

    // INCLINED PLANE
    {
      const g = makeGroup('inclined_plane');
      const plane = mkMesh(new THREE.BoxGeometry(8, 0.4, 5), matWood(), [0, 0, 0]);
      plane.name = 'plane'; g.add(plane);
      const block = mkMesh(new THREE.BoxGeometry(1, 1, 1), matGlow(0xef4444), [0, 1.5, 0]);
      block.name = 'block'; g.add(block);
      objectsRef.current.incPlane = plane;
      objectsRef.current.incBlock = block;
    }

    // PULLEY
    {
      const g = makeGroup('pulley');
      const frame = mkMesh(new THREE.BoxGeometry(0.3, 6, 0.3), matSteel(), [0, 3, 0]);
      g.add(frame);
      const topBar = mkMesh(new THREE.BoxGeometry(6, 0.3, 0.3), matSteel(), [0, 6, 0]);
      g.add(topBar);
      const pulley = mkMesh(new THREE.TorusGeometry(0.8, 0.12, 16, 48), matMetal(), [0, 6, 0]);
      pulley.rotation.x = Math.PI / 2; g.add(pulley);
      const rope = mkMesh(new THREE.CylinderGeometry(0.05, 0.05, 4, 12), new THREE.MeshPhysicalMaterial({ color: 0xd97706, roughness: 0.6 }), [0, 4, 0]);
      rope.name = 'rope'; g.add(rope);
      const load = mkMesh(new THREE.BoxGeometry(1, 1, 1), matGlow(0xef4444), [0, 2, 0]);
      load.name = 'load'; g.add(load);
      objectsRef.current.pulleyLoad = load;
      objectsRef.current.pulleyRope = rope;
    }

    // WAVE STRING
    {
      const g = makeGroup('wave_string');
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 60; i++) pts.push(new THREE.Vector3(-10 + i * (20 / 60), 0, 0));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 }));
      line.name = 'wave'; g.add(line);
      // Supports
      for (let i = 0; i <= 4; i++) {
        const x = -10 + i * 5;
        const post = mkMesh(new THREE.CylinderGeometry(0.1, 0.1, 2, 12), matSteel(), [x, -1, 0]);
        g.add(post);
      }
      objectsRef.current.waveLine = line;
    }

    // COLLISION
    {
      const g = makeGroup('collision');
      const cart1 = mkMesh(new THREE.BoxGeometry(2, 1, 1.5), matGlow(0x38bdf8), [-8, 0.5, 0]);
      cart1.name = 'cart1'; g.add(cart1);
      const cart2 = mkMesh(new THREE.BoxGeometry(2, 1, 1.5), matGlow(0xef4444), [4, 0.5, 0]);
      cart2.name = 'cart2'; g.add(cart2);
      // wheels
      for (const c of [cart1, cart2]) {
        for (const z of [-0.6, 0.6]) {
          for (const x of [-0.7, 0.7]) {
            const w = mkMesh(new THREE.CylinderGeometry(0.25, 0.25, 0.15, 16), matMetal(), [0, -0.25, 0], { rot: [Math.PI / 2, 0, 0] });
            w.position.x = c.position.x + x; w.position.z = c.position.z + z;
            g.add(w);
          }
        }
      }
      objectsRef.current.colCart1 = cart1;
      objectsRef.current.colCart2 = cart2;
    }

    // Camera view presets
    const applyCameraView = (view: string) => {
      const cam = cameraRef.current;
      if (!cam) return;
      if (view === 'top') { cam.position.set(0, 40, 0.1); cam.lookAt(0, 0, 0); }
      else if (view === 'side') { cam.position.set(40, 5, 0); cam.lookAt(0, 2, 0); }
      else { cam.position.set(24, 18, 24); cam.lookAt(0, 2, 0); }
    };

    // Show active group
    const showGroup = (name: string) => {
      Object.keys(groups).forEach(k => { groups[k].visible = (k === name); });
    };

    // Reset sim state
    const resetSim = () => {
      sim.current = { t: 0, ballistics: null, pendulum: { theta: (penAngle1 * Math.PI) / 180, omega: 0 }, spring: { x: oscInitialX, v: 0 }, orbital: { angle: 0, moonAngle: 0 }, collision: { x1: -8, v1: colVel1, x2: 4, v2: colVel2, collided: false }, wave: { t: 0 } };
      trailPointsRef.current = [];
      if (trailRef.current) { scene.remove(trailRef.current); trailRef.current = null; }
    };
    resetSim();

    // Resize
    const handleResize = () => {
      if (!el || !rendererRef.current || !cameraRef.current) return;
      const w2 = el.clientWidth; const h2 = el.clientHeight;
      rendererRef.current.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 1024 ? 1 : 1.25));
      rendererRef.current.setSize(w2, h2);
      cameraRef.current.aspect = w2 / h2;
      cameraRef.current.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : undefined;
    if (ro) ro.observe(el);

    // Animation loop
    let lastTime = performance.now();
    const animate = (now: number) => {
      animFrameId.current = requestAnimationFrame(animate);
      if (!pageVisibleRef.current) { lastTime = now; return; }
      const dt = Math.min((now - lastTime) / 1000, 0.1) * (isPlaying ? simSpeed : 0);
      lastTime = now;
      const mode = modeRef.current;
      showGroup(mode);

      // Reset sim when mode changes
      if (sim.current.mode !== mode) {
        sim.current.mode = mode;
        resetSim();
      }

      // LEVER
      if (mode === 'lever') {
        const torqueLoad = levLoadMass * 9.81 * levLoadDist;
        const torqueEffort = levEffortForce * levEffortDist;
        const netTorque = torqueEffort - torqueLoad;
        const angle = Math.atan2(netTorque, 100) * 0.5;
        const beam = objectsRef.current.leverBeam as THREE.Mesh;
        if (beam) beam.rotation.z = angle;
        const load = objectsRef.current.leverLoad as THREE.Mesh;
        if (load) load.position.x = -levLoadDist;
        const handle = objectsRef.current.leverHandle as THREE.Mesh;
        if (handle) handle.position.x = levEffortDist;
        setTelemetry(t => ({ ...t, time: t.time + dt, kineticE: 0, potentialE: 0, totalE: 0, custom1Name: 'Torque load', custom1Val: torqueLoad.toFixed(1) + ' Nm', custom2Name: 'Torque effort', custom2Val: torqueEffort.toFixed(1) + ' Nm', custom3Name: 'Net torque', custom3Val: netTorque.toFixed(1) + ' Nm' }));
      }

      // BALLISTICS
      if (mode === 'ballistics') {
        if (!sim.current.ballistics) {
          const v0 = balVelocity;
          const ang = (balAngle * Math.PI) / 180;
          const az = (balAzimuth * Math.PI) / 180;
          sim.current.ballistics = { t: 0, x: 0, y: balHeight, z: 0, vx: v0 * Math.cos(ang) * Math.cos(az), vy: v0 * Math.sin(ang), vz: v0 * Math.cos(ang) * Math.sin(az), done: false, maxH: balHeight, range: 0 };
          trailPointsRef.current = [];
        }
        const b = sim.current.ballistics;
        if (!b.done && isPlaying) {
          const rho = balAirResist ? balAirDensity : 0;
          const area = Math.PI * balRadius * balRadius;
          const drag = 0.5 * rho * balDragCoeff * area;
          const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
          const ax = -(drag / balMass) * v * b.vx;
          const ay = -balGravity - (drag / balMass) * v * b.vy;
          const az = -(drag / balMass) * v * b.vz;
          b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
          b.t += dt;
          if (b.y > b.maxH) b.maxH = b.y;
          if (b.y <= 0 && b.t > 0.1) { b.done = true; b.range = Math.sqrt(b.x * b.x + b.z * b.z); }
          // trail
          trailPointsRef.current.push(new THREE.Vector3(b.x, Math.max(0, b.y), b.z));
          if (trailPointsRef.current.length > 200) trailPointsRef.current.shift();
        }
        const proj = objectsRef.current.ballisticsProjectile as THREE.Mesh;
        if (proj) { proj.position.set(b.x, Math.max(0.22, b.y), b.z); }
        // barrel angle
        const barrel = objectsRef.current.ballisticsBarrel as THREE.Mesh;
        if (barrel) {
          const ang = (balAngle * Math.PI) / 180;
          const az = (balAzimuth * Math.PI) / 180;
          barrel.rotation.x = -ang;
          barrel.rotation.y = az;
        }
        // trail line
        if (showTrails && trailPointsRef.current.length > 1) {
          if (trailRef.current) scene.remove(trailRef.current);
          const geo = new THREE.BufferGeometry().setFromPoints(trailPointsRef.current);
          trailRef.current = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 }));
          scene.add(trailRef.current);
        }
        setTelemetry(t => ({ ...t, time: b.t, posX: b.x, posY: b.y, posZ: b.z, velMag: Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz), accMag: balGravity, custom1Name: 'Range', custom1Val: b.range.toFixed(2) + ' m', custom2Name: 'Max height', custom2Val: b.maxH.toFixed(2) + ' m', custom3Name: 'Flight time', custom3Val: b.t.toFixed(2) + ' s' }));
      }

      // ORBITAL
      if (mode === 'orbital') {
        if (!sim.current.orbital) sim.current.orbital = { angle: 0, moonAngle: 0 };
        const o = sim.current.orbital;
        const omega = orbSatVelocity / Math.max(1, orbSatRadius);
        o.angle += omega * dt;
        o.moonAngle += (omega * 1.3) * dt;
        const sat = objectsRef.current.orbSat as THREE.Mesh;
        const panel = objectsRef.current.orbPanel as THREE.Mesh;
        const moon = objectsRef.current.orbMoon as THREE.Mesh;
        const x = Math.cos(o.angle) * orbSatRadius;
        const z = Math.sin(o.angle) * orbSatRadius;
        if (sat) sat.position.set(x, 0, z);
        if (panel) { panel.position.set(x, 0, z); panel.rotation.y = o.angle; }
        if (moon) { const mx = Math.cos(o.moonAngle) * (orbSatRadius + 5); const mz = Math.sin(o.moonAngle) * (orbSatRadius + 5); moon.position.set(mx, 0, mz); moon.visible = orbAddMoon; }
        // ring radius update
        const ring = objectsRef.current.orbRing as THREE.LineLoop;
        if (ring) {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * orbSatRadius, 0, Math.sin(a) * orbSatRadius)); }
          ring.geometry.setFromPoints(pts);
          ring.computeLineDistances();
        }
        const period = (2 * Math.PI * orbSatRadius) / Math.max(0.01, orbSatVelocity);
        const ke = 0.5 * orbSatMass * orbSatVelocity * orbSatVelocity;
        setTelemetry(t => ({ ...t, time: o.angle, kineticE: ke, potentialE: 0, totalE: ke, custom1Name: 'Period', custom1Val: period.toFixed(2) + ' s', custom2Name: 'Orbit radius', custom2Val: orbSatRadius.toFixed(1) + ' m', custom3Name: 'Velocity', custom3Val: orbSatVelocity.toFixed(1) + ' m/s' }));
      }

      // GYROSCOPE
      if (mode === 'gyroscope') {
        const prec = objectsRef.current.gyroPrec as THREE.Group;
        const tilt = objectsRef.current.gyroTilt as THREE.Group;
        const spin = objectsRef.current.gyroSpin as THREE.Group;
        if (tilt) tilt.rotation.z = gyroTilt;
        if (spin) spin.rotation.y += (gyroSpinRate * Math.PI / 180) * dt;
        // precession: precGroup rotates slowly around Y
        if (prec) prec.rotation.y += (0.5 / Math.max(0.1, gyroSpinRate)) * dt * 10;
        const precessionRate = (gyroMass * 9.81 * 2.6 * Math.sin(gyroTilt)) / (gyroMass * 2.6 * 2.6 * (gyroSpinRate * Math.PI / 180));
        setTelemetry(t => ({ ...t, time: t.time + dt, custom1Name: 'Spin rate', custom1Val: gyroSpinRate.toFixed(0) + ' rpm', custom2Name: 'Tilt', custom2Val: (gyroTilt * 180 / Math.PI).toFixed(1) + ' deg', custom3Name: 'Precession', custom3Val: precessionRate.toFixed(3) + ' rad/s' }));
      }

      // PENDULUM
      if (mode === 'pendulum') {
        if (!sim.current.pendulum) sim.current.pendulum = { theta: (penAngle1 * Math.PI) / 180, omega: 0 };
        const p = sim.current.pendulum;
        const L = penLength1;
        const g = 9.81;
        const alpha = -(g / L) * Math.sin(p.theta) - penDamping * p.omega;
        p.omega += alpha * dt;
        p.theta += p.omega * dt;
        const bob = objectsRef.current.penBob as THREE.Mesh;
        const rod = objectsRef.current.penRod as THREE.Mesh;
        const bx = Math.sin(p.theta) * L;
        const by = 6 - Math.cos(p.theta) * L;
        if (bob) bob.position.set(bx, by, 0);
        if (rod) { rod.position.set(bx / 2, (6 + by) / 2, 0); rod.rotation.z = p.theta; rod.scale.y = L; }
        const period = 2 * Math.PI * Math.sqrt(L / g);
        const ke = 0.5 * penMass1 * (p.omega * L) * (p.omega * L);
        const pe = penMass1 * g * L * (1 - Math.cos(p.theta));
        setTelemetry(t => ({ ...t, time: t.time + dt, kineticE: ke, potentialE: pe, totalE: ke + pe, custom1Name: 'Angle', custom1Val: (p.theta * 180 / Math.PI).toFixed(1) + ' deg', custom2Name: 'Period (small)', custom2Val: period.toFixed(2) + ' s', custom3Name: 'Angular vel', custom3Val: p.omega.toFixed(2) + ' rad/s' }));
      }

      // SPRING
      if (mode === 'spring') {
        if (!sim.current.spring) sim.current.spring = { x: oscInitialX, v: 0 };
        const s = sim.current.spring;
        const a = -(oscSpringK / oscMass) * s.x - (oscDampingC / oscMass) * s.v;
        s.v += a * dt;
        s.x += s.v * dt;
        const mass = objectsRef.current.springMass as THREE.Mesh;
        const spring = objectsRef.current.springSpring as THREE.Mesh;
        if (mass) mass.position.x = s.x;
        if (spring) {
          const len = s.x + 8;
          spring.scale.x = len / 1;
          spring.position.x = (s.x - 8) / 2;
        }
        const ke = 0.5 * oscMass * s.v * s.v;
        const pe = 0.5 * oscSpringK * s.x * s.x;
        setTelemetry(t => ({ ...t, time: t.time + dt, kineticE: ke, potentialE: pe, totalE: ke + pe, custom1Name: 'Displacement', custom1Val: s.x.toFixed(2) + ' m', custom2Name: 'Velocity', custom2Val: s.v.toFixed(2) + ' m/s', custom3Name: 'Frequency', custom3Val: (Math.sqrt(oscSpringK / oscMass) / (2 * Math.PI)).toFixed(2) + ' Hz' }));
      }

      // INCLINED PLANE
      if (mode === 'inclined_plane') {
        const plane = objectsRef.current.incPlane as THREE.Mesh;
        const block = objectsRef.current.incBlock as THREE.Mesh;
        if (plane) plane.rotation.z = -(incAngle * Math.PI) / 180;
        const ang = (incAngle * Math.PI) / 180;
        const aAcc = 9.81 * (Math.sin(ang) - incFriction * Math.cos(ang));
        // block slides
        if (!sim.current.incline) sim.current.incline = { s: 0, v: 0 };
        const ic = sim.current.incline;
        ic.v += aAcc * dt;
        ic.s += ic.v * dt;
        if (ic.s > 6) { ic.s = 6; ic.v = 0; }
        if (ic.s < -6) { ic.s = -6; ic.v = 0; }
        if (block) {
          const px = Math.cos(ang) * ic.s;
          const py = Math.sin(ang) * ic.s + 0.7;
          block.position.set(px, py, 0);
        }
        setTelemetry(t => ({ ...t, time: t.time + dt, custom1Name: 'Angle', custom1Val: incAngle.toFixed(1) + ' deg', custom2Name: 'Acceleration', custom2Val: aAcc.toFixed(2) + ' m/s²', custom3Name: 'Velocity', custom3Val: ic.v.toFixed(2) + ' m/s' }));
      }

      // PULLEY
      if (mode === 'pulley') {
        const load = objectsRef.current.pulleyLoad as THREE.Mesh;
        const rope = objectsRef.current.pulleyRope as THREE.Mesh;
        const aAcc = (pulLoadMass * 9.81) / (pulLoadMass + pulCount * 0.5);
        if (!sim.current.pulley) sim.current.pulley = { y: 5, v: 0 };
        const pl = sim.current.pulley;
        pl.v += aAcc * dt;
        pl.y -= pl.v * dt;
        if (pl.y < 0.5) { pl.y = 0.5; pl.v = 0; }
        if (load) load.position.y = pl.y;
        if (rope) { rope.scale.y = pl.y; rope.position.y = pl.y / 2 + 0.5; }
        setTelemetry(t => ({ ...t, time: t.time + dt, custom1Name: 'Load mass', custom1Val: pulLoadMass.toFixed(1) + ' kg', custom2Name: 'Pulleys', custom2Val: String(pulCount), custom3Name: 'Acceleration', custom3Val: aAcc.toFixed(2) + ' m/s²' }));
      }

      // WAVE STRING
      if (mode === 'wave_string') {
        if (!sim.current.wave) sim.current.wave = { t: 0 };
        const wv = sim.current.wave;
        wv.t += dt;
        const line = objectsRef.current.waveLine as THREE.Line;
        if (line) {
          const pos = line.geometry.attributes.position as THREE.BufferAttribute;
          const v = Math.sqrt(strTension / 0.01);
          const k = (2 * Math.PI * strFreq) / v;
          const omega = 2 * Math.PI * strFreq;
          for (let i = 0; i <= 60; i++) {
            const x = -10 + i * (20 / 60);
            const y = (strAmplitude / 100) * Math.sin(k * x - omega * wv.t);
            pos.setXYZ(i, x, y, 0);
          }
          pos.needsUpdate = true;
        }
        setTelemetry(t => ({ ...t, time: wv.t, custom1Name: 'Frequency', custom1Val: strFreq.toFixed(2) + ' Hz', custom2Name: 'Amplitude', custom2Val: strAmplitude.toFixed(0) + ' cm', custom3Name: 'Wave speed', custom3Val: (Math.sqrt(strTension / 0.01)).toFixed(1) + ' m/s' }));
      }

      // COLLISION
      if (mode === 'collision') {
        if (!sim.current.collision) sim.current.collision = { x1: -8, v1: colVel1, x2: 4, v2: colVel2, collided: false };
        const c = sim.current.collision;
        if (!c.collided) {
          c.x1 += c.v1 * dt;
          c.x2 += c.v2 * dt;
          if (c.x1 + 1 >= c.x2 - 1) {
            c.collided = true;
            const v1f = ((colMass1 - colRestitution * colMass2) * c.v1 + (1 + colRestitution) * colMass2 * c.v2) / (colMass1 + colMass2);
            const v2f = ((colMass2 - colRestitution * colMass1) * c.v2 + (1 + colRestitution) * colMass1 * c.v1) / (colMass1 + colMass2);
            c.v1 = v1f; c.v2 = v2f;
          }
        } else {
          c.x1 += c.v1 * dt;
          c.x2 += c.v2 * dt;
        }
        const cart1 = objectsRef.current.colCart1 as THREE.Mesh;
        const cart2 = objectsRef.current.colCart2 as THREE.Mesh;
        if (cart1) cart1.position.x = c.x1;
        if (cart2) cart2.position.x = c.x2;
        const ke1 = 0.5 * colMass1 * c.v1 * c.v1;
        const ke2 = 0.5 * colMass2 * c.v2 * c.v2;
        setTelemetry(t => ({ ...t, time: t.time + dt, kineticE: ke1 + ke2, potentialE: 0, totalE: ke1 + ke2, custom1Name: 'v1', custom1Val: c.v1.toFixed(2) + ' m/s', custom2Name: 'v2', custom2Val: c.v2.toFixed(2) + ' m/s', custom3Name: 'Restitution', custom3Val: colRestitution.toFixed(2) }));
      }

      renderer.render(scene, camera);
    };
    animFrameId.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      animFrameId.current = null;
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
      releaseRenderer(rendererRef.current, sceneRef.current);
      sceneRef.current = null; rendererRef.current = null; cameraRef.current = null;
      objectsRef.current = {};
    };
  }, [theme]);

  // Apply camera view
  useEffect(() => {
    const cam = cameraRef.current;
    if (!cam) return;
    if (cameraView === 'top') { cam.position.set(0, 40, 0.1); cam.lookAt(0, 0, 0); }
    else if (cameraView === 'side') { cam.position.set(40, 5, 0); cam.lookAt(0, 2, 0); }
    else { cam.position.set(24, 18, 24); cam.lookAt(0, 2, 0); }
  }, [cameraView]);

  // Reset sim when mode changes (re-trigger)
  useEffect(() => { sim.current.mode = undefined; }, [activeMode]);

  // Reset sim when params change for certain modes
  useEffect(() => { if (activeMode === 'ballistics') sim.current.ballistics = null; }, [balVelocity, balAngle, balAzimuth, balHeight, balMass, balGravity, balAirResist, balDragCoeff, balAirDensity, balRadius]);
  useEffect(() => { if (activeMode === 'pendulum') sim.current.pendulum = null; }, [penAngle1, penLength1, penMass1, penDamping]);
  useEffect(() => { if (activeMode === 'spring') sim.current.spring = null; }, [oscInitialX, oscMass, oscSpringK, oscDampingC]);
  useEffect(() => { if (activeMode === 'collision') sim.current.collision = null; }, [colMass1, colMass2, colVel1, colVel2, colRestitution]);
  useEffect(() => { if (activeMode === 'inclined_plane') sim.current.incline = null; }, [incAngle, incMass, incFriction]);
  useEffect(() => { if (activeMode === 'pulley') sim.current.pulley = null; }, [pulLoadMass, pulCount]);

  const resetAll = () => { sim.current = {}; };

  return (
    <div className="pg-root flex overflow-hidden text-slate-100 font-sans select-none" style={{ background: theme === 'light' ? '#eef3f8' : '#070b12', color: theme === 'light' ? '#0f172a' : '#e2e8f0' }}>
      {isBooting && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950/85 backdrop-blur-sm">
          <div className="w-12 h-12 border-3 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
          <div className="text-cyan-200 text-sm font-semibold tracking-wide">Loading playground</div>
          <div className="text-slate-400 text-xs">Preparing 3D scene...</div>
        </div>
      )}

      <div className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-3 bg-slate-900/70 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-3">
          {onClose && <button onClick={onClose} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200"><ArrowLeft className="w-5 h-5" /></button>}
          <h1 className="text-lg font-bold text-cyan-300">Physics Playground</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setIsPlaying(p => !p)} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200">
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <button onClick={resetAll} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200">
            <RotateCcw className="w-5 h-5" />
          </button>
          <select value={cameraView} onChange={e => { setCameraView(e.target.value as any); /* apply via effect */ }} className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-xl px-2 py-2">
            <option value="orbit">Orbit</option>
            <option value="top">Top</option>
            <option value="side">Side</option>
          </select>
          {onSwitchPlayground && <button onClick={() => onSwitchPlayground('atomic')} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200"><Atom className="w-5 h-5" /></button>}
        </div>
      </div>

      <div ref={canvasRef} className="pg-canvas-layer flex-1 relative" style={{ marginTop: 56 }} />

      <div className={`fixed bottom-0 left-0 right-0 z-40 bg-slate-900/90 backdrop-blur-xl border-t border-white/10 p-4 transition-transform duration-300 ${isControlsOpen ? 'translate-y-0' : 'translate-y-[calc(100%-56px)]'}`} style={{ maxHeight: '60dvh' }}>
        <button onClick={() => setIsControlsOpen(o => !o)} className="w-full flex items-center justify-between text-sm font-semibold text-slate-200 mb-3">
          <span>Controls — {activeMode}</span>
          <Settings2 className="w-5 h-5" />
        </button>
        <div className="overflow-y-auto" style={{ maxHeight: '50dvh' }}>
          <CSlider label="Simulation speed" value={simSpeed} min={0.1} max={3} step={0.1} unit="x" onChange={setSimSpeed} />
          <div className="flex gap-2 mt-3">
            <button onClick={() => setShowVectors(v => !v)} className="flex-1 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200">Vectors: {showVectors ? 'On' : 'Off'}</button>
            <button onClick={() => setShowTrails(v => !v)} className="flex-1 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200">Trails: {showTrails ? 'On' : 'Off'}</button>
            <button onClick={() => setShowGrid(v => !v)} className="flex-1 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200">Grid: {showGrid ? 'On' : 'Off'}</button>
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-bold text-slate-300 mb-2">Experiments</h3>
            <input type="search" placeholder="Search experiments..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 mb-2" />
            <div className="grid grid-cols-2 gap-2">
              {filteredModes.map(m => (
                <button key={m.id} onClick={() => setActiveMode(m.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition active:scale-95 ${activeMode === m.id ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          {/* Mode-specific controls */}
          <div className="mt-4 space-y-2">
            {activeMode === 'lever' && <>
              <CSlider label="Load mass" value={levLoadMass} min={1} max={200} step={1} unit="kg" onChange={setLevLoadMass} />
              <CSlider label="Load distance" value={levLoadDist} min={0.5} max={5} step={0.1} unit="m" onChange={setLevLoadDist} />
              <CSlider label="Effort force" value={levEffortForce} min={1} max={500} step={1} unit="N" onChange={setLevEffortForce} />
              <CSlider label="Effort distance" value={levEffortDist} min={0.5} max={5} step={0.1} unit="m" onChange={setLevEffortDist} />
            </>}
            {activeMode === 'ballistics' && <>
              <CSlider label="Velocity" value={balVelocity} min={1} max={120} step={1} unit="m/s" onChange={setBalVelocity} />
              <CSlider label="Launch angle" value={balAngle} min={0} max={90} step={1} unit="deg" onChange={setBalAngle} />
              <CSlider label="Azimuth" value={balAzimuth} min={-90} max={90} step={1} unit="deg" onChange={setBalAzimuth} />
              <CSlider label="Launch height" value={balHeight} min={0} max={20} step={0.5} unit="m" onChange={setBalHeight} />
              <CSlider label="Mass" value={balMass} min={0.1} max={10} step={0.1} unit="kg" onChange={setBalMass} />
              <CSlider label="Gravity" value={balGravity} min={1} max={20} step={0.1} unit="m/s²" onChange={setBalGravity} />
              <CToggle label="Air resistance" value={balAirResist} onChange={setBalAirResist} />
              {balAirResist && <>
                <CSlider label="Drag coeff" value={balDragCoeff} min={0.01} max={1.5} step={0.01} unit="" onChange={setBalDragCoeff} />
                <CSlider label="Air density" value={balAirDensity} min={0.1} max={2} step={0.01} unit="kg/m³" onChange={setBalAirDensity} />
              </>}
              <CSlider label="Projectile radius" value={balRadius} min={0.05} max={0.5} step={0.01} unit="m" onChange={setBalRadius} />
            </>}
            {activeMode === 'orbital' && <>
              <CSlider label="Central mass" value={orbCentralMass} min={100} max={10000} step={100} unit="kg" onChange={setOrbCentralMass} />
              <CSlider label="Orbit radius" value={orbSatRadius} min={5} max={60} step={1} unit="m" onChange={setOrbSatRadius} />
              <CSlider label="Sat velocity" value={orbSatVelocity} min={1} max={80} step={1} unit="m/s" onChange={setOrbSatVelocity} />
              <CSlider label="Sat mass" value={orbSatMass} min={0.1} max={10} step={0.1} unit="kg" onChange={setOrbSatMass} />
              <CToggle label="Show moon" value={orbAddMoon} onChange={setOrbAddMoon} />
            </>}
            {activeMode === 'gyroscope' && <>
              <CSlider label="Spin rate" value={gyroSpinRate} min={10} max={500} step={5} unit="rpm" onChange={setGyroSpinRate} />
              <CSlider label="Tilt" value={gyroTilt} min={0} max={1.2} step={0.01} unit="rad" onChange={setGyroTilt} />
              <CSlider label="Mass" value={gyroMass} min={0.5} max={5} step={0.1} unit="kg" onChange={setGyroMass} />
            </>}
            {activeMode === 'pendulum' && <>
              <CSlider label="Length" value={penLength1} min={0.5} max={8} step={0.1} unit="m" onChange={setPenLength1} />
              <CSlider label="Mass" value={penMass1} min={0.5} max={10} step={0.1} unit="kg" onChange={setPenMass1} />
              <CSlider label="Initial angle" value={penAngle1} min={0} max={120} step={1} unit="deg" onChange={setPenAngle1} />
              <CSlider label="Damping" value={penDamping} min={0} max={0.5} step={0.01} unit="" onChange={setPenDamping} />
            </>}
            {activeMode === 'spring' && <>
              <CSlider label="Mass" value={oscMass} min={0.5} max={10} step={0.1} unit="kg" onChange={setOscMass} />
              <CSlider label="Spring k" value={oscSpringK} min={1} max={100} step={1} unit="N/m" onChange={setOscSpringK} />
              <CSlider label="Damping" value={oscDampingC} min={0} max={5} step={0.1} unit="" onChange={setOscDampingC} />
              <CSlider label="Initial disp" value={oscInitialX} min={-6} max={6} step={0.1} unit="m" onChange={setOscInitialX} />
            </>}
            {activeMode === 'inclined_plane' && <>
              <CSlider label="Angle" value={incAngle} min={0} max={60} step={1} unit="deg" onChange={setIncAngle} />
              <CSlider label="Mass" value={incMass} min={1} max={50} step={1} unit="kg" onChange={setIncMass} />
              <CSlider label="Friction" value={incFriction} min={0} max={1} step={0.01} unit="" onChange={setIncFriction} />
            </>}
            {activeMode === 'pulley' && <>
              <CSlider label="Load mass" value={pulLoadMass} min={1} max={100} step={1} unit="kg" onChange={setPulLoadMass} />
              <CSelect label="Pulley count" value={pulCount} options={[{v:1,l:'1'},{v:2,l:'2'},{v:3,l:'3'},{v:4,l:'4'}]} onChange={setPulCount} />
            </>}
            {activeMode === 'wave_string' && <>
              <CSlider label="Frequency" value={strFreq} min={0.5} max={10} step={0.1} unit="Hz" onChange={setStrFreq} />
              <CSlider label="Amplitude" value={strAmplitude} min={5} max={80} step={1} unit="cm" onChange={setStrAmplitude} />
              <CSlider label="Tension" value={strTension} min={10} max={200} step={1} unit="N" onChange={setStrTension} />
            </>}
            {activeMode === 'collision' && <>
              <CSlider label="Mass 1" value={colMass1} min={0.5} max={10} step={0.1} unit="kg" onChange={setColMass1} />
              <CSlider label="Mass 2" value={colMass2} min={0.5} max={10} step={0.1} unit="kg" onChange={setColMass2} />
              <CSlider label="Vel 1" value={colVel1} min={-15} max={15} step={0.1} unit="m/s" onChange={setColVel1} />
              <CSlider label="Vel 2" value={colVel2} min={-15} max={15} step={0.1} unit="m/s" onChange={setColVel2} />
              <CSlider label="Restitution" value={colRestitution} min={0} max={1} step={0.01} unit="" onChange={setColRestitution} />
            </>}
          </div>
        </div>
      </div>

      <div className="absolute bottom-20 right-4 z-30 bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl p-3 text-xs font-mono text-slate-200 w-52">
        <div className="text-cyan-300 font-bold mb-1">Telemetry</div>
        <div>t = {telemetry.time.toFixed(2)} s</div>
        <div>KE = {telemetry.kineticE.toFixed(2)} J</div>
        <div>PE = {telemetry.potentialE.toFixed(2)} J</div>
        <div>E = {telemetry.totalE.toFixed(2)} J</div>
        {telemetry.custom1Name && <div className="mt-1 text-cyan-200">{telemetry.custom1Name}: {telemetry.custom1Val}</div>}
        {telemetry.custom2Name && <div className="text-cyan-200">{telemetry.custom2Name}: {telemetry.custom2Val}</div>}
        {telemetry.custom3Name && <div className="text-cyan-200">{telemetry.custom3Name}: {telemetry.custom3Val}</div>}
      </div>
    </div>
  );
};

export default PhysicsPlayground;