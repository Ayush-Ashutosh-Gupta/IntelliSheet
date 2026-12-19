import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as THREE from 'three';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { disposeObject3D, releaseRenderer } from '../lib/three-cleanup';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { usePageVisible, createAdaptivePixelRatio } from '../lib/use-page-visible';
import { useIsCompact } from '../lib/use-container-size';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  StepForward,
  BarChart2,
  X,
  Zap,
  Target,
  Repeat,
  Compass,
  Activity,
  CircleDot,
  Waves,
  Droplet,
  Thermometer,
  Radio,
  Sun,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Box,
  Layers,
  Search,
  Flame,
  Plus,
  Trash2,
  SlidersHorizontal,
  Info,
  Scale,
  Anchor,
  ArrowUpRight,
  Magnet,
  Lightbulb,
  Battery,
  Cpu,
  Orbit,
  Atom,
  Sparkles,
  ZapOff,
  RadioReceiver,
  Flame as HeatIcon,
  Eye,
  Minimize2
} from 'lucide-react';

// --- Helper Functions ---
function cn(...inputs: (string | boolean | undefined | null)[]) {
  return inputs.filter(Boolean).join(' ');
}

// KaTeX TeX Equation Renderer
const MathEq: React.FC<{ tex: string; block?: boolean }> = ({ tex, block = false }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { displayMode: block, throwOnError: false });
    } catch {
      return tex;
    }
  }, [tex, block]);

  return <span dangerouslySetInnerHTML={{ __html: html }} />;
};

// Convert wavelength in nm to RGB color hex for optical lasers
function wavelengthToColor(wavelength: number): { hex: string; rgb: [number, number, number] } {
  let r = 0, g = 0, b = 0;
  if (wavelength >= 380 && wavelength < 440) {
    r = -(wavelength - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (wavelength >= 440 && wavelength < 490) {
    r = 0;
    g = (wavelength - 440) / (490 - 440);
    b = 1;
  } else if (wavelength >= 490 && wavelength < 510) {
    r = 0;
    g = 1;
    b = -(wavelength - 510) / (510 - 490);
  } else if (wavelength >= 510 && wavelength < 580) {
    r = (wavelength - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (wavelength >= 580 && wavelength < 645) {
    r = 1;
    g = -(wavelength - 645) / (645 - 580);
    b = 0;
  } else if (wavelength >= 645 && wavelength <= 780) {
    r = 1;
    g = 0;
    b = 0;
  }

  const factor = wavelength > 700 ? 0.3 + 0.7 * (780 - wavelength) / 80 : wavelength < 420 ? 0.3 + 0.7 * (wavelength - 380) / 40 : 1.0;
  const R = Math.round(Math.pow(r * factor, 0.8) * 255);
  const G = Math.round(Math.pow(g * factor, 0.8) * 255);
  const B = Math.round(Math.pow(b * factor, 0.8) * 255);

  const hex = `#${((1 << 24) + (R << 16) + (G << 8) + B).toString(16).slice(1)}`;
  return { hex, rgb: [R, G, B] };
}

// Simulation Modes (30 Simulations Across Grade Levels)
export type PhysicsMode =
  // 5th-8th Grade (Elementary)
  | 'lever'
  | 'pulley'
  | 'inclined_plane'
  | 'buoyancy'
  | 'reflection_refraction'
  | 'shadow_eclipse'
  | 'magnet_iron'
  // 9th-12th Grade (High School)
  | 'ballistics'
  | 'pendulum'
  | 'orbital'
  | 'oscillator'
  | 'collision'
  | 'wave_string'
  | 'wave_optics'
  | 'fluid_dynamics'
  | 'thermodynamics'
  | 'electrostatics'
  | 'circuits_rlc'
  | 'doppler_effect'
  | 'capacitor_rc'
  | 'photoelectric'
  // Undergrad & PG (Advanced)
  | 'lorentz'
  | 'black_hole'
  | 'coriolis'
  | 'nuclear_decay'
  | 'heat_conduction'
  | 'michelson'
  | 'quantum_well'
  | 'cyclotron'
  | 'gyroscope';

export type GradeLevel = 'all' | 'elem' | 'hs' | 'pg';
export type CategoryFilter = 'all' | 'mechanics' | 'optics' | 'waves' | 'em' | 'thermal' | 'quantum';

interface PointCharge {
  id: string;
  x: number;
  y: number;
  q: number;
}

interface GasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

export interface PhysicsPlaygroundProps {
  onClose?: () => void;
  onSwitchPlayground?: (target: 'atomic' | 'physics') => void;
  theme?: 'dark' | 'light';
}

interface TrailLine { line: THREE.Line; attr: THREE.BufferAttribute; max: number }
function makeTrailLine(max: number, mat: THREE.LineBasicMaterial): TrailLine {
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(max * 3);
  const attr = new THREE.BufferAttribute(arr, 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  geo.setDrawRange(0, 0);
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  return { line, attr, max };
}
function pushTrail(tr: TrailLine, pts: THREE.Vector3[]) {
  const n = Math.min(pts.length, tr.max);
  const arr = tr.attr.array as Float32Array;
  for (let i = 0; i < n; i++) { arr[i * 3] = pts[i].x; arr[i * 3 + 1] = pts[i].y; arr[i * 3 + 2] = pts[i].z; }
  tr.attr.needsUpdate = true;
  tr.line.geometry.setDrawRange(0, n);
}
const clampRadius = (v: number) => Math.max(6, Math.min(220, v));
const formatNum = (v: number, step: number) => {
  const decimals = step.toString().split('.')[1]?.length || 0;
  return Number(v.toFixed(decimals)).toString();
};

// ---- Reusable compact control primitives (elite glassmorphic, touch-friendly) ----
const CSlider: React.FC<{ label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }> = ({ label, value, min, max, step = 1, unit, onChange }) => {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const decimals = step.toString().split('.')[1]?.length || 0;
  const stepValue = (dir: -1 | 1) => clamp(Number((value + dir * step).toFixed(decimals)));
  const ratio = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  const [draft, setDraft] = useState(formatNum(value, step));
  useEffect(() => { setDraft(formatNum(value, step)); }, [value, step]);
  const commit = () => {
    const v = Number(draft);
    if (Number.isFinite(v)) onChange(clamp(Number(v.toFixed(decimals))));
    else setDraft(formatNum(value, step));
  };
  return (
    <div className="py-1.5">
      <label className="text-slate-300 font-semibold flex justify-between text-xs">
        <span>{label}</span>
        <span className="text-sky-400 font-mono tabular-nums">{formatNum(value, step)} {unit}</span>
      </label>
      <div className="flex items-center gap-2 mt-1.5">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(stepValue(-1))}
          className="w-11 h-11 shrink-0 rounded-xl border border-slate-700 bg-slate-950 text-sky-300 font-bold transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-sky-400/60"
        >
          -
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 accent-sky-500 h-2 touch-pan-y"
          style={{ '--pg-range-ratio': ratio } as React.CSSProperties}
          aria-label={label}
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(stepValue(1))}
          className="w-11 h-11 shrink-0 rounded-xl border border-slate-700 bg-slate-950 text-sky-300 font-bold transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-sky-400/60"
        >
          +
        </button>
      </div>
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); }}
        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-400/60"
        aria-label={`${label} value`}
      />
    </div>
  );
};

const CToggle: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, value, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!value)}
    className={cn(
      'w-full py-2.5 rounded-xl font-bold border text-xs transition min-h-[40px]',
      value ? 'bg-sky-500/20 text-sky-300 border-sky-500/40' : 'bg-slate-950 text-slate-400 border-slate-800',
    )}
    style={{ minHeight: 44 }}
  >
    {label}: {value ? 'On' : 'Off'}
  </button>
);

const CSelect: React.FC<{ label: string; value: any; options: { v: any; l: string }[]; onChange: (v: any) => void }> = ({ label, value, options, onChange }) => (
  <div>
    <label className="text-slate-300 font-semibold text-xs block mb-1.5">{label}</label>
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <button
          type="button"
          key={o.l}
          onClick={() => onChange(o.v)}
          className={cn(
            'py-2.5 rounded-xl font-bold border text-xs transition min-h-[44px] active:scale-95',
            value === o.v ? 'bg-sky-500 text-white border-sky-400' : 'bg-slate-950 text-slate-400 border-slate-800',
          )}
        >
          {o.l}
        </button>
      ))}
    </div>
  </div>
);

export const PhysicsPlayground: React.FC<PhysicsPlaygroundProps> = ({ onClose, onSwitchPlayground, theme = 'dark' }) => {
  // Render loops skip their work while the tab is hidden.
  const pageVisible = usePageVisible();
  const inView3dRef = useRef(true);
  const inView2dRef = useRef(true);
  const bgCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);

  // Navigation & Filter State
  const [activeMode, setActiveMode] = useState<PhysicsMode>('ballistics');
  const [sidebarTab, setSidebarTab] = useState<'simulations' | 'controls'>('simulations');
  // On small screens the sidebar becomes a drawer so the stage stays visible.
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const isCompact = useIsCompact();
  const [isBooting, setIsBooting] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setIsBooting(false), 280);
    return () => window.clearTimeout(t);
  }, []);
  const [showHint, setShowHint] = useState<boolean>(() => {
    try { return !localStorage.getItem('intellisheet_physics_hint_seen'); } catch { return true; }
  });
  const dismissHint = () => {
    setShowHint(false);
    try { localStorage.setItem('intellisheet_physics_hint_seen', '1'); } catch { /* private mode */ }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<GradeLevel>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  // Playback & Overlay State
  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1.0);
  const [showVectors, setShowVectors] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [cameraView, setCameraView] = useState<'orbit' | 'top' | 'side'>('orbit');

  // Ballistics Profile Arc vs 3D Stage Toggle
  const [balViewMode, setBalViewMode] = useState<'2d' | '3d'>('2d');

  // Telemetry Panel Toggle
  const [isTelemetryOpen, setIsTelemetryOpen] = useState(false);
  const [activeTelemetryTab, setActiveTelemetryTab] = useState<'readout' | 'equations'>('readout');

  // ---------------------------------------------------------------------------
  // PARAMETER STATES FOR ALL 30 SIMULATIONS
  // ---------------------------------------------------------------------------

  // 1. Lever
  const [levEffortDist, setLevEffortDist] = useState(2.5); // m from fulcrum
  const [levLoadDist, setLevLoadDist] = useState(1.2); // m
  const [levLoadMass, setLevLoadMass] = useState(50); // kg
  const [levEffortForce, setLevEffortForce] = useState(250); // N

  // 2. Pulley
  const [pulCount, setPulCount] = useState<1 | 2 | 3 | 4>(2);
  const [pulLoadMass, setPulLoadMass] = useState(40); // kg

  // 3. Inclined Plane
  const [incAngle, setIncAngle] = useState(30); // deg
  const [incMass, setIncMass] = useState(10); // kg
  const [incFriction, setIncFriction] = useState(0.15); // coeff friction μ

  // 4. Buoyancy
  const [buoFluidDensity, setBuoFluidDensity] = useState(1000); // kg/m^3 (Water = 1000, Oil = 800, Mercury = 13600)
  const [buoObjectDensity, setBuoObjectDensity] = useState(650); // kg/m^3 (Wood = 650, Ice = 917, Iron = 7870)
  const [buoObjectVolume, setBuoObjectVolume] = useState(0.02); // m^3

  // 5. Reflection & Refraction
  const [refAngle, setRefAngle] = useState(45); // deg incidence
  const [refN1, setRefN1] = useState(1.0); // Air
  const [refN2, setRefN2] = useState(1.5); // Glass

  // 6. Shadow & Eclipse
  const [shaSourceSize, setShaSourceSize] = useState(25); // px light width
  const [shaObstacleDist, setShaObstacleDist] = useState(140); // px
  const [shaObstacleSize, setShaObstacleSize] = useState(40); // px

  // 7. Magnet & Iron Filings
  const [magStrength, setMagStrength] = useState(5.0);
  const [magPoleDist, setMagPoleDist] = useState(120);

  // 8. Ballistics
  const [balVelocity, setBalVelocity] = useState(50); // m/s
  const [balAngle, setBalAngle] = useState(45); // deg
  const [balAzimuth, setBalAzimuth] = useState(0); // deg
  const [balHeight, setBalHeight] = useState(2); // m
  const [balMass, setBalMass] = useState(2.0); // kg
  const [balGravity, setBalGravity] = useState(9.81); // m/s^2
  const [balAirResist, setBalAirResist] = useState(true);
  const [balDragCoeff, setBalDragCoeff] = useState(0.47);
  const [balAirDensity, setBalAirDensity] = useState(1.225);
  const [balRadius, setBalRadius] = useState(0.15);

  // 9. Pendulum
  const [penType, setPenType] = useState<'simple' | 'damped' | 'double'>('double');
  const [penLength1, setPenLength1] = useState(3.0);
  const [penLength2, setPenLength2] = useState(2.0);
  const [penMass1, setPenMass1] = useState(2.5);
  const [penMass2, setPenMass2] = useState(1.5);
  const [penAngle1, setPenAngle1] = useState(110);
  const [penAngle2, setPenAngle2] = useState(80);
  const [penDamping, setPenDamping] = useState(0.03);

  // 10. Orbital
  const [orbG, setOrbG] = useState(10);
  const [orbCentralMass, setOrbCentralMass] = useState(3500);
  const [orbSatRadius, setOrbSatRadius] = useState(30);
  const [orbSatVelocity, setOrbSatVelocity] = useState(34);
  const [orbSatMass, setOrbSatMass] = useState(1);
  const [orbAddMoon, setOrbAddMoon] = useState(true);

  // 11. Oscillator
  const [oscMass, setOscMass] = useState(2.0);
  const [oscSpringK, setOscSpringK] = useState(20.0);
  const [oscDampingC, setOscDampingC] = useState(0.2);
  const [oscDrivingF, setOscDrivingF] = useState(3.0);
  const [oscDrivingFreq, setOscDrivingFreq] = useState(3.16); // sqrt(20/2) resonance!
  const [oscInitialX, setOscInitialX] = useState(3.0);

  // 12. Collision
  const [colMass1, setColMass1] = useState(2.0);
  const [colMass2, setColMass2] = useState(3.0);
  const [colVel1, setColVel1] = useState(8.0);
  const [colVel2, setColVel2] = useState(-4.0);
  const [colRestitution, setColRestitution] = useState(0.9); // e

  // 13. Wave on String
  const [strFreq, setStrFreq] = useState(2.5); // Hz
  const [strAmplitude, setStrAmplitude] = useState(35); // px
  const [strTension, setStrTension] = useState(60); // N
  const [strBoundary, setStrBoundary] = useState<'fixed' | 'free'>('fixed');

  // 14. Wave Optics
  const [optWavelength, setOptWavelength] = useState(632.8); // nm Red He-Ne
  const [optSlitSeparation, setOptSlitSeparation] = useState(0.25); // mm
  const [optSlitWidth, setOptSlitWidth] = useState(0.05); // mm
  const [optScreenDistance, setOptScreenDistance] = useState(1.5); // m

  // 15. Fluid Dynamics (Venturi)
  const [fluDensity, setFluDensity] = useState(1000); // kg/m^3
  const [fluInletVel, setFluInletVel] = useState(2.5); // m/s
  const [fluRadiusIn, setFluRadiusIn] = useState(0.12); // m
  const [fluRadiusOut, setFluRadiusOut] = useState(0.06); // m

  // 16. Thermodynamics
  const [thermoTemp, setThermoTemp] = useState(320); // K
  const [thermoCount, setThermoCount] = useState(90);
  const [thermoVolume, setThermoVolume] = useState(100); // %

  // 17. Electrostatics
  const [charges, setCharges] = useState<PointCharge[]>([
    { id: '1', x: -100, y: 0, q: 5 },
    { id: '2', x: 100, y: 0, q: -5 }
  ]);

  // 18. RLC AC Circuit
  const [rlcResistance, setRlcResistance] = useState(15); // Ohms
  const [rlcInductance, setRlcInductance] = useState(0.2); // Henry
  const [rlcCapacitance, setRlcCapacitance] = useState(100); // uF
  const [rlcVoltage, setRlcVoltage] = useState(12); // V
  const [rlcFrequency, setRlcFrequency] = useState(35.5); // Hz (Resonant ~ 35.6Hz)

  // 19. Doppler Effect
  const [dopSourceSpeed, setDopSourceSpeed] = useState(180); // m/s (Sound = 340 m/s)
  const [dopFrequency, setDopFrequency] = useState(440); // Hz (A4 note)

  // 20. Capacitor RC Circuit
  const [rcVoltage, setRcVoltage] = useState(12); // V
  const [rcResistance, setRcResistance] = useState(10); // kOhms
  const [rcCapacitance, setRcCapacitance] = useState(470); // uF
  const [rcState, setRcState] = useState<'charging' | 'discharging'>('charging');

  // 21. Photoelectric Effect
  const [peWavelength, setPeWavelength] = useState(250); // nm UV
  const [peIntensity, setPeIntensity] = useState(80); // %
  const [peWorkFunction, setPeWorkFunction] = useState(2.3); // eV Potassium
  const [peStoppingVoltage, setPeStoppingVoltage] = useState(2.6); // V

  // 22. Relativistic Lorentz Force
  const [lorCharge, setLorCharge] = useState(1.0);
  const [lorMass, setLorMass] = useState(0.5);
  const [lorVx, setLorVx] = useState(8.0);
  const [lorVy, setLorVy] = useState(4.0);
  const [lorVz, setLorVz] = useState(2.0);
  const [lorBx, setLorBx] = useState(0.0);
  const [lorBy, setLorBy] = useState(1.8);
  const [lorBz, setLorBz] = useState(0.0);
  const [lorEy, setLorEy] = useState(0.0);

  // 23. Black Hole Lensing
  const [bhMass, setBhMass] = useState(3.5);
  const [bhBeamImpact, setBhBeamImpact] = useState(12.0);

  // 24. Coriolis Effect
  const [corOmega, setCorOmega] = useState(1.5); // rad/s rotation rate
  const [corSpeed, setCorSpeed] = useState(12.0); // launch speed

  // 25. Radioactive Nuclear Decay
  const [nucHalfLife, setNucHalfLife] = useState(4.0); // seconds
  const [nucInitialN, setNucInitialN] = useState(100); // nuclei count

  // 26. 1D Heat Conduction
  const [heaConductivity, setHeaConductivity] = useState(205); // W/m K (Aluminum)
  const [heaTempLeft, setHeaTempLeft] = useState(373); // 100°C Boiling
  const [heaTempRight, setHeaTempRight] = useState(273); // 0°C Ice

  // 27. Michelson Interferometer
  const [micWavelength, setMicWavelength] = useState(632.8); // nm
  const [micMirrorDisplacement, setMicMirrorDisplacement] = useState(1.2); // um

  // 28. Quantum 1D Potential Well
  const [qntLevel, setQntLevel] = useState<1 | 2 | 3 | 4>(2);
  const [qntWellWidth, setQntWellWidth] = useState(1.0); // nm

  // 29. Cyclotron Accelerator
  const [cycMagneticB, setCycMagneticB] = useState(1.5); // Tesla
  const [cycVoltage, setCycVoltage] = useState(5.0); // kV

  // 30. Gyroscopic Precession
  const [gyroSpinRate, setGyroSpinRate] = useState(180); // rad/s
  const [gyroMass, setGyroMass] = useState(1.5); // kg

  // Telemetry Output State
  const [telemetry, setTelemetry] = useState({
    time: 0,
    kineticE: 0,
    potentialE: 0,
    totalE: 0,
    posX: 0,
    posY: 0,
    posZ: 0,
    velMag: 0,
    accMag: 0,
    custom1Name: '',
    custom1Val: '',
    custom2Name: '',
    custom2Val: '',
    custom3Name: '',
    custom3Val: ''
  });

  // Determine if active mode runs on 2D Canvas or 3D WebGL Stage
  const is3DMode = useMemo(() => {
    // Only the modes the 3D stage really draws may hide the 2D view.
    if (activeMode === 'orbital' || activeMode === 'gyroscope') return true;
    if (activeMode === 'ballistics' && balViewMode === '3d') return true;
    return false;
  }, [activeMode, balViewMode]);

  const is2DMode = !is3DMode;

  // Live values for the render loops, refreshed every render.
  const liveRef = useRef<any>({});
  liveRef.current = {
    isPlaying, simSpeed, activeMode, showVectors, showTrails, theme,
    balVelocity, balAngle, balAzimuth, balHeight, balMass, balGravity,
    balAirResist, balDragCoeff, balAirDensity, balRadius,
    orbG, orbCentralMass, orbSatRadius, orbSatMass, orbAddMoon,
    gyroSpinRate, gyroMass
  };
  const refs3dRef = useRef<any>(null);
  const cameraCurrent = useRef({ radius: 34, phi: Math.PI / 3, theta: Math.PI / 4 });
  const cameraTargetCurrent = useRef(new THREE.Vector3(0, 2, 0));

  // --- Canvas Refs ---
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvas2dRef = useRef<HTMLCanvasElement>(null);

  // Three.js Scene Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const adaptive3dRef = useRef<ReturnType<typeof createAdaptivePixelRatio> | null>(null);
  const animFrameId = useRef<number | null>(null);
  const stepRequestRef = useRef<boolean>(false);

  // Simulation State Ref
  const simState = useRef<any>({});
  const sparkDataRef = useRef<{ pos: THREE.Vector3; vel: THREE.Vector3; life: number }[]>([]);

  // Camera Orbit State
  const isDraggingCam = useRef(false);
  const isPanningCam = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const cameraSpherical = useRef({ radius: 28, phi: Math.PI / 3, theta: Math.PI / 4 });
  const cameraTarget = useRef(new THREE.Vector3(0, 2, 0));

  // Initialize Three.js Scene. The WebGL context exists only in the 3D view.
  useEffect(() => {
    if (!is3DMode || !canvasRef.current) return;

    const width = canvasRef.current.clientWidth;
    const height = canvasRef.current.clientHeight;

    const isLight = theme === 'light';
    const bg = isLight ? 0xe8eff6 : 0x070b12;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bg);
    // scene.fog disabled for performance
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 800);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height);
    adaptive3dRef.current = null;
    rendererRef.current = renderer;
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.NoToneMapping;
    rendererRef.current = renderer;

    canvasRef.current.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = isLight ? 0.7 : 0.85;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xffffff, isLight ? 0xdfe9f2 : 0x1a2739, 0.6));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
    keyLight.position.set(20, 32, 16);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -50;
    keyLight.shadow.camera.right = 50;
    keyLight.shadow.camera.top = 50;
    keyLight.shadow.camera.bottom = -50;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 100;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 5;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(isLight ? 0x7dd3fc : 0x38bdf8, 1.4);
    rimLight.position.set(-24, 14, -20);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.45);
    fillLight.position.set(-16, 10, 24);
    scene.add(fillLight);
    const accentPoint = new THREE.PointLight(0xa855f7, 0.9, 60);
    accentPoint.position.set(0, 6, 0);
    scene.add(accentPoint);

    // Soft studio floor: real shadows, a fading grid, and a light pool. No hard square edge.
    const groundGroup = new THREE.Group();
    groundGroup.name = 'StageGround';
    scene.add(groundGroup);
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: isLight ? 0.16 : 0.32 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    groundGroup.add(shadowPlane);
    const grid = new THREE.GridHelper(180, 36, isLight ? 0x9db8cc : 0x41648a, isLight ? 0xb9cfe0 : 0x24384e);
    const gridMat = grid.material as THREE.LineBasicMaterial;
    gridMat.transparent = true;
    gridMat.opacity = isLight ? 0.35 : 0.5;
    grid.position.y = 0.01;
    groundGroup.add(grid);
    const cnv = document.createElement('canvas');
    cnv.width = cnv.height = 256;
    const c2 = cnv.getContext('2d');
    if (c2) {
      const grd = c2.createRadialGradient(128, 128, 0, 128, 128, 128);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)');
      grd.addColorStop(0.55, 'rgba(255,255,255,0.16)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      c2.fillStyle = grd;
      c2.fillRect(0, 0, 256, 256);
    }
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cnv), transparent: true, color: isLight ? 0xcfe4f5 : 0x33506e, depthWrite: false, opacity: 0.85 })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.02;
    groundGroup.add(glow);

    // Premium material set: clearcoat, subtle iridescence and emissive glow.
    const matBlue = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.08, clearcoat: 0.85, clearcoatRoughness: 0.18, emissive: 0x0ea5e9, emissiveIntensity: 0.22 });
    const matPurple = new THREE.MeshPhysicalMaterial({ color: 0xa855f7, roughness: 0.14, metalness: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: 0x7c3aed, emissiveIntensity: 0.2 });
    const matSat = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, emissive: 0x1e3a8a, emissiveIntensity: 0.22, roughness: 0.18, metalness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.22 });
    const matMoon = new THREE.MeshPhysicalMaterial({ color: 0xb6c2d4, emissive: 0x334155, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.35, clearcoat: 0.3 });
    const matMetal = new THREE.MeshPhysicalMaterial({ color: 0x9fb2c8, roughness: 0.22, metalness: 0.92, clearcoat: 0.5, clearcoatRoughness: 0.15 });
    const matDarkMetal = new THREE.MeshPhysicalMaterial({ color: 0x47597a, roughness: 0.32, metalness: 0.85, clearcoat: 0.4, clearcoatRoughness: 0.2 });
    const matAmber = new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.15, emissive: 0xf59e0b, emissiveIntensity: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.15 });
    const matStar = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const matHalo = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending });
    const trailBlue = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    const trailPurple = new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.85 });
    const trailFaint = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.4 });
    const trailIdeal = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45 });

    // --- Ballistics objects (built once, moved each frame) ---
    const balGroup = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.22, 48), matDarkMetal);
    pad.position.y = 0.11;
    pad.receiveShadow = true;
    balGroup.add(pad);
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.05, 10, 64), matMetal);
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.24;
    balGroup.add(padRing);
    const barrelGroup = new THREE.Group();
    balGroup.add(barrelGroup);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.4, 24), matMetal);
    barrel.position.y = 1.7;
    barrel.castShadow = true;
    barrelGroup.add(barrel);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.35, 24), matDarkMetal);
    muzzle.position.y = 3.3;
    barrelGroup.add(muzzle);
    const hubBall = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), matDarkMetal);
    hubBall.castShadow = true;
    barrelGroup.add(hubBall);
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), matBlue);
         ballMesh.castShadow = false;
    balGroup.add(ballMesh);
    const bTrail = makeTrailLine(600, trailBlue);
    balGroup.add(bTrail.line);
    const bIdeal = makeTrailLine(220, trailIdeal);
    balGroup.add(bIdeal.line);
    const sparkGeo = new THREE.BufferGeometry();
    const sparkArr = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) sparkArr[i * 3 + 1] = -999;
    const sparkAttr = new THREE.BufferAttribute(sparkArr, 3);
    sparkAttr.setUsage(THREE.DynamicDrawUsage);
    sparkGeo.setAttribute('position', sparkAttr);
    const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xfbbf24, size: 0.28, transparent: true, opacity: 1.0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    sparkPoints.frustumCulled = false;
    balGroup.add(sparkPoints);
    scene.add(balGroup);

    // --- Orbital objects ---
    const orbGroup = new THREE.Group();
         const starMesh = new THREE.Mesh(new THREE.SphereGeometry(4, 4, 3), matAmber);
    orbGroup.add(starMesh);
         const haloMesh = new THREE.Mesh(new THREE.SphereGeometry(6.6, 12, 8), matHalo);
     haloMesh.visible = false;
    orbGroup.add(haloMesh);
         const satMesh = new THREE.Mesh(new THREE.SphereGeometry(1.2, 6, 4), matSat);
         satMesh.castShadow = false;
    orbGroup.add(satMesh);
         const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 5, 3), matMoon);
    orbGroup.add(moonMesh);
         const orbTrail = makeTrailLine(10, trailBlue);
    orbGroup.add(orbTrail.line);
         const moonTrail = makeTrailLine(8, trailPurple);
    orbGroup.add(moonTrail.line);
    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); }
    const ringLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), trailFaint);
    ringLine.frustumCulled = false;
    orbGroup.add(ringLine);
    scene.add(orbGroup);

    // --- Gyroscope objects: stand, then precession > tilt > spin > disc ---
    const gyroGroup = new THREE.Group();
    const gBase = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.95, 0.3, 48), matDarkMetal);
    gBase.position.y = 0.15;
    gBase.castShadow = true;
    gBase.receiveShadow = true;
    gyroGroup.add(gBase);
    const gPole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 4.0, 24), matMetal);
    gPole.position.y = 2.15;
    gPole.castShadow = true;
    gyroGroup.add(gPole);
    const gTop = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), matMetal);
    gTop.position.y = 4.15;
    gyroGroup.add(gTop);
    const sweepRing = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.025, 8, 96), trailFaint);
    sweepRing.rotation.x = Math.PI / 2;
    sweepRing.position.y = 4.15;
    gyroGroup.add(sweepRing);
    const precGroup = new THREE.Group();
    precGroup.position.y = 4.15;
    gyroGroup.add(precGroup);
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = 0.42;
    precGroup.add(tiltGroup);
    const spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.35, 64), matPurple);
    disc.castShadow = true;
    spinGroup.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.09, 16, 96), matMetal);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    spinGroup.add(rim);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.12, 0.14), matMetal);
      spoke.rotation.y = (i * Math.PI) / 3;
      spinGroup.add(spoke);
    }
    const gHub = new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 24), matMetal);
    spinGroup.add(gHub);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), matAmber);
    knob.position.set(2.5, 0.28, 0);
    spinGroup.add(knob);
    scene.add(gyroGroup);

    refs3dRef.current = {
      ballistics: { group: balGroup, ball: ballMesh, barrelGroup, trail: bTrail, ideal: bIdeal, sparkAttr },
      orbital: { group: orbGroup, sat: satMesh, moon: moonMesh, ring: ringLine, trail: orbTrail, moonTrail },
      gyroscope: { group: gyroGroup, prec: precGroup, spin: spinGroup }
    };

    updateCameraPosition();

    const handleResize = () => {
      if (!canvasRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = canvasRef.current.clientWidth;
      const h = canvasRef.current.clientHeight;
      // Cap the pixel ratio: 1 on phones, 1.5 on desktop.
      const cap = window.innerWidth < 1024 ? 1 : 1.25;
      rendererRef.current.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);
    const stageResizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : undefined;
    if (stageResizeObserver && canvasRef.current) stageResizeObserver.observe(canvasRef.current);

    const stageIntersectionObserver = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((entries) => {
      inView3dRef.current = entries.some((e) => e.isIntersecting);
    }) : undefined;
    if (stageIntersectionObserver && canvasRef.current) stageIntersectionObserver.observe(canvasRef.current);

    return () => {
      stageResizeObserver?.disconnect();
      stageIntersectionObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      animFrameId.current = null;
      releaseRenderer(rendererRef.current, sceneRef.current);
      refs3dRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      cameraRef.current = null;
      sparkDataRef.current = [];
    };
  }, [is3DMode]);

  const updateCameraPosition = () => {
    if (!cameraRef.current) return;
    const { radius, phi, theta } = cameraCurrent.current;
    const t = cameraTargetCurrent.current;
    const x = radius * Math.sin(phi) * Math.sin(theta) + t.x;
    const y = radius * Math.cos(phi) + t.y;
    const z = radius * Math.sin(phi) * Math.cos(theta) + t.z;
    cameraRef.current.position.set(x, y, z);
    cameraRef.current.lookAt(t);
  };

  useEffect(() => {
    if (cameraView === 'top') {
      cameraSpherical.current = { radius: 42, phi: 0.12, theta: 0 };
      cameraTarget.current.set(0, 0, 0);
    } else if (cameraView === 'side') {
      cameraSpherical.current = { radius: 34, phi: Math.PI / 2 - 0.06, theta: 0 };
      cameraTarget.current.set(0, 3, 0);
    } else if (cameraView === 'orbit') {
      cameraSpherical.current = { radius: 28, phi: Math.PI / 3, theta: Math.PI / 4 };
      cameraTarget.current.set(0, 2, 0);
    }
  }, [cameraView]);

  const handleRecenterCamera = () => {
    cameraTarget.current.set(0, 2, 0);
    cameraSpherical.current = { radius: 28, phi: Math.PI / 3, theta: Math.PI / 4 };
    setCameraView('orbit');
  };

  // 3D Orbit Drag Controls (mouse and touch, with pinch zoom)
  useEffect(() => {
    const dom = canvasRef.current;
    if (!dom) return;
    const pointers = new Map<number, { x: number; y: number }>();
    let lastPinch = 0;
    const onDown = (e: PointerEvent) => {
      try { dom.setPointerCapture(e.pointerId); } catch { /* already released */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinch > 0 && d > 0) cameraSpherical.current.radius = clampRadius(cameraSpherical.current.radius * (lastPinch / d));
        lastPinch = d;
        return;
      }
      lastPinch = 0;
      const wantPan = e.pointerType === 'mouse' && ((e.buttons & 2) !== 0 || e.shiftKey);
      if (wantPan) {
        const { theta } = cameraSpherical.current;
        const speed = cameraSpherical.current.radius * 0.0016;
        const right = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
        cameraTarget.current.addScaledVector(right, -dx * speed);
        cameraTarget.current.y = Math.max(-10, Math.min(40, cameraTarget.current.y + dy * speed));
      } else {
        cameraSpherical.current.theta -= dx * 0.006;
        cameraSpherical.current.phi = Math.max(0.08, Math.min(Math.PI - 0.08, cameraSpherical.current.phi - dy * 0.006));
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraSpherical.current.radius = clampRadius(cameraSpherical.current.radius * (e.deltaY > 0 ? 1.09 : 0.92));
    };
    const onCtx = (e: Event) => e.preventDefault();
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onCtx);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onCtx);
    };
  }, []);


  const triggerSparks = (pos: THREE.Vector3, count = 25) => {
    const sparks = [];
    for (let i = 0; i < count; i++) {
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 2 + 0.5,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(Math.random() * 12 + 4);

      sparks.push({ pos: pos.clone(), vel: dir, life: 1.0 });
    }
    sparkDataRef.current = sparkDataRef.current.concat(sparks);
  };

  const initGasParticles = (count: number, temp: number): GasParticle[] => {
    const particles: GasParticle[] = [];
    const speedBase = Math.sqrt(temp) * 0.45;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.5 + Math.random() * 1.0) * speedBase;
      particles.push({
        x: (Math.random() - 0.5) * 240,
        y: (Math.random() - 0.5) * 160,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: temp > 450 ? '#ef4444' : temp > 280 ? '#38bdf8' : '#818cf8'
      });
    }
    return particles;
  };

  // Reset Simulation State
  const resetSimulation = () => {
    simState.current.time = 0;
    sparkDataRef.current = [];

    if (activeMode === 'ballistics') {
      const radA = (balAngle * Math.PI) / 180;
      const radAz = (balAzimuth * Math.PI) / 180;
      const vx = balVelocity * Math.cos(radA) * Math.cos(radAz);
      const vy = balVelocity * Math.sin(radA);
      const vz = balVelocity * Math.cos(radA) * Math.sin(radAz);

      simState.current.ballistics = {
        pos: new THREE.Vector3(0, balHeight, 0),
        vel: new THREE.Vector3(vx, vy, vz),
        acc: new THREE.Vector3(0, -balGravity, 0),
        trail: [new THREE.Vector3(0, balHeight, 0)],
        idealTrail: [],
        hitGround: false
      };

      const idealPts: THREE.Vector3[] = [];
      const tMax = (vy + Math.sqrt(vy * vy + 2 * balGravity * balHeight)) / balGravity + 0.1;
      for (let t = 0; t <= tMax; t += 0.05) {
        const x = vx * t;
        const y = balHeight + vy * t - 0.5 * balGravity * t * t;
        const z = vz * t;
        if (y < 0) break;
        idealPts.push(new THREE.Vector3(x, y, z));
      }
      simState.current.ballistics.idealTrail = idealPts;
    } else if (activeMode === 'pendulum') {
      const th1 = (penAngle1 * Math.PI) / 180;
      const th2 = (penAngle2 * Math.PI) / 180;
      simState.current.pendulum = {
        theta1: th1,
        theta2: th2,
        omega1: 0,
        omega2: 0,
        trail: []
      };
    } else if (activeMode === 'orbital') {
      const satSpeed = Math.sqrt(Math.max(1, orbG * orbCentralMass) / Math.max(1, orbSatRadius));
      const moonSpeed = satSpeed + Math.sqrt(Math.max(0.1, orbG * Math.max(0.1, orbSatMass)) / 5);
      simState.current.orbital = {
        centralPos: new THREE.Vector3(0, 0, 0),
        satPos: new THREE.Vector3(orbSatRadius, 0, 0),
        satVel: new THREE.Vector3(0, 0, satSpeed),
        moonPos: new THREE.Vector3(orbSatRadius + 5, 0, 0),
        moonVel: new THREE.Vector3(0, 0, moonSpeed),
        trail: [],
        moonTrail: []
      };
    } else if (activeMode === 'oscillator') {
      simState.current.oscillator = {
        x1: oscInitialX,
        v1: 0,
        a1: 0,
        waveHistory: []
      };
    } else if (activeMode === 'lorentz') {
      simState.current.lorentz = {
        pos: new THREE.Vector3(0, 5, 0),
        vel: new THREE.Vector3(lorVx, lorVy, lorVz),
        acc: new THREE.Vector3(),
        trail: []
      };
    } else if (activeMode === 'collision') {
      simState.current.collision = {
        pos1: new THREE.Vector3(-12, 0, 0),
        pos2: new THREE.Vector3(0, 0, 0),
        vel1: new THREE.Vector3(colVel1, 0, 0),
        vel2: new THREE.Vector3(colVel2, 0, 0)
      };
    } else if (activeMode === 'thermodynamics') {
      simState.current.thermodynamics = {
        particles: initGasParticles(thermoCount, thermoTemp),
        wallCollisions: 0
      };
    } else if (activeMode === 'nuclear_decay') {
      const initialNuclei = Array.from({ length: nucInitialN }, () => ({ decayed: false, tDecay: 0 }));
      simState.current.nuclear = { nuclei: initialNuclei, decayedCount: 0, history: [] };
    } else if (activeMode === 'capacitor_rc') {
      simState.current.rc = { vCap: rcState === 'charging' ? 0 : rcVoltage, history: [] };
    } else if (activeMode === 'gyroscope') {
      simState.current.gyro = { precessionAngle: 0, spinAngle: 0 };
    }
  };

  // Reset one mode's parameters back to their defaults.
  const resetParams = (mode: PhysicsMode) => {
    switch (mode) {
      case 'lever': setLevEffortDist(2.5); setLevLoadDist(1.2); setLevLoadMass(50); setLevEffortForce(250); break;
      case 'pulley': setPulCount(2); setPulLoadMass(40); break;
      case 'inclined_plane': setIncAngle(30); setIncMass(10); setIncFriction(0.15); break;
      case 'buoyancy': setBuoFluidDensity(1000); setBuoObjectDensity(650); setBuoObjectVolume(0.02); break;
      case 'reflection_refraction': setRefAngle(45); setRefN1(1.0); setRefN2(1.5); break;
      case 'shadow_eclipse': setShaSourceSize(25); setShaObstacleDist(140); setShaObstacleSize(40); break;
      case 'magnet_iron': setMagStrength(5.0); setMagPoleDist(120); break;
      case 'ballistics': setBalVelocity(50); setBalAngle(45); setBalAzimuth(0); setBalHeight(2); setBalMass(2.0); setBalGravity(9.81); setBalAirResist(true); setBalDragCoeff(0.47); setBalAirDensity(1.225); setBalRadius(0.15); break;
      case 'pendulum': setPenType('double'); setPenLength1(3.0); setPenLength2(2.0); setPenMass1(2.5); setPenMass2(1.5); setPenAngle1(110); setPenAngle2(80); setPenDamping(0.03); break;
      case 'orbital': setOrbG(10); setOrbCentralMass(3500); setOrbSatRadius(30); setOrbSatVelocity(34); setOrbSatMass(1); setOrbAddMoon(true); break;
      case 'oscillator': setOscMass(2.0); setOscSpringK(20.0); setOscDampingC(0.2); setOscDrivingF(3.0); setOscDrivingFreq(3.16); setOscInitialX(3.0); break;
      case 'collision': setColMass1(2.0); setColMass2(3.0); setColVel1(8.0); setColVel2(-4.0); setColRestitution(0.9); break;
      case 'wave_string': setStrFreq(2.5); setStrAmplitude(35); setStrTension(60); setStrBoundary('fixed'); break;
      case 'wave_optics': setOptWavelength(632.8); setOptSlitSeparation(0.25); setOptSlitWidth(0.05); setOptScreenDistance(1.5); break;
      case 'fluid_dynamics': setFluDensity(1000); setFluInletVel(2.5); setFluRadiusIn(0.12); setFluRadiusOut(0.06); break;
      case 'thermodynamics': setThermoTemp(320); setThermoCount(90); setThermoVolume(100); break;
      case 'electrostatics': setCharges([{ id: '1', x: -100, y: 0, q: 5 }, { id: '2', x: 100, y: 0, q: -5 }]); break;
      case 'circuits_rlc': setRlcResistance(15); setRlcInductance(0.2); setRlcCapacitance(100); setRlcVoltage(12); setRlcFrequency(35.5); break;
      case 'doppler_effect': setDopSourceSpeed(180); setDopFrequency(440); break;
      case 'capacitor_rc': setRcVoltage(12); setRcResistance(10); setRcCapacitance(470); setRcState('charging'); break;
      case 'photoelectric': setPeWavelength(250); setPeIntensity(80); setPeWorkFunction(2.3); setPeStoppingVoltage(2.6); break;
      case 'lorentz': setLorCharge(1.0); setLorMass(0.5); setLorVx(8.0); setLorVy(4.0); setLorVz(2.0); setLorBx(0.0); setLorBy(1.8); setLorBz(0.0); setLorEy(0.0); break;
      case 'black_hole': setBhMass(3.5); setBhBeamImpact(12.0); break;
      case 'coriolis': setCorOmega(1.5); setCorSpeed(12.0); break;
      case 'nuclear_decay': setNucHalfLife(4.0); setNucInitialN(100); break;
      case 'heat_conduction': setHeaConductivity(205); setHeaTempLeft(373); setHeaTempRight(273); break;
      case 'michelson': setMicWavelength(632.8); setMicMirrorDisplacement(1.2); break;
      case 'quantum_well': setQntLevel(2); setQntWellWidth(1.0); break;
      case 'cyclotron': setCycMagneticB(1.5); setCycVoltage(5.0); break;
      case 'gyroscope': setGyroSpinRate(180); setGyroMass(1.5); break;
      default: break;
    }
  };

  // Persist last settings per mode in localStorage.
  useEffect(() => {
    try {
      const raw = localStorage.getItem('intellisheet_physics_params');
      if (raw) {
        const o = JSON.parse(raw);
        // apply known keys
        if (o.levEffortDist !== undefined) setLevEffortDist(o.levEffortDist);
        if (o.levLoadDist !== undefined) setLevLoadDist(o.levLoadDist);
        if (o.levLoadMass !== undefined) setLevLoadMass(o.levLoadMass);
        if (o.levEffortForce !== undefined) setLevEffortForce(o.levEffortForce);
        if (o.pulCount !== undefined) setPulCount(o.pulCount);
        if (o.pulLoadMass !== undefined) setPulLoadMass(o.pulLoadMass);
        if (o.incAngle !== undefined) setIncAngle(o.incAngle);
        if (o.incMass !== undefined) setIncMass(o.incMass);
        if (o.incFriction !== undefined) setIncFriction(o.incFriction);
        if (o.buoFluidDensity !== undefined) setBuoFluidDensity(o.buoFluidDensity);
        if (o.buoObjectDensity !== undefined) setBuoObjectDensity(o.buoObjectDensity);
        if (o.buoObjectVolume !== undefined) setBuoObjectVolume(o.buoObjectVolume);
        if (o.refAngle !== undefined) setRefAngle(o.refAngle);
        if (o.refN1 !== undefined) setRefN1(o.refN1);
        if (o.refN2 !== undefined) setRefN2(o.refN2);
        if (o.shaSourceSize !== undefined) setShaSourceSize(o.shaSourceSize);
        if (o.shaObstacleDist !== undefined) setShaObstacleDist(o.shaObstacleDist);
        if (o.shaObstacleSize !== undefined) setShaObstacleSize(o.shaObstacleSize);
        if (o.magStrength !== undefined) setMagStrength(o.magStrength);
        if (o.magPoleDist !== undefined) setMagPoleDist(o.magPoleDist);
        if (o.balVelocity !== undefined) setBalVelocity(o.balVelocity);
        if (o.balAngle !== undefined) setBalAngle(o.balAngle);
        if (o.balAzimuth !== undefined) setBalAzimuth(o.balAzimuth);
        if (o.balHeight !== undefined) setBalHeight(o.balHeight);
        if (o.balMass !== undefined) setBalMass(o.balMass);
        if (o.balGravity !== undefined) setBalGravity(o.balGravity);
        if (o.balAirResist !== undefined) setBalAirResist(o.balAirResist);
        if (o.balDragCoeff !== undefined) setBalDragCoeff(o.balDragCoeff);
        if (o.balAirDensity !== undefined) setBalAirDensity(o.balAirDensity);
        if (o.balRadius !== undefined) setBalRadius(o.balRadius);
        if (o.penType !== undefined) setPenType(o.penType);
        if (o.penLength1 !== undefined) setPenLength1(o.penLength1);
        if (o.penLength2 !== undefined) setPenLength2(o.penLength2);
        if (o.penMass1 !== undefined) setPenMass1(o.penMass1);
        if (o.penMass2 !== undefined) setPenMass2(o.penMass2);
        if (o.penAngle1 !== undefined) setPenAngle1(o.penAngle1);
        if (o.penAngle2 !== undefined) setPenAngle2(o.penAngle2);
        if (o.penDamping !== undefined) setPenDamping(o.penDamping);
        if (o.orbG !== undefined) setOrbG(o.orbG);
        if (o.orbCentralMass !== undefined) setOrbCentralMass(o.orbCentralMass);
        if (o.orbSatRadius !== undefined) setOrbSatRadius(o.orbSatRadius);
        if (o.orbSatVelocity !== undefined) setOrbSatVelocity(o.orbSatVelocity);
        if (o.orbSatMass !== undefined) setOrbSatMass(o.orbSatMass);
        if (o.orbAddMoon !== undefined) setOrbAddMoon(o.orbAddMoon);
        if (o.oscMass !== undefined) setOscMass(o.oscMass);
        if (o.oscSpringK !== undefined) setOscSpringK(o.oscSpringK);
        if (o.oscDampingC !== undefined) setOscDampingC(o.oscDampingC);
        if (o.oscDrivingF !== undefined) setOscDrivingF(o.oscDrivingF);
        if (o.oscDrivingFreq !== undefined) setOscDrivingFreq(o.oscDrivingFreq);
        if (o.oscInitialX !== undefined) setOscInitialX(o.oscInitialX);
        if (o.colMass1 !== undefined) setColMass1(o.colMass1);
        if (o.colMass2 !== undefined) setColMass2(o.colMass2);
        if (o.colVel1 !== undefined) setColVel1(o.colVel1);
        if (o.colVel2 !== undefined) setColVel2(o.colVel2);
        if (o.colRestitution !== undefined) setColRestitution(o.colRestitution);
        if (o.strFreq !== undefined) setStrFreq(o.strFreq);
        if (o.strAmplitude !== undefined) setStrAmplitude(o.strAmplitude);
        if (o.strTension !== undefined) setStrTension(o.strTension);
        if (o.strBoundary !== undefined) setStrBoundary(o.strBoundary);
        if (o.optWavelength !== undefined) setOptWavelength(o.optWavelength);
        if (o.optSlitSeparation !== undefined) setOptSlitSeparation(o.optSlitSeparation);
        if (o.optSlitWidth !== undefined) setOptSlitWidth(o.optSlitWidth);
        if (o.optScreenDistance !== undefined) setOptScreenDistance(o.optScreenDistance);
        if (o.fluDensity !== undefined) setFluDensity(o.fluDensity);
        if (o.fluInletVel !== undefined) setFluInletVel(o.fluInletVel);
        if (o.fluRadiusIn !== undefined) setFluRadiusIn(o.fluRadiusIn);
        if (o.fluRadiusOut !== undefined) setFluRadiusOut(o.fluRadiusOut);
        if (o.thermoTemp !== undefined) setThermoTemp(o.thermoTemp);
        if (o.thermoCount !== undefined) setThermoCount(o.thermoCount);
        if (o.thermoVolume !== undefined) setThermoVolume(o.thermoVolume);
        if (o.dopSourceSpeed !== undefined) setDopSourceSpeed(o.dopSourceSpeed);
        if (o.dopFrequency !== undefined) setDopFrequency(o.dopFrequency);
        if (o.rcVoltage !== undefined) setRcVoltage(o.rcVoltage);
        if (o.rcResistance !== undefined) setRcResistance(o.rcResistance);
        if (o.rcCapacitance !== undefined) setRcCapacitance(o.rcCapacitance);
        if (o.rcState !== undefined) setRcState(o.rcState);
        if (o.peWavelength !== undefined) setPeWavelength(o.peWavelength);
        if (o.peIntensity !== undefined) setPeIntensity(o.peIntensity);
        if (o.peWorkFunction !== undefined) setPeWorkFunction(o.peWorkFunction);
        if (o.peStoppingVoltage !== undefined) setPeStoppingVoltage(o.peStoppingVoltage);
        if (o.lorCharge !== undefined) setLorCharge(o.lorCharge);
        if (o.lorMass !== undefined) setLorMass(o.lorMass);
        if (o.lorVx !== undefined) setLorVx(o.lorVx);
        if (o.lorVy !== undefined) setLorVy(o.lorVy);
        if (o.lorVz !== undefined) setLorVz(o.lorVz);
        if (o.lorBx !== undefined) setLorBx(o.lorBx);
        if (o.lorBy !== undefined) setLorBy(o.lorBy);
        if (o.lorBz !== undefined) setLorBz(o.lorBz);
        if (o.lorEy !== undefined) setLorEy(o.lorEy);
        if (o.bhMass !== undefined) setBhMass(o.bhMass);
        if (o.bhBeamImpact !== undefined) setBhBeamImpact(o.bhBeamImpact);
        if (o.corOmega !== undefined) setCorOmega(o.corOmega);
        if (o.corSpeed !== undefined) setCorSpeed(o.corSpeed);
        if (o.nucHalfLife !== undefined) setNucHalfLife(o.nucHalfLife);
        if (o.nucInitialN !== undefined) setNucInitialN(o.nucInitialN);
        if (o.heaConductivity !== undefined) setHeaConductivity(o.heaConductivity);
        if (o.heaTempLeft !== undefined) setHeaTempLeft(o.heaTempLeft);
        if (o.heaTempRight !== undefined) setHeaTempRight(o.heaTempRight);
        if (o.micWavelength !== undefined) setMicWavelength(o.micWavelength);
        if (o.micMirrorDisplacement !== undefined) setMicMirrorDisplacement(o.micMirrorDisplacement);
        if (o.qntLevel !== undefined) setQntLevel(o.qntLevel);
        if (o.qntWellWidth !== undefined) setQntWellWidth(o.qntWellWidth);
        if (o.cycMagneticB !== undefined) setCycMagneticB(o.cycMagneticB);
        if (o.cycVoltage !== undefined) setCycVoltage(o.cycVoltage);
        if (o.gyroSpinRate !== undefined) setGyroSpinRate(o.gyroSpinRate);
        if (o.gyroMass !== undefined) setGyroMass(o.gyroMass);
      }
    } catch { /* ignore */ }
  }, []);

  // Save settings whenever they change.
  useEffect(() => {
    try {
      const o = {
        levEffortDist, levLoadDist, levLoadMass, levEffortForce,
        pulCount, pulLoadMass,
        incAngle, incMass, incFriction,
        buoFluidDensity, buoObjectDensity, buoObjectVolume,
        refAngle, refN1, refN2,
        shaSourceSize, shaObstacleDist, shaObstacleSize,
        magStrength, magPoleDist,
        balVelocity, balAngle, balAzimuth, balHeight, balMass, balGravity, balAirResist, balDragCoeff, balAirDensity, balRadius,
        penType, penLength1, penLength2, penMass1, penMass2, penAngle1, penAngle2, penDamping,
        orbG, orbCentralMass, orbSatRadius, orbSatVelocity, orbSatMass, orbAddMoon,
        oscMass, oscSpringK, oscDampingC, oscDrivingF, oscDrivingFreq, oscInitialX,
        colMass1, colMass2, colVel1, colVel2, colRestitution,
        strFreq, strAmplitude, strTension, strBoundary,
        optWavelength, optSlitSeparation, optSlitWidth, optScreenDistance,
        fluDensity, fluInletVel, fluRadiusIn, fluRadiusOut,
        thermoTemp, thermoCount, thermoVolume,
        dopSourceSpeed, dopFrequency,
        rcVoltage, rcResistance, rcCapacitance, rcState,
        peWavelength, peIntensity, peWorkFunction, peStoppingVoltage,
        lorCharge, lorMass, lorVx, lorVy, lorVz, lorBx, lorBy, lorBz, lorEy,
        bhMass, bhBeamImpact,
        corOmega, corSpeed,
        nucHalfLife, nucInitialN,
        heaConductivity, heaTempLeft, heaTempRight,
        micWavelength, micMirrorDisplacement,
        qntLevel, qntWellWidth,
        cycMagneticB, cycVoltage,
        gyroSpinRate, gyroMass
      };
      localStorage.setItem('intellisheet_physics_params', JSON.stringify(o));
    } catch { /* private mode */ }
  });

  useEffect(() => {
    resetSimulation();
  }, [activeMode, balViewMode]);

  // Telemetry text updates at most about 11 times a second. Sending a new
  // object every frame re-renders the whole page 60 times a second and
  // steals frame time from the 3D canvas. The 2D loop already throttled;
  // the 3D loop did not, which is why the gyroscope slowed down over time.
  const lastTeleRef = useRef(0);
  const updateTelemetryState = (
    time: number,
    ke: number,
    pe: number,
    pos: THREE.Vector3,
    vMag: number,
    aMag: number,
    customs?: { custom1Name?: string; custom1Val?: string; custom2Name?: string; custom2Val?: string; custom3Name?: string; custom3Val?: string }
  ) => {
    const now = performance.now();
    if (now - lastTeleRef.current < 200) return;
    lastTeleRef.current = now;
    setTelemetry({
      time,
      kineticE: Math.max(0, ke),
      potentialE: Math.max(0, pe),
      totalE: Math.max(0, ke + pe),
      posX: pos.x,
      posY: pos.y,
      posZ: pos.z,
      velMag: vMag,
      accMag: aMag,
      custom1Name: customs?.custom1Name || '',
      custom1Val: customs?.custom1Val || '',
      custom2Name: customs?.custom2Name || '',
      custom2Val: customs?.custom2Val || '',
      custom3Name: customs?.custom3Name || '',
      custom3Val: customs?.custom3Val || ''
    });
  };

  // ---------------------------------------------------------------------------
  // 3D THREE.JS ANIMATION LOOP
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!is3DMode) return;

    let lastTime = performance.now();
    const GYRO_POS = new THREE.Vector3(0, 4.15, 0);
    const idealVecs: THREE.Vector3[] = Array.from({ length: 220 }, () => new THREE.Vector3());
    const UP = new THREE.Vector3(0, 1, 0);
    const tmp = new THREE.Vector3();
    const accVec = new THREE.Vector3();

    const animate = (now: number) => {
      animFrameId.current = requestAnimationFrame(animate);

      if (!pageVisible.current || !inView3dRef.current) {
        lastTime = now;
        return;
      }

      const delta = (now - lastTime) / 1000;
      lastTime = now;

      const live = liveRef.current;
      let dt = Math.min(delta, 0.1) * (live.isPlaying ? live.simSpeed : 0);
      if (!live.isPlaying && stepRequestRef.current) dt = Math.min(delta, 0.1) * live.simSpeed;
      stepRequestRef.current = false;

      if (!simState.current.time) simState.current.time = 0;
      simState.current.time += dt;
      const simTime = simState.current.time;

      // Smooth camera: ease the current values toward the goal values.
      const goal = cameraSpherical.current;
      const cur = cameraCurrent.current;
      const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 7);
      cur.radius += (goal.radius - cur.radius) * ease;
      cur.phi += (goal.phi - cur.phi) * ease;
      const thetaDiff = ((goal.theta - cur.theta + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      cur.theta += thetaDiff * ease;
      cameraTargetCurrent.current.lerp(cameraTarget.current, ease);
      updateCameraPosition();

      const G = refs3dRef.current;
      if (!G) return;
      G.ballistics.group.visible = live.activeMode === 'ballistics';
      G.orbital.group.visible = live.activeMode === 'orbital';
      G.gyroscope.group.visible = live.activeMode === 'gyroscope';

      // 1. BALLISTICS (3D)
      if (live.activeMode === 'ballistics') {
        const bState = simState.current.ballistics;
        const B = G.ballistics;
        if (bState) {
          if (!bState.hitGround && dt > 0) {
            const area = Math.PI * live.balRadius * live.balRadius;
            const kDrag = live.balAirResist ? 0.5 * live.balAirDensity * live.balDragCoeff * area : 0;
            const calcAcc = (v: THREE.Vector3) => {
              const speed = v.length();
              if (speed < 0.0001) return new THREE.Vector3(0, -live.balGravity, 0);
              const dragAcc = v.clone().normalize().multiplyScalar(-(kDrag / Math.max(0.05, live.balMass)) * speed * speed);
              dragAcc.y -= live.balGravity;
              return dragAcc;
            };
            const subDt = dt / 20;
            for (let step = 0; step < 20; step++) {
              if (bState.hitGround) break;
              const acc = calcAcc(bState.vel);
              bState.vel.addScaledVector(acc, subDt);
              bState.pos.addScaledVector(bState.vel, subDt);
              bState.acc = acc;
              if (bState.pos.y <= live.balRadius) {
                bState.pos.y = live.balRadius;
                bState.vel.set(0, 0, 0);
                bState.hitGround = true;
                triggerSparks(bState.pos.clone(), 30);
                break;
              }
            }
            if (bState.trail.length === 0 || bState.trail[bState.trail.length - 1].distanceTo(bState.pos) > 0.3) {
              bState.trail.push(bState.pos.clone());
              if (bState.trail.length > 600) bState.trail.shift();
            }
          }

          const az = (live.balAzimuth * Math.PI) / 180;
          const el = (live.balAngle * Math.PI) / 180;
          B.barrelGroup.position.set(0, Math.max(0.6, live.balHeight), 0);
          B.barrelGroup.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize());
          B.ball.position.copy(bState.pos);
          B.ball.scale.setScalar(Math.max(0.05, live.balRadius));

          B.trail.line.visible = live.showTrails;
          B.ideal.line.visible = live.showTrails;
          if (live.showTrails) {
            pushTrail(B.trail, bState.trail);
            const vx = live.balVelocity * Math.cos(el) * Math.cos(az);
            const vy = live.balVelocity * Math.sin(el);
            const vz = live.balVelocity * Math.cos(el) * Math.sin(az);
            const g = Math.max(0.1, live.balGravity);
            const tMax = (vy + Math.sqrt(vy * vy + 2 * g * live.balHeight)) / g;
            let n = 0;
            for (let i = 0; i < 220; i++) {
              const t = (i / 219) * tMax;
              const y = live.balHeight + vy * t - 0.5 * g * t * t;
              if (y < 0) break;
              idealVecs[n++].set(vx * t, y, vz * t);
            }
            pushTrail(B.ideal, idealVecs.slice(0, n));
          }

          const sd = sparkDataRef.current;
          if (dt > 0) {
            for (let i = sd.length - 1; i >= 0; i--) {
              const sp = sd[i];
              sp.life -= dt * 1.3;
              if (sp.life <= 0) { sd.splice(i, 1); continue; }
              sp.vel.y -= 6 * dt;
              sp.pos.addScaledVector(sp.vel, dt);
              if (sp.pos.y < 0.08) { sp.pos.y = 0.08; sp.vel.y *= -0.35; sp.vel.x *= 0.7; sp.vel.z *= 0.7; }
            }
          }
          const sArr = B.sparkAttr.array as Float32Array;
          for (let i = 0; i < 240; i++) {
            if (i < sd.length) { sArr[i * 3] = sd[i].pos.x; sArr[i * 3 + 1] = sd[i].pos.y; sArr[i * 3 + 2] = sd[i].pos.z; }
            else sArr[i * 3 + 1] = -999;
          }
          B.sparkAttr.needsUpdate = true;

          const spd = bState.vel.length();
          updateTelemetryState(simTime, 0.5 * live.balMass * spd * spd, live.balMass * live.balGravity * bState.pos.y, bState.pos, spd, live.balGravity, {
            custom1Name: 'Speed', custom1Val: `${spd.toFixed(2)} m/s`,
            custom2Name: 'Height', custom2Val: `${bState.pos.y.toFixed(2)} m`,
            custom3Name: 'Range', custom3Val: `${Math.hypot(bState.pos.x, bState.pos.z).toFixed(2)} m`
          });
        }
      }
      // 2. ORBITAL (3D)
      else if (live.activeMode === 'orbital') {
        const oState = simState.current.orbital;
        const O = G.orbital;
        if (oState) {
          if (dt > 0) {
            const steps = Math.min(2, Math.max(1, Math.round(dt / 0.016)));
            const h = dt / steps;
            const mu = Math.max(1, live.orbG * live.orbCentralMass);
            for (let step = 0; step < steps; step++) {
              tmp.copy(oState.satPos).sub(oState.centralPos);
              const r = Math.max(0.5, tmp.length());
              oState.satVel.addScaledVector(tmp.normalize(), -(mu / (r * r)) * h);
              oState.satPos.addScaledVector(oState.satVel, h);
              if (live.orbAddMoon && oState.moonPos) {
                accVec.set(0, 0, 0);
                tmp.copy(oState.moonPos).sub(oState.centralPos);
                const rm = Math.max(0.5, tmp.length());
                accVec.addScaledVector(tmp.normalize(), -(mu / (rm * rm)));
                tmp.copy(oState.moonPos).sub(oState.satPos);
                const rd = Math.max(0.3, tmp.length());
                accVec.addScaledVector(tmp.normalize(), -(Math.max(0.1, live.orbG * live.orbSatMass) / (rd * rd)));
                oState.moonVel.addScaledVector(accVec, h);
                oState.moonPos.addScaledVector(oState.moonVel, h);
              }
            }
            if (live.showTrails) {
              oState.trail.push(oState.satPos.clone());
              if (oState.trail.length > 10) oState.trail.shift();
              if (oState.moonTrail) {
                oState.moonTrail.push(oState.moonPos.clone());
                if (oState.moonTrail.length > 8) oState.moonTrail.shift();
              }
            }
          }
          O.sat.position.copy(oState.satPos);
          O.moon.visible = !!live.orbAddMoon;
          if (oState.moonPos) O.moon.position.copy(oState.moonPos);
          O.ring.scale.setScalar(Math.max(1, live.orbSatRadius));
          O.trail.line.visible = live.showTrails;
          O.moonTrail.line.visible = live.showTrails && !!live.orbAddMoon;
          O.ring.visible = live.showTrails;
          if (live.showTrails) {
            pushTrail(O.trail, oState.trail);
            if (oState.moonTrail) pushTrail(O.moonTrail, oState.moonTrail);
          }
          const rNow = Math.max(0.5, oState.satPos.distanceTo(oState.centralPos));
          const mu = Math.max(1, live.orbG * live.orbCentralMass);
          const period = 2 * Math.PI * Math.sqrt((rNow * rNow * rNow) / mu);
          updateTelemetryState(simTime, 0.5 * live.orbSatMass * oState.satVel.lengthSq(), (mu * live.orbSatMass) / rNow, oState.satPos, oState.satVel.length(), mu / (rNow * rNow), {
            custom1Name: 'Orbital Speed', custom1Val: `${oState.satVel.length().toFixed(2)} m/s`,
            custom2Name: 'Orbital Period', custom2Val: `${period.toFixed(1)} s`,
            custom3Name: 'Distance', custom3Val: `${rNow.toFixed(1)} m`
          });
        }
      }
      // 3. GYROSCOPE (3D)
      else if (live.activeMode === 'gyroscope') {
        const gState = simState.current.gyro;
        const Gy = G.gyroscope;
        if (gState) {
          if (dt > 0) {
            const torque = live.gyroMass * 9.81 * 3.0;
            const inertia = 0.5 * live.gyroMass * 2.5 * 2.5;
            const precFreq = torque / Math.max(0.1, inertia * Math.max(1, live.gyroSpinRate));
            gState.precessionAngle += precFreq * dt;
            gState.spinAngle += live.gyroSpinRate * dt;
          }
          Gy.prec.rotation.y = gState.precessionAngle;
          Gy.spin.rotation.y = gState.spinAngle;
          updateTelemetryState(simTime, 0.5 * (0.5 * live.gyroMass * 2.5 * 2.5) * live.gyroSpinRate * live.gyroSpinRate, live.gyroMass * 9.81 * 2.0, GYRO_POS, live.gyroSpinRate, 9.81, {
            custom1Name: 'Spin Rate ω_s',
            custom1Val: `${live.gyroSpinRate.toFixed(1)} rad/s`,
            custom2Name: 'Precession Freq Ω_p',
            custom2Val: `${((live.gyroMass * 9.81 * 3.0) / (0.5 * live.gyroMass * 2.5 * 2.5 * Math.max(1, live.gyroSpinRate))).toFixed(3)} rad/s`,
            custom3Name: 'Angular Momentum L',
            custom3Val: `${(0.5 * live.gyroMass * 2.5 * 2.5 * live.gyroSpinRate).toFixed(2)} kg·m²/s`
          });
        }
      }

      if (rendererRef.current && sceneRef.current && cameraRef.current && is3DMode) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };

    animFrameId.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      animFrameId.current = null;
    };
  }, [is3DMode]);

  // ---------------------------------------------------------------------------
  // 2D HTML5 CANVAS RENDER LOOP
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!is2DMode || !canvas2dRef.current) return;

    const canvas = canvas2dRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId: number;
    let lastClock = performance.now();
    let lastDraw = lastClock;
    let lastTele = 0;

    const render2D = () => {
      frameId = requestAnimationFrame(render2D);

      // Do no work at all while the tab is in the background or off screen.
      if (!pageVisible.current || !inView2dRef.current) {
        lastClock = performance.now();
        return;
      }

      // The 2D view keeps its own clock so its scenes animate on their own.
      const live2 = liveRef.current;
      const clockNow = performance.now();
      const clockDt = Math.min((clockNow - lastClock) / 1000, 0.1) * (live2.isPlaying ? live2.simSpeed : 0);
      const drawDt = Math.min((clockNow - lastDraw) / 1000, 0.1);
      const teleDue = clockNow - lastTele > 90;
      if (teleDue) lastTele = clockNow;
      lastClock = clockNow;
      simState.current.time = (simState.current.time || 0) + clockDt;

      const dpr = window.innerWidth < 1024 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      const width = canvas.parentElement?.clientWidth || window.innerWidth;
      const height = canvas.parentElement?.clientHeight || window.innerHeight;

      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (Math.abs(canvas.width - targetW) > 2 || Math.abs(canvas.height - targetH) > 2) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const tele = (...args: Parameters<typeof updateTelemetryState>) => {
        if (teleDue) updateTelemetryState(...args);
      };

      const isLight2 = live2.theme === 'light';
      // Background + vignette are drawn into a cache canvas once per size/theme/grid state.
      // (Grid is cached together with them, see below.)

      const centerX = width * 0.5;
      const centerY = height * 0.5;
      const U = Math.max(0.55, Math.min(1, Math.min(width, height) / 560));
      const topSafe = height * 0.16;
      const bottomSafe = height * 0.3;

      // Draw (and cache) background, vignette and grid once per size/theme/grid state.
      const cacheKey = `${width}x${height}|${isLight2}|${live2.showGrid}|${U.toFixed(3)}`;
      if (!bgCacheRef.current || bgCacheRef.current.key !== cacheKey) {
        const c = document.createElement('canvas');
        c.width = width;
        c.height = height;
        const cctx = c.getContext('2d');
        if (cctx) {
          const bgGrad = cctx.createLinearGradient(0, 0, 0, height);
          if (isLight2) { bgGrad.addColorStop(0, '#eef3f8'); bgGrad.addColorStop(1, '#dbe7f2'); }
          else { bgGrad.addColorStop(0, '#070b12'); bgGrad.addColorStop(1, '#0a1220'); }
          cctx.fillStyle = bgGrad;
          cctx.fillRect(0, 0, width, height);
          const vig = cctx.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.35, width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(1, isLight2 ? 'rgba(15,23,42,0.08)' : 'rgba(0,0,0,0.35)');
          cctx.fillStyle = vig;
          cctx.fillRect(0, 0, width, height);
          if (live2.showGrid) {
            cctx.strokeStyle = isLight2 ? 'rgba(91,113,134,0.10)' : 'rgba(148,163,184,0.07)';
            cctx.lineWidth = 1;
            const gs = 36 * U;
            cctx.beginPath();
            for (let x = (width / 2) % gs; x < width; x += gs) { cctx.moveTo(x, 0); cctx.lineTo(x, height); }
            for (let y = (height / 2) % gs; y < height; y += gs) { cctx.moveTo(0, y); cctx.lineTo(width, y); }
            cctx.stroke();
          }
        }
        bgCacheRef.current = { key: cacheKey, canvas: c };
      }
      if (bgCacheRef.current) ctx.drawImage(bgCacheRef.current.canvas, 0, 0, width, height);
      const darkLine = isLight2 ? '#5b7186' : '#94a3b8';
      const showVectors = live2.showVectors;
      const showTrails = live2.showTrails;
      const rr = (x: number, y: number, w: number, h: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      };
      const arrow2 = (x1: number, y1: number, x2: number, y2: number, color: string) => {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 10 * Math.cos(ang - 0.42), y2 - 10 * Math.sin(ang - 0.42));
        ctx.lineTo(x2 - 10 * Math.cos(ang + 0.42), y2 - 10 * Math.sin(ang + 0.42));
        ctx.closePath(); ctx.fill();
      };

      // Grid is cached above; nothing to draw here.

      // -----------------------------------------------------------------------
      // SCENE CHROME: title row + stat strip (premium look for every 2D scene)
      // -----------------------------------------------------------------------
      const MODE_META: Record<string, { name: string; desc: string }> = {
        lever: { name: 'Archimedes Lever', desc: 'Torque balance and mechanical advantage' },
        pulley: { name: 'Block & Tackle Pulley', desc: 'Reduce effort with multi-rope wheels' },
        inclined_plane: { name: 'Inclined Plane Ramp', desc: 'Angle, friction and normal force' },
        buoyancy: { name: 'Archimedes Buoyancy', desc: 'Float or sink by density' },
        reflection_refraction: { name: "Snell's Refraction", desc: 'Light across glass and water' },
        shadow_eclipse: { name: 'Shadow Umbra & Penumbra', desc: 'Eclipse shadow profiles' },
        magnet_iron: { name: 'Bar Magnet Fields', desc: 'Dipole field and iron filings' },
        ballistics: { name: 'Projectile Motion', desc: 'RK4 ballistics with air drag' },
        pendulum: { name: 'Chaotic Pendulum', desc: 'Double pendulum chaos' },
        orbital: { name: 'Keplerian Orbits', desc: 'Gravitational N-body orbits' },
        oscillator: { name: 'Driven Resonance', desc: 'Mass-spring damper resonance' },
        collision: { name: '1D Elastic Collisions', desc: 'Momentum and restitution' },
        wave_string: { name: 'Transverse String Waves', desc: 'Standing wave harmonics' },
        wave_optics: { name: "Young's Double Slit", desc: 'Interference fringes' },
        fluid_dynamics: { name: 'Venturi Bernoulli Fluid', desc: 'Pipe constriction pressure drop' },
        thermodynamics: { name: 'Ideal Gas Kinetic Law', desc: 'Maxwell-Boltzmann speeds' },
        electrostatics: { name: 'Coulomb Charge Grid', desc: 'Electric field vectors' },
        circuits_rlc: { name: 'RLC AC Circuit', desc: 'Resonance and impedance' },
        doppler_effect: { name: 'Acoustic Doppler Shift', desc: 'Frequency shifts and Mach cone' },
        capacitor_rc: { name: 'Capacitor RC Transient', desc: 'Charging and discharging' },
        photoelectric: { name: 'Photoelectric Effect', desc: 'Photon energy and work function' },
        lorentz: { name: 'Relativistic Lorentz Force', desc: 'Helical trajectories in E and B' },
        black_hole: { name: 'Black Hole Lensing', desc: 'Photon deflection and accretion' },
        coriolis: { name: 'Coriolis Force Frame', desc: 'Rotating frame deflection' },
        nuclear_decay: { name: 'Radioactive Decay Chain', desc: 'Half-life and daughter atoms' },
        heat_conduction: { name: '1D Fourier Heat Diffusion', desc: 'Transient heat equation' },
        michelson: { name: 'Michelson Interferometer', desc: 'Sub-micron interference rings' },
        quantum_well: { name: '1D Infinite Quantum Well', desc: 'Wavefunctions and probability' },
        cyclotron: { name: 'Cyclotron Accelerator', desc: 'RF gap acceleration spiral' },
        gyroscope: { name: 'Gyroscopic Precession', desc: 'Precession and angular momentum' }
      };
      const meta = MODE_META[activeMode] || { name: activeMode, desc: '' };
      // Title row
      ctx.fillStyle = isLight2 ? 'rgba(15,23,42,0.85)' : 'rgba(226,232,240,0.92)';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(meta.name, 14, 12);
      ctx.fillStyle = isLight2 ? 'rgba(71,85,105,0.9)' : 'rgba(148,163,184,0.9)';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(meta.desc, 14, 30);
      // Stat strip at bottom
      const stripY = height - 34;
      ctx.fillStyle = isLight2 ? 'rgba(255,255,255,0.7)' : 'rgba(15,23,42,0.7)';
      rr(10, stripY, width - 20, 26, 10);
      ctx.fill();
      ctx.strokeStyle = isLight2 ? 'rgba(91,113,134,0.25)' : 'rgba(148,163,184,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = isLight2 ? 'rgba(15,23,42,0.85)' : 'rgba(226,232,240,0.9)';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      const stripText = [telemetry.custom1Name && telemetry.custom1Val ? `${telemetry.custom1Name}: ${telemetry.custom1Val}` : '', telemetry.custom2Name && telemetry.custom2Val ? `${telemetry.custom2Name}: ${telemetry.custom2Val}` : '', telemetry.custom3Name && telemetry.custom3Val ? `${telemetry.custom3Name}: ${telemetry.custom3Val}` : ''].filter(Boolean).join('   ·   ');
      ctx.fillText(stripText || 'Live simulation', 20, stripY + 13);
      ctx.textBaseline = 'alphabetic';

      // =======================================================================
      // 1. LEVER & MECHANICAL ADVANTAGE
      // =======================================================================
      if (activeMode === 'lever') {
        const fulcrumX = centerX;
        const fulcrumY = centerY + 30 * U;
        const beamLen = Math.min(380, width - 40) * U;
        const pxPerM = (beamLen / 2) / 2.6;

        // Fulcrum (shaded triangle with gradient + contact shadow)
        const fulGrad = ctx.createLinearGradient(fulcrumX, fulcrumY, fulcrumX, fulcrumY + 50);
        fulGrad.addColorStop(0, isLight2 ? '#94a3b8' : '#475569');
        fulGrad.addColorStop(1, isLight2 ? '#475569' : '#1e293b');
        ctx.fillStyle = fulGrad;
        ctx.beginPath();
        ctx.moveTo(fulcrumX, fulcrumY);
        ctx.lineTo(fulcrumX - 25 * U, fulcrumY + 50 * U);
        ctx.lineTo(fulcrumX + 25 * U, fulcrumY + 50 * U);
        ctx.closePath();
        ctx.fill();
        // contact shadow under fulcrum
        const fsh = ctx.createRadialGradient(fulcrumX, fulcrumY + 52 * U, 2, fulcrumX, fulcrumY + 52 * U, 30 * U);
        fsh.addColorStop(0, isLight2 ? 'rgba(15,23,42,0.25)' : 'rgba(0,0,0,0.5)');
        fsh.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fsh;
        ctx.beginPath(); ctx.ellipse(fulcrumX, fulcrumY + 52 * U, 32 * U, 6 * U, 0, 0, Math.PI * 2); ctx.fill();

        // Beam Calculation: Torque balance T_eff = F_e * d_e, T_load = m_l * g * d_l
        const loadTorque = levLoadMass * 9.81 * levLoadDist;
        const effortTorque = levEffortForce * levEffortDist;
        const netTorque = effortTorque - loadTorque;
        const tiltAngle = Math.max(-0.25, Math.min(0.25, -netTorque * 0.0005));

        ctx.save();
        ctx.translate(fulcrumX, fulcrumY);
        ctx.rotate(tiltAngle);

        // Wooden Beam (gradient + inner highlight)
        const beamGrad = ctx.createLinearGradient(0, -10 * U, 0, 10 * U);
        beamGrad.addColorStop(0, '#d97706');
        beamGrad.addColorStop(0.5, '#b45309');
        beamGrad.addColorStop(1, '#7c2d12');
        ctx.fillStyle = beamGrad;
        rr(-beamLen / 2, -10 * U, beamLen, 20 * U, 6 * U); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.5;
        rr(-beamLen / 2 + 1, -9 * U, beamLen - 2, 6 * U, 4 * U); ctx.stroke();

        // Load Box (Left side) shaded
        const loadPx = Math.max(-beamLen / 2 + 30 * U, Math.min(-10 * U, -levLoadDist * pxPerM));
        const loadGrad = ctx.createLinearGradient(loadPx, -52 * U, loadPx, -10 * U);
        loadGrad.addColorStop(0, '#f87171');
        loadGrad.addColorStop(1, '#b91c1c');
        ctx.fillStyle = loadGrad;
        rr(loadPx - 25 * U, -52 * U, 50 * U, 42 * U, 7 * U); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${12 * U}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${levLoadMass} kg`, loadPx, -28 * U);
        // inner highlight
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        rr(loadPx - 20 * U, -48 * U, 40 * U, 12 * U, 4 * U); ctx.fill();

        // Effort Force Arrow (Right side)
        const effortPx = Math.min(beamLen / 2 - 8 * U, levEffortDist * pxPerM);
        if (showVectors) arrow2(effortPx, -62 * U, effortPx, -12 * U, '#38bdf8');

        ctx.restore();

        ctx.strokeStyle = darkLine; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(fulcrumX - beamLen * 0.62, fulcrumY + 52 * U); ctx.lineTo(fulcrumX + beamLen * 0.62, fulcrumY + 52 * U); ctx.stroke();

        // MA Readout
        const ma = levEffortDist / levLoadDist;
        const reqForce = loadTorque / levEffortDist;

        updateTelemetryState(0, 0, 0, new THREE.Vector3(levEffortDist, levLoadDist, 0), levEffortForce, 9.81, {
          custom1Name: 'Mechanical Advantage MA',
          custom1Val: `${ma.toFixed(2)}x`,
          custom2Name: 'Required Effort Force',
          custom2Val: `${reqForce.toFixed(1)} N`,
          custom3Name: 'Torque Status',
          custom3Val: netTorque >= 0 ? 'Lifting Load!' : 'Underpowered'
        });
      }

      // =======================================================================
      // 2. PULLEY SYSTEMS
      // =======================================================================
      else if (activeMode === 'pulley') {
        const px = centerX;
        const py = topSafe + 60 * U;
        const loadY = Math.min(py + height * 0.34, height - bottomSafe - 70 * U);

        // Top Beam (shaded)
        const beamGrad = ctx.createLinearGradient(0, py - 44 * U, 0, py - 28 * U);
        beamGrad.addColorStop(0, isLight2 ? '#94a3b8' : '#475569');
        beamGrad.addColorStop(1, isLight2 ? '#475569' : '#1e293b');
        ctx.fillStyle = beamGrad;
        rr(px - 150 * U, py - 44 * U, 300 * U, 16 * U, 7 * U); ctx.fill();

        // Draw Pulley Wheels (shaded)
        const wheelR = 20 * U;
        for (let i = 0; i < pulCount; i++) {
          const offset = (i - (pulCount - 1) / 2) * 50 * U;
          const wg = ctx.createRadialGradient(px + offset - 4, py - 4, 2, px + offset, py, wheelR);
          wg.addColorStop(0, isLight2 ? '#f1f5f9' : '#475569');
          wg.addColorStop(1, isLight2 ? '#94a3b8' : '#0f172a');
          ctx.fillStyle = wg;
          ctx.beginPath(); ctx.arc(px + offset, py, wheelR, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = isLight2 ? '#64748b' : '#94a3b8';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = isLight2 ? '#1e293b' : '#cbd5e1';
          ctx.beginPath(); ctx.arc(px + offset, py, 4 * U, 0, Math.PI * 2); ctx.fill();
        }

        // Ropes (crisp gradient strokes)
        const ropeOff = Math.max(30 * U, ((pulCount - 1) / 2) * 50 * U);
        const ropeGrad = ctx.createLinearGradient(px - ropeOff, py, px + ropeOff, py);
        ropeGrad.addColorStop(0, '#f59e0b');
        ropeGrad.addColorStop(1, '#d97706');
        ctx.strokeStyle = ropeGrad;
        ctx.lineWidth = 3 * U;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - ropeOff, py - wheelR - 12 * U);
        ctx.lineTo(px - ropeOff, loadY);
        ctx.lineTo(px + ropeOff, loadY);
        ctx.lineTo(px + ropeOff, py - wheelR - 12 * U);
        ctx.stroke();

        // Load Weight (shaded)
        const loadGrad = ctx.createLinearGradient(px, loadY, px, loadY + 52 * U);
        loadGrad.addColorStop(0, '#7dd3fc');
        loadGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = loadGrad;
        rr(px - 42 * U, loadY, 84 * U, 52 * U, 8 * U); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${14 * U}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${pulLoadMass} kg`, px, loadY + 33 * U);

        const effortN = (pulLoadMass * 9.81) / pulCount;

        updateTelemetryState(0, 0, pulLoadMass * 9.81 * 2.0, new THREE.Vector3(0, loadY, 0), 0, 9.81, {
          custom1Name: 'Pulleys Count N',
          custom1Val: `${pulCount}`,
          custom2Name: 'Ideal Mech Advantage',
          custom2Val: `${pulCount}x`,
          custom3Name: 'Effort Force Required',
          custom3Val: `${effortN.toFixed(1)} N`
        });
      }

      // =======================================================================
      // 3. INCLINED PLANE & FRICTION
      // =======================================================================
      else if (activeMode === 'inclined_plane') {
        const rad = (incAngle * Math.PI) / 180;
        const baseW = Math.min(380, width - 60) * Math.max(0.7, U);
        const rampH = Math.min(baseW * Math.tan(rad), height * 0.42);
        const startX = centerX - baseW / 2;
        const startY = Math.min(height - bottomSafe, centerY + rampH + 46 * U);

        // Ramp Wedge (gradient)
        const tipX = startX, tipY = startY - rampH;
        const rampGrad = ctx.createLinearGradient(tipX, tipY, startX + baseW, startY);
        rampGrad.addColorStop(0, isLight2 ? '#bfdbfe' : '#1e3a5f');
        rampGrad.addColorStop(1, isLight2 ? '#e0f2fe' : '#0f172a');
        ctx.fillStyle = rampGrad;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tipX, startY);
        ctx.lineTo(startX + baseW, startY);
        ctx.lineTo(tipX, tipY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sliding Block sits ON the slope line (its bottom edge touches the ramp)
        const slopeLen = Math.hypot(baseW, rampH);
        const slopeAng = Math.atan2(rampH, baseW);
        const blockDist = Math.min(slopeLen * 0.52, 190 * U);
        const bw = 52 * U, bh = 40 * U;
        const bx = tipX + Math.cos(slopeAng) * blockDist;
        const by = tipY + Math.sin(slopeAng) * blockDist;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-slopeAng);
        const blockGrad = ctx.createLinearGradient(0, -bh, 0, 0);
        blockGrad.addColorStop(0, '#fca5a5');
        blockGrad.addColorStop(1, '#b91c1c');
        ctx.fillStyle = blockGrad;
        rr(-bw / 2, -bh, bw, bh, 6 * U); ctx.fill();
        // contact shadow
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(0, 2, bw * 0.45, 4 * U, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${11 * U}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`${incMass} kg`, 0, -bh / 2 + 4 * U);
        ctx.restore();

        if (showVectors) {
          const nLen = 52 * U;
          arrow2(bx, by - bh * 0.4, bx - Math.sin(slopeAng) * nLen, by - bh * 0.4 - Math.cos(slopeAng) * nLen, '#38bdf8');
          arrow2(bx, by - bh, bx - Math.cos(slopeAng) * 44 * U, by - bh + Math.sin(slopeAng) * 44 * U, '#f59e0b');
        }

        const acc = Math.max(0, 9.81 * (Math.sin(rad) - incFriction * Math.cos(rad)));

        updateTelemetryState(0, acc * incMass * 1.8, incMass * 9.81 * (rampH / 100) / Math.max(40, U * 100), new THREE.Vector3(bx, by, 0), Math.sqrt(Math.max(0, 2 * acc * blockDist / 100)), acc, {
          custom1Name: 'Down-ramp Accel a',
          custom1Val: `${acc.toFixed(2)} m/s²`,
          custom2Name: 'Normal Force N',
          custom2Val: `${(incMass * 9.81 * Math.cos(rad)).toFixed(1)} N`,
          custom3Name: 'Friction Force f_k',
          custom3Val: `${(incFriction * incMass * 9.81 * Math.cos(rad)).toFixed(1)} N`
        });
      }

      // =======================================================================
      // 4. BUOYANCY & ARCHIMEDES PRINCIPLE
      // =======================================================================
      else if (activeMode === 'buoyancy') {
        const beakerW = Math.min(240, width - 60) * Math.max(0.8, U);
        const beakerH = Math.min(260, height * 0.52);
        const bx = centerX - beakerW / 2;
        const by = Math.max(topSafe + 10, Math.min(centerY - beakerH / 2, height - bottomSafe - beakerH));

        // Beaker Glass (gradient)
        const beakerGrad = ctx.createLinearGradient(bx, by, bx, by + beakerH);
        beakerGrad.addColorStop(0, isLight2 ? 'rgba(255,255,255,0.5)' : 'rgba(15,23,42,0.4)');
        beakerGrad.addColorStop(1, isLight2 ? 'rgba(226,232,240,0.3)' : 'rgba(30,41,59,0.5)');
        ctx.fillStyle = beakerGrad;
        rr(bx, by, beakerW, beakerH, 8 * U); ctx.fill();
        ctx.strokeStyle = isLight2 ? '#94a3b8' : '#475569';
        ctx.lineWidth = 3;
        rr(bx, by, beakerW, beakerH, 8 * U); ctx.stroke();

        // Water (gradient)
        const waterGrad = ctx.createLinearGradient(0, by + 40, 0, by + beakerH);
        waterGrad.addColorStop(0, '#0ea5e980');
        waterGrad.addColorStop(1, '#0369a1cc');
        ctx.fillStyle = waterGrad;
        rr(bx + 4, by + 40, beakerW - 8, beakerH - 44, 6 * U); ctx.fill();

        // Block Calculation: submerged part matches the density ratio of the fluid level
        const submergedRatio = Math.min(1.0, buoObjectDensity / buoFluidDensity);
        const blockH = 80 * U;
        const subH = blockH * submergedRatio;
        const waterTop = by + 40;
        const bottomY = by + beakerH - 4;
        const blockY = buoObjectDensity < buoFluidDensity
          ? waterTop + subH - blockH
          : bottomY - blockH;

        const blockColor = buoObjectDensity < buoFluidDensity ? '#f59e0b' : '#64748b';
        const blockGrad = ctx.createLinearGradient(centerX - 40 * U, blockY, centerX - 40 * U, blockY + blockH);
        blockGrad.addColorStop(0, blockColor === '#f59e0b' ? '#fbbf24' : '#94a3b8');
        blockGrad.addColorStop(1, blockColor === '#f59e0b' ? '#b45309' : '#334155');
        ctx.fillStyle = blockGrad;
        rr(centerX - 40 * U, blockY, 80 * U, blockH, 7 * U); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 2;
        rr(centerX - 40 * U, blockY, 80 * U, blockH, 7 * U); ctx.stroke();

        const mass = buoObjectDensity * buoObjectVolume;
        const buoyantForce = buoFluidDensity * buoObjectVolume * 9.81 * submergedRatio;

        updateTelemetryState(0, 0, mass * 9.81, new THREE.Vector3(centerX, blockY, 0), 0, 0, {
          custom1Name: 'Submerged Fraction',
          custom1Val: `${(submergedRatio * 100).toFixed(1)} %`,
          custom2Name: 'Buoyant Force F_b',
          custom2Val: `${buoyantForce.toFixed(1)} N`,
          custom3Name: 'Status',
          custom3Val: buoObjectDensity < buoFluidDensity ? 'Floating in Equilibrium' : 'Sunk to Bottom'
        });
      }

      // =======================================================================
      // 5. REFLECTION & REFRACTION (SNELL'S LAW)
      // =======================================================================
      else if (activeMode === 'reflection_refraction') {
        const rad1 = (refAngle * Math.PI) / 180;
        const sin2 = (refN1 / refN2) * Math.sin(rad1);
        const totalInternal = sin2 > 1.0;
        const rad2 = totalInternal ? rad1 : Math.asin(sin2);

        // Boundary Line (glass surface)
        const surfGrad = ctx.createLinearGradient(40 * U, centerY - 2, width - 40 * U, centerY + 2);
        surfGrad.addColorStop(0, '#38bdf8');
        surfGrad.addColorStop(0.5, '#7dd3fc');
        surfGrad.addColorStop(1, '#38bdf8');
        ctx.strokeStyle = surfGrad;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(40 * U, centerY);
        ctx.lineTo(width - 40 * U, centerY);
        ctx.stroke();

        // Medium Shading (glass block gradient)
        const medGrad = ctx.createLinearGradient(0, centerY, 0, centerY + Math.max(60, height / 2 - bottomSafe));
        medGrad.addColorStop(0, '#0284c740');
        medGrad.addColorStop(1, '#0369a180');
        ctx.fillStyle = medGrad;
        ctx.fillRect(40 * U, centerY, width - 80 * U, Math.max(60, height / 2 - bottomSafe));

        // Incident Ray (glow)
        const len = Math.min(220 * U, height * 0.3, width * 0.36);
        const ix = centerX - len * Math.sin(rad1);
        const iy = centerY - len * Math.cos(rad1);
        const incGrad = ctx.createLinearGradient(ix, iy, centerX, centerY);
        incGrad.addColorStop(0, '#ef4444');
        incGrad.addColorStop(1, '#fca5a5');
        ctx.strokeStyle = incGrad;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(centerX, centerY);
        ctx.stroke();
        // glow
        ctx.strokeStyle = 'rgba(239,68,68,0.25)';
        ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(centerX, centerY); ctx.stroke();

        // Refracted / Reflected Ray
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        if (totalInternal) {
          ctx.lineTo(centerX + len * Math.sin(rad1), centerY - len * Math.cos(rad1));
        } else {
          ctx.lineTo(centerX + len * Math.sin(rad2), centerY + len * Math.cos(rad2));
        }
        ctx.strokeStyle = totalInternal ? '#f59e0b' : '#10b981';
        ctx.lineWidth = 4;
        ctx.stroke();

        updateTelemetryState(0, 0, 0, new THREE.Vector3(refAngle, (rad2 * 180) / Math.PI, 0), 0, 0, {
          custom1Name: 'Incidence Angle θ₁',
          custom1Val: `${refAngle}°`,
          custom2Name: 'Refraction Angle θ₂',
          custom2Val: totalInternal ? 'Total Internal Reflection' : `${((rad2 * 180) / Math.PI).toFixed(1)}°`,
          custom3Name: 'Refractive Ratio n₁/n₂',
          custom3Val: `${(refN1 / refN2).toFixed(2)}`
        });
      }

      // =======================================================================
      // 6. RLC AC CIRCUIT RESONANCE
      // =======================================================================
      else if (activeMode === 'circuits_rlc') {
        const omega = 2 * Math.PI * rlcFrequency;
        const XL = omega * (rlcInductance / 1000);
        const XC = 1 / (omega * (rlcCapacitance * 1e-6));
        const Z = Math.sqrt(rlcResistance * rlcResistance + (XL - XC) * (XL - XC));
        const currentPeak = rlcVoltage / Z;
        const resonantFreq = 1 / (2 * Math.PI * Math.sqrt((rlcInductance / 1000) * (rlcCapacitance * 1e-6)));

        // Resonance Curve Plot
        const plotW = Math.min(width * 0.78, 560);
        const plotH = Math.min(200, height * 0.34);
        const plotX = centerX - plotW / 2;
        const plotY = Math.max(topSafe + 8, centerY - plotH / 2 - 20);

        const plotGrad = ctx.createLinearGradient(plotX, plotY, plotX, plotY + plotH);
        plotGrad.addColorStop(0, isLight2 ? 'rgba(255,255,255,0.6)' : 'rgba(15,23,42,0.6)');
        plotGrad.addColorStop(1, isLight2 ? 'rgba(226,232,240,0.4)' : 'rgba(30,41,59,0.5)');
        ctx.fillStyle = plotGrad;
        rr(plotX, plotY, plotW, plotH, 8); ctx.fill();
        ctx.strokeStyle = isLight2 ? '#94a3b8' : '#475569';
        ctx.lineWidth = 2;
        rr(plotX, plotY, plotW, plotH, 8); ctx.stroke();

        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let f = 5; f <= 150; f += 1) {
          const w = 2 * Math.PI * f;
          const xl = w * (rlcInductance / 1000);
          const xc = 1 / (w * (rlcCapacitance * 1e-6));
          const z = Math.sqrt(rlcResistance * rlcResistance + (xl - xc) * (xl - xc));
          const i = rlcVoltage / z;

          const px = plotX + ((f - 5) / 145) * plotW;
          const py = plotY + plotH - Math.min(1, i / Math.max(0.001, rlcVoltage / Math.max(0.1, rlcResistance))) * plotH;
          if (f === 5) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Current Frequency Marker
        const currPx = plotX + ((rlcFrequency - 5) / 145) * plotW;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(currPx, plotY);
        ctx.lineTo(currPx, plotY + plotH);
        ctx.stroke();

        updateTelemetryState(0, 0, 0, new THREE.Vector3(rlcFrequency, currentPeak, Z), currentPeak, 0, {
          custom1Name: 'Resonant Frequency f₀',
          custom1Val: `${resonantFreq.toFixed(1)} Hz`,
          custom2Name: 'Circuit Impedance Z',
          custom2Val: `${Z.toFixed(1)} Ω`,
          custom3Name: 'Peak Current I_max',
          custom3Val: `${currentPeak.toFixed(2)} A`
        });
      }

      // =======================================================================
      // 7. QUANTUM POTENTIAL WELL
      // =======================================================================
      else if (activeMode === 'quantum_well') {
        const wellW = Math.min(320, width - 100) * Math.max(0.72, U);
        const wx = centerX - wellW / 2;
        const wy = Math.max(topSafe + 20, centerY - 110 * U);

        // Potential Infinite Walls (shaded)
        const wallGrad = ctx.createLinearGradient(0, wy, 0, wy + 220);
        wallGrad.addColorStop(0, '#475569'); wallGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = wallGrad;
        rr(wx - 30, wy, 30, 220, 4); ctx.fill();
        rr(wx + wellW, wy, 30, 220, 4); ctx.fill();

        // Wavefunction ψ_n(x) (gradient)
        const t = simState.current.time;
        const wGrad = ctx.createLinearGradient(wx, wy, wx + wellW, wy);
        wGrad.addColorStop(0, '#38bdf8'); wGrad.addColorStop(0.5, '#a855f7'); wGrad.addColorStop(1, '#38bdf8');
        ctx.strokeStyle = wGrad;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = 0; x <= wellW; x += 2) {
          const normX = x / wellW;
          const psi = Math.sin(qntLevel * Math.PI * normX) * Math.cos(t * 4);
          const py = wy + 110 * U - psi * 60 * U;
          if (x === 0) ctx.moveTo(wx + x, py);
          else ctx.lineTo(wx + x, py);
        }
        ctx.stroke();

        updateTelemetryState(0, 0, 0, new THREE.Vector3(qntLevel, qntWellWidth, 0), 0, 0, {
          custom1Name: 'Quantum Level n',
          custom1Val: `${qntLevel}`,
          custom2Name: 'Energy E_n Ratio',
          custom2Val: `${qntLevel * qntLevel} E₁`,
          custom3Name: 'Nodes Count',
          custom3Val: `${qntLevel - 1}`
        });
      }

      // =======================================================================
      // 8. PROJECTILE MOTION (2D PROFILE ARC)
      // =======================================================================
      else if (activeMode === 'ballistics') {
        const t = simState.current.time || 0;
        const rad = (balAngle * Math.PI) / 180;
        const vx = balVelocity * Math.cos(rad);
        const vy = balVelocity * Math.sin(rad);
        const g = balGravity;
        const gSafe = Math.max(0.5, g);
        const tFlight = (vy + Math.sqrt(vy * vy + 2 * gSafe * balHeight)) / gSafe;
        const apex = balHeight + (vy * vy) / (2 * gSafe);
        // Keep the arc clear of the toolbar and of the telemetry drawer.
        const bottomPad = isTelemetryOpen ? 320 : 150;
        const groundY = Math.max(220, height - bottomPad);
        const originX = Math.max(70, Math.min(110, width * 0.09));
        const scale = Math.min((width - originX - 90) / Math.max(1, vx * tFlight), (groundY - 170) / Math.max(1, apex));
        const px = (x: number) => originX + x * scale;
        const py = (y: number) => groundY - y * scale;

        // Ground (gradient line)
        const gGrad = ctx.createLinearGradient(60, groundY - 2, width - 60, groundY + 2);
        gGrad.addColorStop(0, '#475569');
        gGrad.addColorStop(0.5, '#94a3b8');
        gGrad.addColorStop(1, '#475569');
        ctx.strokeStyle = gGrad;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(60, groundY);
        ctx.lineTo(width - 60, groundY);
        ctx.stroke();
        // ground shadow band
        const gsh = ctx.createLinearGradient(0, groundY, 0, groundY + 14);
        gsh.addColorStop(0, 'rgba(0,0,0,0.18)');
        gsh.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gsh;
        ctx.fillRect(60, groundY, width - 120, 14);

        // Cannon (shaded)
        ctx.save();
        ctx.translate(originX, py(balHeight));
        ctx.rotate(-rad);
        const cGrad = ctx.createLinearGradient(0, -7, 0, 7);
        cGrad.addColorStop(0, '#94a3b8');
        cGrad.addColorStop(1, '#334155');
        ctx.fillStyle = cGrad;
        rr(0, -7, 48, 14, 4); ctx.fill();
        ctx.restore();
        const hubGrad = ctx.createRadialGradient(originX - 3, py(balHeight) - 3, 2, originX, py(balHeight), 11);
        hubGrad.addColorStop(0, '#94a3b8');
        hubGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = hubGrad;
        ctx.beginPath();
        ctx.arc(originX, py(balHeight), 11, 0, Math.PI * 2);
        ctx.fill();

        // Ideal path
        ctx.strokeStyle = 'rgba(56,189,248,0.35)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let s = 0; s <= tFlight; s += tFlight / 90) {
          const x = vx * s;
          const y = balHeight + vy * s - 0.5 * g * s * s;
          if (s === 0) ctx.moveTo(px(x), py(Math.max(0, y)));
          else ctx.lineTo(px(x), py(Math.max(0, y)));
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Travelled path
        const elapsed = Math.min(t, tFlight);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let s = 0; s <= elapsed; s += Math.max(tFlight / 120, 0.01)) {
          const x = vx * s;
          const y = balHeight + vy * s - 0.5 * g * s * s;
          if (s === 0) ctx.moveTo(px(x), py(Math.max(0, y)));
          else ctx.lineTo(px(x), py(Math.max(0, y)));
        }
        ctx.stroke();

        // Projectile
        const bx = vx * elapsed;
        const by = Math.max(0, balHeight + vy * elapsed - 0.5 * g * elapsed * elapsed);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px(bx), py(by), 9, 0, Math.PI * 2);
        ctx.fill();

        // Range marker
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${(vx * tFlight).toFixed(1)} m range`, px(vx * tFlight), groundY + 24);

        updateTelemetryState(elapsed, 0.5 * balMass * (vx * vx + Math.pow(vy - g * elapsed, 2)), balMass * g * by, new THREE.Vector3(bx, by, 0), Math.hypot(vx, vy - g * elapsed), g, {
          custom1Name: 'Time of Flight',
          custom1Val: `${tFlight.toFixed(2)} s`,
          custom2Name: 'Max Height',
          custom2Val: `${apex.toFixed(2)} m`,
          custom3Name: 'Horizontal Range',
          custom3Val: `${(vx * tFlight).toFixed(2)} m`
        });
      }

      // =======================================================================
      // 9. SHADOW UMBRA & PENUMBRA
      // =======================================================================
      else if (activeMode === 'shadow_eclipse') {
        const lightY = centerY;
        const screenX = width - Math.max(90, 150 * U);
        const srcCx = Math.max(60, centerX - 220 * U);
        const obX = Math.min(screenX - 190 * U, Math.max(srcCx + 90 * U, centerX - 40 * U + shaObstacleDist * 0.55 * U));

        // Screen (shaded)
        const scrGrad = ctx.createLinearGradient(screenX, lightY - 120, screenX + 16, lightY - 120);
        scrGrad.addColorStop(0, '#1e293b');
        scrGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = scrGrad;
        rr(screenX, lightY - 120, 16, 340, 4); ctx.fill();

        // Light source (glow)
        const lightGrad = ctx.createRadialGradient(srcCx, lightY, 2, srcCx, lightY, shaSourceSize);
        lightGrad.addColorStop(0, '#fef3c7');
        lightGrad.addColorStop(1, '#f59e0b');
        ctx.fillStyle = lightGrad;
        rr(srcCx - shaSourceSize / 2, lightY - 12, shaSourceSize, 24, 6); ctx.fill();
        // glow halo
        const halo = ctx.createRadialGradient(srcCx, lightY, 2, srcCx, lightY, shaSourceSize * 2.5);
        halo.addColorStop(0, 'rgba(250,204,21,0.35)');
        halo.addColorStop(1, 'rgba(250,204,21,0)');
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(srcCx, lightY, shaSourceSize * 2.5, 0, Math.PI * 2); ctx.fill();

        // Obstacle (shaded)
        const obGrad = ctx.createLinearGradient(obX - shaObstacleSize / 2, lightY - shaObstacleSize / 2, obX + shaObstacleSize / 2, lightY + shaObstacleSize / 2);
        obGrad.addColorStop(0, '#94a3b8');
        obGrad.addColorStop(1, '#334155');
        ctx.fillStyle = obGrad;
        rr(obX - shaObstacleSize / 2, lightY - shaObstacleSize / 2, shaObstacleSize, shaObstacleSize, 6); ctx.fill();

        // Rays from the outer edges of the source
        ctx.strokeStyle = 'rgba(250,204,21,0.5)';
        ctx.lineWidth = 1.5;
        [-1, 1].forEach((side: number) => {
          ctx.beginPath();
          ctx.moveTo(srcCx + (side * shaSourceSize) / 2, lightY - 10);
          ctx.lineTo(obX + (side * shaObstacleSize) / 2, lightY - shaObstacleSize / 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(srcCx + (side * shaSourceSize) / 2, lightY + 10);
          ctx.lineTo(obX + (side * shaObstacleSize) / 2, lightY + shaObstacleSize / 2);
          ctx.stroke();
        });

        // Umbra and penumbra sizes from straight-line geometry (source edge to obstacle edge, projected to the screen)
        const srcHalf = shaSourceSize / 2;
        const obHalf = shaObstacleSize / 2;
        const d1 = Math.max(10, obX - srcCx);
        const d2 = Math.max(10, screenX - obX);
        const penTop = lightY - obHalf + ((-obHalf - srcHalf) / d1) * d2;
        const penBot = lightY + obHalf + ((obHalf - srcHalf) / d1) * d2;
        const umbTop = lightY - obHalf + ((srcHalf - obHalf) / d1) * d2;
        const umbBot = lightY + obHalf + ((obHalf + srcHalf) / d1) * d2;
        const umbraH = Math.max(0, umbBot - umbTop);
        const penumbraH = Math.max(umbraH, penBot - penTop);
        ctx.fillStyle = 'rgba(15,23,42,0.55)';
        ctx.fillRect(screenX - 70, penTop, 70, penumbraH);
        ctx.fillStyle = 'rgba(2,6,23,0.95)';
        ctx.fillRect(screenX - 70, umbTop, 70, umbBot - umbTop);

        updateTelemetryState(0, 0, 0, new THREE.Vector3(shaObstacleDist, shaSourceSize, shaObstacleSize), 0, 0, {
          custom1Name: 'Umbra Width',
          custom1Val: `${umbraH.toFixed(0)} px`,
          custom2Name: 'Penumbra Width',
          custom2Val: `${penumbraH.toFixed(0)} px`,
          custom3Name: 'Obstacle Distance',
          custom3Val: `${shaObstacleDist} px`
        });
      }

      // =======================================================================
      // 10. BAR MAGNET FIELD LINES
      // =======================================================================
      else if (activeMode === 'magnet_iron') {
        const halfDist = Math.min(magPoleDist / 2, (width - 160) / 2 * U + 40);
        const nX = centerX - halfDist;
        const sX = centerX + halfDist;

        // Field lines
        ctx.strokeStyle = 'rgba(148,163,184,0.55)';
        ctx.lineWidth = 1.5;
        for (let i = 1; i <= 5; i++) {
          const bulge = i * (14 + magStrength * 2.5);
          ctx.beginPath();
          ctx.moveTo(nX, centerY - 40);
          ctx.bezierCurveTo(nX, centerY - 40 - bulge, sX, centerY - 40 - bulge, sX, centerY - 40);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(nX, centerY + 40);
          ctx.bezierCurveTo(nX, centerY + 40 + bulge, sX, centerY + 40 + bulge, sX, centerY + 40);
          ctx.stroke();
        }

        // Poles (shaded)
        const nGrad = ctx.createLinearGradient(nX - 34, centerY - 40, nX, centerY + 40);
        nGrad.addColorStop(0, '#fca5a5'); nGrad.addColorStop(1, '#b91c1c');
        ctx.fillStyle = nGrad;
        rr(nX - 34, centerY - 40, 34, 80, 6); ctx.fill();
        const sGrad = ctx.createLinearGradient(sX, centerY - 40, sX + 34, centerY + 40);
        sGrad.addColorStop(0, '#7dd3fc'); sGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = sGrad;
        rr(sX, centerY - 40, 34, 80, 6); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('N', nX - 17, centerY + 7);
        ctx.fillText('S', sX + 17, centerY + 7);

        // Iron filings
        for (let i = 0; i < 160; i++) {
          const a = (i / 160) * Math.PI * 2;
          const r = (55 + ((i * 37) % 110)) * U;
          const fx = Math.max(20, Math.min(width - 20, centerX + Math.cos(a) * r));
          const fy = Math.max(80, Math.min(height - 90, centerY + Math.sin(a) * r * 0.72));
          const towards = fx < centerX ? nX : sX;
          const ang = Math.atan2(centerY - fy, towards - fx);
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(203,213,225,0.35)';
          ctx.fillRect(-3.5, -1, 7, 2);
          ctx.restore();
        }

        updateTelemetryState(0, 0, 0, new THREE.Vector3(magPoleDist, magStrength, 0), 0, 0, {
          custom1Name: 'Field Strength B',
          custom1Val: `${magStrength.toFixed(1)} T`,
          custom2Name: 'Pole Separation',
          custom2Val: `${magPoleDist} px`,
          custom3Name: 'Field Direction',
          custom3Val: 'N to S outside'
        });
      }

      // =======================================================================
      // 11. PENDULUM (SIMPLE / DAMPED / DOUBLE)
      // =======================================================================
      else if (activeMode === 'pendulum') {
        const t = simState.current.time || 0;
        const pxScale = Math.min(22, (height * 0.52) / Math.max(0.5, penLength1 + penLength2)) * U;
        const L1 = penLength1 * pxScale;
        const L2 = penLength2 * pxScale;
        const oy = Math.max(70, Math.min(topSafe + 30, height * 0.22));
        const w1 = Math.sqrt(9.81 / Math.max(0.2, penLength1));
        const w2 = Math.sqrt(9.81 / Math.max(0.2, penLength2));
        const decay = Math.exp(-penDamping * t);
        const a1 = ((penAngle1 * Math.PI) / 180) * Math.cos(w1 * t) * decay;
        const x1 = centerX + Math.sin(a1) * L1;
        const y1 = oy + Math.cos(a1) * L1;
        const a2 = penType === 'double'
          ? a1 + ((penAngle2 * Math.PI) / 180) * Math.cos(w2 * t * 1.15) * decay
          : a1 * 0.15;
        const x2 = x1 + Math.sin(a2) * (penType === 'double' ? L2 : 0);
        const y2 = y1 + Math.cos(a2) * (penType === 'double' ? L2 : 0);

        // Ceiling (shaded)
        const ceilGrad = ctx.createLinearGradient(0, oy - 14 * U, 0, oy);
        ceilGrad.addColorStop(0, isLight2 ? '#64748b' : '#334155');
        ceilGrad.addColorStop(1, isLight2 ? '#334155' : '#0f172a');
        ctx.fillStyle = ceilGrad;
        rr(centerX - 130 * U, oy - 14 * U, 260 * U, 14 * U, 6 * U); ctx.fill();

        // Rods (crisp gradient strokes)
        const rodGrad = ctx.createLinearGradient(centerX, oy, x1, y1);
        rodGrad.addColorStop(0, isLight2 ? '#64748b' : '#94a3b8');
        rodGrad.addColorStop(1, isLight2 ? '#94a3b8' : '#cbd5e1');
        ctx.strokeStyle = rodGrad;
        ctx.lineWidth = 3 * U;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(centerX, oy);
        ctx.lineTo(x1, y1);
        if (penType === 'double') ctx.lineTo(x2, y2);
        ctx.stroke();

        // Bobs (shaded spheres with inner highlight + contact shadow)
        const r1 = (13 + penMass1 * 2) * U;
        const bobGrad1 = ctx.createRadialGradient(x1 - r1*0.3, y1 - r1*0.3, r1*0.1, x1, y1, r1);
        bobGrad1.addColorStop(0, '#7dd3fc');
        bobGrad1.addColorStop(1, '#0369a1');
        ctx.fillStyle = bobGrad1;
        ctx.beginPath(); ctx.arc(x1, y1, r1, 0, Math.PI * 2); ctx.fill();
        // contact shadow
        const sh1 = ctx.createRadialGradient(x1, y1 + r1*1.1, 2, x1, y1 + r1*1.1, r1*1.6);
        sh1.addColorStop(0, isLight2 ? 'rgba(15,23,42,0.2)' : 'rgba(0,0,0,0.45)');
        sh1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sh1;
        ctx.beginPath(); ctx.ellipse(x1, y1 + r1*1.1, r1*1.4, r1*0.35, 0, 0, Math.PI*2); ctx.fill();
        if (penType === 'double') {
          const r2 = (11 + penMass2 * 2) * U;
          const bobGrad2 = ctx.createRadialGradient(x2 - r2*0.3, y2 - r2*0.3, r2*0.1, x2, y2, r2);
          bobGrad2.addColorStop(0, '#d8b4fe');
          bobGrad2.addColorStop(1, '#7e22ce');
          ctx.fillStyle = bobGrad2;
          ctx.beginPath(); ctx.arc(x2, y2, r2, 0, Math.PI * 2); ctx.fill();
        }

        // Pivot (shaded)
        const pivGrad = ctx.createRadialGradient(centerX - 2, oy - 2, 1, centerX, oy, 6 * U);
        pivGrad.addColorStop(0, '#94a3b8');
        pivGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = pivGrad;
        ctx.beginPath(); ctx.arc(centerX, oy, 5 * U, 0, Math.PI * 2); ctx.fill();

        updateTelemetryState(t, 0.5 * penMass1 * Math.pow(w1 * Math.sin(a1) * penLength1, 2), penMass1 * 9.81 * (penLength1 - Math.cos(a1) * penLength1), new THREE.Vector3(x1, y1, 0), Math.abs(w1 * Math.sin(a1) * penLength1), 9.81, {
          custom1Name: 'Period T',
          custom1Val: `${(2 * Math.PI * Math.sqrt(penLength1 / 9.81)).toFixed(2)} s`,
          custom2Name: 'Length L',
          custom2Val: `${penLength1.toFixed(2)} m`,
          custom3Name: 'Angle θ',
          custom3Val: `${((a1 * 180) / Math.PI).toFixed(1)}°`
        });
      }

      // =======================================================================
      // 12. DRIVEN HARMONIC OSCILLATOR
      // =======================================================================
      else if (activeMode === 'oscillator') {
        const t = simState.current.time || 0;
        const w0 = Math.sqrt(oscSpringK / Math.max(0.1, oscMass));
        const zeta = oscDampingC / (2 * Math.sqrt(Math.max(0.1, oscMass * oscSpringK)));
        const wd = w0 * Math.sqrt(Math.max(0.05, 1 - zeta * zeta));
        const decay = Math.exp(-zeta * w0 * t);
        const drive = oscDrivingF * Math.cos(oscDrivingFreq * t) * Math.min(1, t * 0.15);
        const xMeters = oscInitialX * Math.cos(wd * t) * decay + drive / Math.max(0.5, oscSpringK);
        const ampPx = Math.min(120, Math.max(30, width * 0.16));
        const x0 = xMeters * ampPx / Math.max(0.2, Math.abs(oscInitialX));
        const wallX = Math.max(50, centerX - 260 * U);
        const anchorY = centerY;

        // Wall (shaded)
        const wallGrad = ctx.createLinearGradient(wallX - 14, anchorY - 90, wallX, anchorY + 90);
        wallGrad.addColorStop(0, '#475569');
        wallGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = wallGrad;
        rr(wallX - 14, anchorY - 90, 14, 180, 4); ctx.fill();

        // Spring (zigzag, gradient stroke)
        const springGrad = ctx.createLinearGradient(wallX, anchorY, centerX + x0, anchorY);
        springGrad.addColorStop(0, '#94a3b8');
        springGrad.addColorStop(1, '#38bdf8');
        ctx.strokeStyle = springGrad;
        ctx.lineWidth = 2.5 * U;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const mountX = wallX;
        const massX = centerX + x0;
        const coils = 14;
        const step = (massX - mountX) / coils;
        ctx.moveTo(mountX, anchorY);
        for (let i = 0; i < coils; i++) {
          ctx.lineTo(mountX + step * (i + 0.5), anchorY + (i % 2 === 0 ? -16 : 16) * U);
        }
        ctx.lineTo(massX, anchorY);
        ctx.stroke();

        // Mass (shaded)
        const massGrad = ctx.createLinearGradient(massX - 34 * U, anchorY - 30 * U, massX + 34 * U, anchorY + 30 * U);
        massGrad.addColorStop(0, '#7dd3fc');
        massGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = massGrad;
        rr(massX - 34 * U, anchorY - 30 * U, 68 * U, 60 * U, 9 * U); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        rr(massX - 28 * U, anchorY - 24 * U, 56 * U, 14 * U, 5 * U); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold ${13 * U}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`${oscMass.toFixed(1)} kg`, massX, anchorY + 5 * U);
        // Ground hatch under the wall
        ctx.strokeStyle = darkLine; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(wallX - 14, anchorY + 90); ctx.lineTo(wallX + 30, anchorY + 90); ctx.stroke();

        // Equilibrium line
        ctx.strokeStyle = 'rgba(148,163,184,0.3)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(centerX, anchorY - 70);
        ctx.lineTo(centerX, anchorY + 70);
        ctx.stroke();
        ctx.setLineDash([]);

        updateTelemetryState(t, 0.5 * oscMass * Math.pow(-xMeters * wd * Math.sin(wd * t) * decay, 2), 0.5 * oscSpringK * xMeters * xMeters, new THREE.Vector3(xMeters, 0, 0), Math.abs(-xMeters * wd * Math.sin(wd * t) * decay), 0, {
          custom1Name: 'Natural Frequency ω₀',
          custom1Val: `${w0.toFixed(2)} rad/s`,
          custom2Name: 'Damping Ratio ζ',
          custom2Val: `${zeta.toFixed(3)}`,
          custom3Name: 'Displacement x',
          custom3Val: `${xMeters.toFixed(2)} m`
        });
      }

      // =======================================================================
      // 13. 1D COLLISIONS
      // =======================================================================
      else if (activeMode === 'collision') {
        const t = simState.current.time || 0;
        const m1 = colMass1;
        const m2 = colMass2;
        const v1 = colVel1;
        const v2 = colVel2;
        const e = colRestitution;
        const startGap = 8;
        const relative = v1 - v2;
        const tHit = relative > 0 ? startGap / relative : Infinity;

        let p1: number;
        let p2: number;
        let u1 = v1;
        let u2 = v2;

        if (t <= tHit || !isFinite(tHit)) {
          p1 = -startGap / 2 + v1 * t;
          p2 = startGap / 2 + v2 * t;
        } else {
          const tAfter = t - tHit;
          const nv1 = (m1 * v1 + m2 * v2 + m2 * e * (v2 - v1)) / (m1 + m2);
          const nv2 = (m1 * v1 + m2 * v2 + m1 * e * (v1 - v2)) / (m1 + m2);
          u1 = nv1;
          u2 = nv2;
          p1 = -startGap / 2 + v1 * tHit + nv1 * tAfter;
          p2 = startGap / 2 + v2 * tHit + nv2 * tAfter;
        }

        const scale = Math.min(26, (width - 220) / 40) * U;
        const trackY = centerY + 20 * U;
        // Block widths are fixed pixels, so centres must start one width apart.
        const w1px = 46 + m1 * 5;
        const w2px = 46 + m2 * 5;
        const wrapLen = (width - 160) / Math.max(4, scale);
        const pw1 = ((p1 + wrapLen / 2) % wrapLen + wrapLen) % wrapLen - wrapLen / 2 + (w1px + w2px) / 2 / scale;
        const pw2 = ((p2 + wrapLen / 2) % wrapLen + wrapLen) % wrapLen - wrapLen / 2 - (w1px + w2px) / 2 / scale;
        const x1 = centerX + pw1 * scale;
        const x2 = centerX + pw2 * scale;

        // Track (gradient)
        const trackGrad = ctx.createLinearGradient(80, trackY + 45, width - 80, trackY + 45);
        trackGrad.addColorStop(0, '#475569');
        trackGrad.addColorStop(0.5, '#94a3b8');
        trackGrad.addColorStop(1, '#475569');
        ctx.strokeStyle = trackGrad;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(80, trackY + 45);
        ctx.lineTo(width - 80, trackY + 45);
        ctx.stroke();

        // Blocks (shaded)
        const w1 = w1px, w2 = w2px;
        const b1Grad = ctx.createLinearGradient(x1 - w1, trackY - 50 * U, x1, trackY + 40 * U);
        b1Grad.addColorStop(0, '#7dd3fc'); b1Grad.addColorStop(1, '#0369a1');
        ctx.fillStyle = b1Grad;
        rr(x1 - w1, trackY - 50 * U, w1, 90 * U, 8 * U); ctx.fill();
        const b2Grad = ctx.createLinearGradient(x2, trackY - 50 * U, x2 + w2, trackY + 40 * U);
        b2Grad.addColorStop(0, '#d8b4fe'); b2Grad.addColorStop(1, '#7e22ce');
        ctx.fillStyle = b2Grad;
        rr(x2, trackY - 50 * U, w2, 90 * U, 8 * U); ctx.fill();

        // Velocities
        const drawArrow = (x: number, y: number, dir: number, mag: number, color: string) => {
          const len = Math.min(90, Math.abs(mag) * 7 + 8);
          ctx.strokeStyle = color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + dir * len, y);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + dir * len, y);
          ctx.lineTo(x + dir * (len - 8), y - 6);
          ctx.lineTo(x + dir * (len - 8), y + 6);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
        };
        drawArrow(x1 - w1 / 2, trackY - 70, Math.sign(u1) || 1, u1, '#38bdf8');
        drawArrow(x2 + w2 / 2, trackY - 70, Math.sign(u2) || 1, u2, '#a855f7');

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${m1.toFixed(1)} kg  ${u1.toFixed(1)} m/s`, x1, trackY + 30);
        ctx.fillText(`${m2.toFixed(1)} kg  ${u2.toFixed(1)} m/s`, x2 + w2 / 2, trackY + 30);

        updateTelemetryState(t, 0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2, 0, new THREE.Vector3(p1, p2, 0), Math.abs(u1), 0, {
          custom1Name: 'Total Momentum p',
          custom1Val: `${(m1 * u1 + m2 * u2).toFixed(2)} kg·m/s`,
          custom2Name: 'Kinetic Energy',
          custom2Val: `${(0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2).toFixed(2)} J`,
          custom3Name: 'Restitution e',
          custom3Val: `${e.toFixed(2)}`
        });
      }

      // =======================================================================
      // 14. TRANSVERSE WAVE ON A STRING
      // =======================================================================
      else if (activeMode === 'wave_string') {
        const t = simState.current.time || 0;
        const leftX = Math.max(40, 110 * U);
        const rightX = width - Math.max(40, 110 * U);
        const yMid = centerY;
        const lenPx = Math.max(80, rightX - leftX);
        const k = (Math.PI * 2) / lenPx;
        const omega = 2 * Math.PI * strFreq;
        const amp = Math.min(strAmplitude * 1.6, height * 0.22);

        // String (gradient stroke + glow)
        const strGrad = ctx.createLinearGradient(leftX, yMid, rightX, yMid);
        strGrad.addColorStop(0, '#68d5f0');
        strGrad.addColorStop(0.5, '#38bdf8');
        strGrad.addColorStop(1, '#68d5f0');
        ctx.strokeStyle = strGrad;
        ctx.lineWidth = 3.5 * U;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = leftX; x <= rightX; x += 2) {
          const phase = strBoundary === 'fixed'
            ? Math.sin(k * (x - leftX)) * Math.cos(omega * t)
            : Math.sin(k * (x - leftX) - omega * t);
          const y = yMid + phase * amp;
          if (x === leftX) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        // glow underlay
        ctx.strokeStyle = 'rgba(56,189,248,0.2)';
        ctx.lineWidth = 10 * U;
        ctx.beginPath();
        for (let x = leftX; x <= rightX; x += 4) {
          const phase = strBoundary === 'fixed'
            ? Math.sin(k * (x - leftX)) * Math.cos(omega * t)
            : Math.sin(k * (x - leftX) - omega * t);
          const y = yMid + phase * amp;
          if (x === leftX) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Boundaries (shaded posts)
        const postGrad = ctx.createLinearGradient(0, yMid - 80 * U, 0, yMid + 80 * U);
        postGrad.addColorStop(0, isLight2 ? '#64748b' : '#334155');
        postGrad.addColorStop(1, isLight2 ? '#334155' : '#0f172a');
        ctx.fillStyle = postGrad;
        rr(leftX - 14 * U, yMid - 80 * U, 14 * U, 160 * U, 5 * U); ctx.fill();
        rr(rightX, yMid - 80 * U, 14 * U, 160 * U, 5 * U); ctx.fill();

        updateTelemetryState(t, 0, 0, new THREE.Vector3(strAmplitude, strFreq, strTension), 0, 0, {
          custom1Name: 'Wave Speed v',
          custom2Name: 'Frequency f',
          custom2Val: `${strFreq.toFixed(1)} Hz`,
          custom1Val: `${(Math.sqrt(strTension) * 12).toFixed(1)} m/s`,
          custom3Name: 'Boundary',
          custom3Val: strBoundary === 'fixed' ? 'Fixed (nodes)' : 'Free (antinode)'
        });
      }

      // =======================================================================
      // 15. YOUNG'S DOUBLE SLIT
      // =======================================================================
      else if (activeMode === 'wave_optics') {
        const stripW = Math.min(110, width * 0.3);
        const stripH = Math.min(380, height * 0.66);
        const stripX = Math.min(width - stripW - 24, Math.max(width * 0.52, width - 190 * U));
        const stripTop = centerY - stripH / 2;
        const lambda = optWavelength * 1e-9;
        const d = optSlitSeparation * 1e-3;
        const L = optScreenDistance;

        // Screen (gradient)
        const scrGrad = ctx.createLinearGradient(stripX, stripTop, stripX + stripW, stripTop);
        scrGrad.addColorStop(0, '#0b1220');
        scrGrad.addColorStop(0.5, '#0f172a');
        scrGrad.addColorStop(1, '#0b1220');
        ctx.fillStyle = scrGrad;
        rr(stripX, stripTop, stripW, stripH, 6 * U); ctx.fill();

        // Fringes (glow)
        for (let y = 0; y < stripH; y += 2) {
          const yMeters = ((y - stripH / 2) / stripH) * 0.3;
          const phase = (Math.PI * d * yMeters) / (lambda * L);
          const intensity = Math.pow(Math.cos(phase), 2);
          ctx.fillStyle = `rgba(56,189,248,${(intensity * 0.95).toFixed(3)})`;
          ctx.fillRect(stripX, stripTop + y, stripW, 2);
        }

        // Slits (shaded)
        const slitX = Math.max(36, Math.min(150 * U, stripX - 130 * U));
        const slitGrad = ctx.createLinearGradient(slitX, stripTop, slitX + 16, stripTop);
        slitGrad.addColorStop(0, '#475569');
        slitGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = slitGrad;
        rr(slitX, stripTop, 16, stripH, 4 * U); ctx.fill();
        ctx.fillStyle = '#020617';
        rr(slitX, centerY - 40, 16, 34, 3 * U); ctx.fill();
        rr(slitX, centerY + 6, 16, 34, 3 * U); ctx.fill();

        // Beam
        ctx.strokeStyle = 'rgba(56,189,248,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(slitX + 16, centerY - 23);
        ctx.lineTo(stripX, stripTop + 40);
        ctx.moveTo(slitX + 16, centerY - 23);
        ctx.lineTo(stripX, stripTop + stripH - 40);
        ctx.moveTo(slitX + 16, centerY + 23);
        ctx.lineTo(stripX, stripTop + 40);
        ctx.moveTo(slitX + 16, centerY + 23);
        ctx.lineTo(stripX, stripTop + stripH - 40);
        ctx.stroke();

        const fringeSpacing = (lambda * L) / d;
        updateTelemetryState(0, 0, 0, new THREE.Vector3(optWavelength, optSlitSeparation, optScreenDistance), 0, 0, {
          custom1Name: 'Fringe Spacing Δy',
          custom1Val: `${(fringeSpacing * 1000).toFixed(2)} mm`,
          custom2Name: 'Wavelength λ',
          custom2Val: `${optWavelength.toFixed(1)} nm`,
          custom3Name: 'Slit Separation d',
          custom3Val: `${optSlitSeparation.toFixed(2)} mm`
        });
      }

      // =======================================================================
      // 16. VENTURI / BERNOULLI FLOW
      // =======================================================================
      else if (activeMode === 'fluid_dynamics') {
        const t = simState.current.time || 0;
        const pipeLeft = Math.max(30, 120 * U);
        const pipeRight = width - Math.max(30, 120 * U);
        const pipeY = centerY;
        const inH = Math.min(120, height * 0.3);
        const outH = Math.max(24, inH * (fluRadiusOut / Math.max(0.01, fluRadiusIn)));
        const midX = centerX;

        // Pipe walls (gradient)
        const pipeGrad = ctx.createLinearGradient(0, pipeY - inH / 2, 0, pipeY + inH / 2);
        pipeGrad.addColorStop(0, '#64748b');
        pipeGrad.addColorStop(0.5, '#94a3b8');
        pipeGrad.addColorStop(1, '#475569');
        ctx.strokeStyle = pipeGrad;
        ctx.lineWidth = 4 * U;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pipeLeft, pipeY - inH / 2);
        ctx.lineTo(midX - 90, pipeY - inH / 2);
        ctx.lineTo(midX + 90, pipeY - outH / 2);
        ctx.lineTo(pipeRight, pipeY - outH / 2);
        ctx.moveTo(pipeLeft, pipeY + inH / 2);
        ctx.lineTo(midX - 90, pipeY + inH / 2);
        ctx.lineTo(midX + 90, pipeY + outH / 2);
        ctx.lineTo(pipeRight, pipeY + outH / 2);
        ctx.stroke();

        // Flow dashes: faster in the narrow part
        ctx.lineWidth = 3;
        for (let lane = -1; lane <= 1; lane++) {
          for (let i = 0; i < 16; i++) {
            const progress = ((i / 16) + t * 0.25 * (1 + Math.abs(lane)) ) % 1;
            const x = pipeLeft + progress * (pipeRight - pipeLeft);
            const squeeze = Math.max(outH / inH, 0.35);
            const mix = Math.max(0, Math.min(1, (x - (midX - 90)) / 180));
            const laneScale = 1 + (squeeze - 1) * mix;
            const y = pipeY + lane * (inH / 3) * laneScale;
            ctx.strokeStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 14 + (x > midX ? 10 : 0), y);
            ctx.stroke();
          }
        }

        // Pressure columns
        const v2 = fluInletVel * (fluRadiusIn * fluRadiusIn) / (fluRadiusOut * fluRadiusOut);
        const pIn = 0.5 * fluDensity * fluInletVel * fluInletVel;
        const pOut = 0.5 * fluDensity * v2 * v2;
        const colH1 = Math.min(140, pIn / 60);
        const colH2 = Math.min(140, pOut / 60);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pipeLeft + 40, pipeY - inH / 2);
        ctx.lineTo(pipeLeft + 40, pipeY - inH / 2 - colH1);
        ctx.moveTo(pipeLeft + 60, pipeY - inH / 2);
        ctx.lineTo(pipeLeft + 60, pipeY - inH / 2 - colH2);
        ctx.stroke();
        const colGrad1 = ctx.createLinearGradient(0, pipeY - inH / 2 - colH1, 0, pipeY - inH / 2);
        colGrad1.addColorStop(0, '#7dd3fc'); colGrad1.addColorStop(1, '#0369a1');
        ctx.fillStyle = colGrad1;
        rr(pipeLeft + 36, pipeY - inH / 2 - colH1, 10, colH1, 3); ctx.fill();
        const colGrad2 = ctx.createLinearGradient(0, pipeY - inH / 2 - colH2, 0, pipeY - inH / 2);
        colGrad2.addColorStop(0, '#d8b4fe'); colGrad2.addColorStop(1, '#7e22ce');
        ctx.fillStyle = colGrad2;
        rr(pipeLeft + 56, pipeY - inH / 2 - colH2, 10, colH2, 3); ctx.fill();

        updateTelemetryState(t, 0.5 * fluDensity * v2 * v2, 0, new THREE.Vector3(fluRadiusIn, fluRadiusOut, fluInletVel), v2, 0, {
          custom1Name: 'Outlet Speed v₂',
          custom1Val: `${v2.toFixed(2)} m/s`,
          custom2Name: 'Pressure Drop Δp',
          custom2Val: `${((pOut - pIn) / 1000).toFixed(2)} kPa`,
          custom3Name: 'Continuity A₁v₁ = A₂v₂',
          custom3Val: 'Holds'
        });
      }

      // =======================================================================
      // 17. IDEAL GAS
      // =======================================================================
      else if (activeMode === 'thermodynamics') {
        const t = simState.current.time || 0;
        const boxW = Math.min(width - 40, 420 * (thermoVolume / 100) * U);
        const boxH = Math.min(300, height * 0.52);
        const boxX = centerX - boxW / 2;
        const boxY = centerY - boxH / 2;

        // Container (gradient glass box)
        const boxGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
        boxGrad.addColorStop(0, isLight2 ? 'rgba(255,255,255,0.6)' : 'rgba(15,23,42,0.6)');
        boxGrad.addColorStop(1, isLight2 ? 'rgba(226,232,240,0.4)' : 'rgba(30,41,59,0.5)');
        ctx.fillStyle = boxGrad;
        rr(boxX, boxY, boxW, boxH, 10 * U); ctx.fill();
        ctx.strokeStyle = isLight2 ? 'rgba(91,113,134,0.5)' : 'rgba(148,163,184,0.4)';
        ctx.lineWidth = 2.5;
        rr(boxX, boxY, boxW, boxH, 10 * U); ctx.stroke();

        // Particles: deterministic seeded motion so they stay inside
        const speed = Math.sqrt(thermoTemp) * 0.9;
        const pColor = thermoTemp > 450 ? '#ef4444' : thermoTemp > 280 ? '#38bdf8' : '#818cf8';
        for (let i = 0; i < Math.min(thermoCount, 140); i++) {
          const seedX = (i * 73) % boxW;
          const seedY = (i * 41) % boxH;
          const vx = ((i % 5) - 2) * speed * 0.35;
          const vy = ((i % 7) - 3) * speed * 0.28;
          const rawX = seedX + vx * t;
          const rawY = seedY + vy * t;
          const wrappedX = ((rawX % boxW) + boxW) % boxW;
          const wrappedY = ((rawY % boxH) + boxH) % boxH;
          const px = boxX + wrappedX, py = boxY + wrappedY;
          // cheap glow sprite
          const g = ctx.createRadialGradient(px, py, 0, px, py, 6 * U);
          g.addColorStop(0, pColor);
          g.addColorStop(0.4, pColor.replace(')', ',0.5)').replace('rgb', 'rgba'));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(px, py, 6 * U, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(px, py, 1.6 * U, 0, Math.PI * 2); ctx.fill();
        }

        updateTelemetryState(t, 1.5 * 1.380649e-23 * thermoTemp * thermoCount, 0, new THREE.Vector3(thermoTemp, thermoCount, thermoVolume), Math.sqrt((3 * 1.380649e-23 * thermoTemp) / 4.65e-26), 0, {
          custom1Name: 'Temperature T',
          custom1Val: `${thermoTemp} K`,
          custom2Name: 'RMS Speed v_rms',
          custom2Val: `${Math.sqrt((3 * 1.380649e-23 * thermoTemp) / 4.65e-26).toFixed(0)} m/s`,
          custom3Name: 'Volume',
          custom3Val: `${thermoVolume} %`
        });
      }

      // =======================================================================
      // 18. ELECTROSTATIC FIELD GRID
      // =======================================================================
      else if (activeMode === 'electrostatics') {
        const stepPx = 52;
        for (let gx = 110; gx <= width - 110; gx += stepPx) {
          for (let gy = 120; gy <= height - 120; gy += stepPx) {
            let ex = 0;
            let ey = 0;
            charges.forEach((c: PointCharge) => {
              const dx = gx - Math.max(50, Math.min(width - 50, centerX + c.x * U));
              const dy = gy - Math.max(80, Math.min(height - 90, centerY + c.y * U));
              const r2 = Math.max(400, dx * dx + dy * dy);
              const r = Math.sqrt(r2);
              const mag = (c.q * 9000) / r2;
              ex += (dx / r) * mag;
              ey += (dy / r) * mag;
            });
            const mag = Math.hypot(ex, ey);
            if (mag < 0.001) continue;
            const len = Math.min(22, 4 + Math.log10(1 + mag * 400) * 14);
            ctx.strokeStyle = `rgba(56,189,248,${Math.min(0.75, 0.15 + mag * 3)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(gx, gy);
            ctx.lineTo(gx + (ex / mag) * len, gy + (ey / mag) * len);
            ctx.stroke();
          }
        }

        // Charges
          charges.forEach((c: PointCharge) => {
          const cx = Math.max(50, Math.min(width - 50, centerX + c.x * U));
          const cy = Math.max(80, Math.min(height - 90, centerY + c.y * U));
          const qGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 18);
          qGrad.addColorStop(0, c.q > 0 ? '#fca5a5' : '#7dd3fc');
          qGrad.addColorStop(1, c.q > 0 ? '#b91c1c' : '#0369a1');
          ctx.beginPath();
          ctx.arc(cx, cy, 18, 0, Math.PI * 2);
          ctx.fillStyle = qGrad;
          ctx.fill();
          // glow
          const qGlow = ctx.createRadialGradient(cx, cy, 18, cx, cy, 32);
          qGlow.addColorStop(0, c.q > 0 ? 'rgba(239,68,68,0.3)' : 'rgba(56,189,248,0.3)');
          qGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = qGlow;
          ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(c.q > 0 ? '+' : '−', cx, cy + 6);
        });

        let pot = 0;
        charges.forEach((c: PointCharge) => { pot += c.q; });
        updateTelemetryState(0, 0, pot * 9, new THREE.Vector3(0, 0, 0), 0, 0, {
          custom1Name: 'Charge Count',
          custom1Val: `${charges.length}`,
          custom2Name: 'Net Charge',
          custom2Val: `${pot > 0 ? '+' : ''}${pot} e`,
          custom3Name: 'Field Grid',
          custom3Val: 'Vector plot'
        });
      }

      // =======================================================================
      // 19. DOPPLER EFFECT
      // =======================================================================
      else if (activeMode === 'doppler_effect') {
        const t = simState.current.time || 0;
        const travel = Math.max(80, width - 200 * U);
        const sourceSpeedPx = Math.min(dopSourceSpeed, 320) * 0.4;
        const sourceX = 90 * U + ((sourceSpeedPx * t) % travel);
        const sourceY = centerY;
        const waveSpeedPx = 260;
        const emitPeriod = 0.55;

        // Source (shaded)
        const srcGrad = ctx.createRadialGradient(sourceX - 3, sourceY - 3, 2, sourceX, sourceY, 12);
        srcGrad.addColorStop(0, '#fde047'); srcGrad.addColorStop(1, '#b45309');
        ctx.fillStyle = srcGrad;
        ctx.beginPath(); ctx.arc(sourceX, sourceY, 12, 0, Math.PI * 2); ctx.fill();
        const srcGlow = ctx.createRadialGradient(sourceX, sourceY, 12, sourceX, sourceY, 24);
        srcGlow.addColorStop(0, 'rgba(245,158,11,0.4)'); srcGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = srcGlow; ctx.beginPath(); ctx.arc(sourceX, sourceY, 24, 0, Math.PI * 2); ctx.fill();

        // Observer (shaded)
        const obsX = width - Math.max(40, 120 * U);
        const obsGrad = ctx.createRadialGradient(obsX - 3, sourceY - 3, 2, obsX, sourceY, 10);
        obsGrad.addColorStop(0, '#d8b4fe'); obsGrad.addColorStop(1, '#6b21a8');
        ctx.fillStyle = obsGrad; ctx.beginPath(); ctx.arc(obsX, sourceY, 10, 0, Math.PI * 2); ctx.fill();

        // wavefronts gradient
        for (let i = 0; i < 9; i++) {
          const emitTime = t - i * 0.55;
          if (emitTime <= 0) continue;
          const emitX = 90 * U + ((sourceSpeedPx * emitTime) % travel);
          const radius = waveSpeedPx * (t - emitTime) * 0.55;
          if (radius > 900) continue;
          const wgrad = ctx.createRadialGradient(emitX, sourceY, radius - 1, emitX, sourceY, radius + 1);
          wgrad.addColorStop(0, `rgba(56,189,248,${Math.max(0.05, 0.6 - i * 0.06)})`);
          wgrad.addColorStop(1, 'rgba(56,189,248,0)');
          ctx.strokeStyle = `rgba(56,189,248,${Math.max(0.05, 0.6 - i * 0.06)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(emitX, sourceY, radius, 0, Math.PI * 2); ctx.stroke();
        }

        const c = 340;
        const observed = dopFrequency * (c / Math.max(20, c - Math.min(dopSourceSpeed, 320)));
        updateTelemetryState(t, 0, 0, new THREE.Vector3(sourceX, sourceY, 0), dopSourceSpeed, 0, {
          custom1Name: 'Observed Frequency',
          custom1Val: `${observed.toFixed(1)} Hz`,
          custom2Name: 'Source Speed v_s',
          custom2Val: `${dopSourceSpeed} m/s`,
          custom3Name: 'Mach Number',
          custom3Val: `${(dopSourceSpeed / c).toFixed(2)}`
        });
      }

      // =======================================================================
      // 20. RC TRANSIENT
      // =======================================================================
      else if (activeMode === 'capacitor_rc') {
        const t = simState.current.time || 0;
        const rOhm = rcResistance * 1000;
        const cFarad = rcCapacitance * 1e-6;
        const tau = rOhm * cFarad;
        const vcap = rcState === 'charging'
          ? rcVoltage * (1 - Math.exp(-t / Math.max(0.001, tau)))
          : rcVoltage * Math.exp(-t / Math.max(0.001, tau));

        // Circuit drawing
        const leftX = Math.max(50, 150 * U);
        const rightX = width - Math.max(40, 190 * U);
        const topY = centerY - 110 * U;
        const botY = centerY + 110 * U;

        const loopGrad = ctx.createLinearGradient(leftX, topY, rightX, botY);
        loopGrad.addColorStop(0, isLight2 ? '#94a3b8' : '#475569');
        loopGrad.addColorStop(1, isLight2 ? '#64748b' : '#334155');
        ctx.strokeStyle = loopGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeRect(leftX, topY, rightX - leftX, botY - topY);

        // Battery (shaded)
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(leftX - 12, centerY - 24);
        ctx.lineTo(leftX + 12, centerY - 24);
        ctx.moveTo(leftX - 6, centerY + 24);
        ctx.lineTo(leftX + 6, centerY + 24);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(leftX, topY);
        ctx.lineTo(leftX, centerY - 24);
        ctx.moveTo(leftX, centerY + 24);
        ctx.lineTo(leftX, botY);
        ctx.stroke();

        // Capacitor plates (shaded)
        const capX = rightX - 60;
        const capGrad = ctx.createLinearGradient(capX, centerY - 30, capX + 18, centerY + 30);
        capGrad.addColorStop(0, '#7dd3fc'); capGrad.addColorStop(1, '#0369a1');
        ctx.strokeStyle = capGrad;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(capX, centerY - 30);
        ctx.lineTo(capX, centerY + 30);
        ctx.moveTo(capX + 18, centerY - 30);
        ctx.lineTo(capX + 18, centerY + 30);
        ctx.stroke();

        // Charge bars
        ctx.fillStyle = 'rgba(56,189,248,0.7)';
        const chargeH = (vcap / rcVoltage) * 60;
        ctx.fillRect(capX - 10, centerY - chargeH / 2, 6, chargeH);

        // Curve
        const plotX = leftX + 60;
        const plotY = botY + 40;
        const plotW = 260;
        const plotH = 90;
        ctx.strokeStyle = '#334155';
        ctx.strokeRect(plotX, plotY, plotW, plotH);
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const tt = (i / 100) * tau * 5;
          const v = rcState === 'charging' ? rcVoltage * (1 - Math.exp(-tt / Math.max(0.001, tau))) : rcVoltage * Math.exp(-tt / Math.max(0.001, tau));
          const x = plotX + (i / 100) * plotW;
          const y = plotY + plotH - (v / rcVoltage) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        updateTelemetryState(t, 0, 0.5 * cFarad * vcap * vcap, new THREE.Vector3(vcap, 0, 0), 0, 0, {
          custom1Name: 'Capacitor Voltage',
          custom1Val: `${vcap.toFixed(2)} V`,
          custom2Name: 'Time Constant τ',
          custom2Val: `${tau.toFixed(3)} s`,
          custom3Name: 'State',
          custom3Val: rcState === 'charging' ? 'Charging' : 'Discharging'
        });
      }

      // =======================================================================
      // 21. PHOTOELECTRIC EFFECT
      // =======================================================================
      else if (activeMode === 'photoelectric') {
        const t = simState.current.time || 0;
        const hc = 1240;
        const photonEnergy = hc / Math.max(1, peWavelength);
        const maxKE = photonEnergy - peWorkFunction;
        const emits = maxKE > 0;
        const plateX = width - Math.max(90, 260 * U);
        const plateTop = centerY - 150;
        const plateH = 300;

        // Metal plate (shaded)
        const plateGrad = ctx.createLinearGradient(plateX, plateTop, plateX + 26, plateTop);
        plateGrad.addColorStop(0, '#64748b'); plateGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = plateGrad;
        rr(plateX, plateTop, 26, plateH, 4); ctx.fill();

        // Photons
        const rayCount = Math.round(4 + peIntensity / 12);
        for (let i = 0; i < rayCount; i++) {
          const offset = (i / rayCount) * plateH;
          const progress = ((t * 0.45 + i / rayCount) % 1);
          const x = 140 + progress * (plateX - 140);
          const y = plateTop + offset;
          const photonGrad = ctx.createLinearGradient(x, y, x + 26, y);
          photonGrad.addColorStop(0, 'rgba(250,204,21,0.9)');
          photonGrad.addColorStop(1, 'rgba(250,204,21,0.3)');
          ctx.strokeStyle = photonGrad;
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y); ctx.lineTo(x + 26, y); ctx.stroke();
        }

        // Ejected electrons
        if (emits) {
          for (let i = 0; i < 7; i++) {
            const progress = (t * 0.4 + i / 7) % 1;
            const x = plateX - progress * 240;
            const y = centerY + Math.sin(progress * Math.PI * 2 + i) * 40;
            const eGrad = ctx.createRadialGradient(x, y, 0, x, y, 6);
            eGrad.addColorStop(0, `rgba(56,189,248,${1 - progress})`);
            eGrad.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = eGrad;
            ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
          }
        }

        updateTelemetryState(t, Math.max(0, maxKE), 0, new THREE.Vector3(photonEnergy, maxKE, peStoppingVoltage), 0, 0, {
          custom1Name: 'Photon Energy E',
          custom1Val: `${photonEnergy.toFixed(2)} eV`,
          custom2Name: 'Max Kinetic Energy',
          custom2Val: `${Math.max(0, maxKE).toFixed(2)} eV`,
          custom3Name: 'Emission',
          custom3Val: emits ? 'Electrons emitted' : 'Below work function'
        });
      }

      // =======================================================================
      // 22. LORENTZ FORCE HELIX
      // =======================================================================
      else if (activeMode === 'lorentz') {
        const t = simState.current.time || 0;
        const bMag = Math.max(0.05, Math.hypot(lorBx, lorBy, lorBz));
        const omega = (lorCharge * bMag) / Math.max(0.1, lorMass);
        const radius = Math.min(150, (lorVx / Math.max(0.1, omega)) * 8);

        // Field region (shaded gradient)
        const fieldGrad = ctx.createLinearGradient(120 * U, 110, width - 120 * U, 110);
        fieldGrad.addColorStop(0, 'rgba(148,163,184,0.1)');
        fieldGrad.addColorStop(0.5, 'rgba(56,189,248,0.2)');
        fieldGrad.addColorStop(1, 'rgba(148,163,184,0.1)');
        ctx.strokeStyle = fieldGrad;
        ctx.lineWidth = 1;
        for (let x = 120 * U; x < width - 120 * U; x += 46) {
          ctx.beginPath();
          ctx.moveTo(x, 110);
          ctx.lineTo(x, height - 110);
          ctx.stroke();
        }

        // Helix (projected, gradient)
        const helixGrad = ctx.createLinearGradient(130 * U, centerY, width - 130 * U, centerY);
        helixGrad.addColorStop(0, '#38bdf8'); helixGrad.addColorStop(1, '#a855f7');
        ctx.strokeStyle = helixGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 320; i++) {
          const s = (i / 320) * 16;
          const px = 130 * U + s * 32 * U + Math.cos(omega * s) * radius * 0.4;
          const py = centerY + Math.sin(omega * s) * radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Particle (shaded)
        const sNow = (t * 2) % 16;
        const dotX = 130 * U + sNow * 32 * U + Math.cos(omega * sNow) * radius * 0.4;
        const dotY = centerY + Math.sin(omega * sNow) * radius;
        const pGrad = ctx.createRadialGradient(dotX - 2, dotY - 2, 1, dotX, dotY, 8);
        pGrad.addColorStop(0, '#d8b4fe'); pGrad.addColorStop(1, '#6b21a8');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(Math.max(40, Math.min(width - 40, dotX)), Math.max(80, Math.min(height - 90, dotY)), 8, 0, Math.PI * 2);
        ctx.fill();

        updateTelemetryState(t, 0.5 * lorMass * Math.hypot(lorVx, lorVy, lorVz), 0, new THREE.Vector3(dotX, dotY, 0), Math.hypot(lorVx, lorVy, lorVz), 0, {
          custom1Name: 'Cyclotron Radius r',
          custom1Val: `${(radius / 8).toFixed(2)} m`,
          custom2Name: 'Cyclotron Frequency',
          custom2Val: `${(omega / (2 * Math.PI)).toFixed(2)} Hz`,
          custom3Name: 'Field Magnitude |B|',
          custom3Val: `${bMag.toFixed(2)} T`
        });
      }

      // =======================================================================
      // 23. BLACK HOLE GRAVITATIONAL LENSING
      // =======================================================================
      else if (activeMode === 'black_hole') {
        const radius = Math.min(40 + Math.max(0, bhMass) * 12, Math.min(width, height) * 0.16);
        const cx = centerX;
        const cy = centerY;

        // Accretion disk (gradient)
        for (let i = 6; i >= 1; i--) {
          const ag = ctx.createLinearGradient(cx - radius * (1.5 + i * 0.22), cy, cx + radius * (1.5 + i * 0.22), cy);
          ag.addColorStop(0, `rgba(245,158,11,${0.05 + i * 0.03})`);
          ag.addColorStop(0.5, `rgba(251,191,36,${0.15 + i * 0.05})`);
          ag.addColorStop(1, `rgba(245,158,11,${0.05 + i * 0.03})`);
          ctx.strokeStyle = ag;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(cx, cy, radius * (1.5 + i * 0.22), radius * (0.5 + i * 0.07), 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Photon paths bending around the hole
        ctx.lineWidth = 2;
        for (let i = -3; i <= 3; i++) {
          const impact = bhBeamImpact * 9 + Math.abs(i) * 26;
          ctx.strokeStyle = 'rgba(56,189,248,0.6)';
          ctx.beginPath();
          ctx.moveTo(120, cy + i * 22);
          ctx.quadraticCurveTo(cx - 60, cy + i * 22, cx, cy + Math.sign(i || 1) * Math.min(120, impact * 0.4));
          ctx.quadraticCurveTo(cx + 60, cy + i * 22, width - 120, cy + i * 22);
          ctx.stroke();
        }

        // Event horizon (shaded)
        const ehGrad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, 2, cx, cy, radius);
        ehGrad.addColorStop(0, '#1e293b'); ehGrad.addColorStop(1, '#000000');
        ctx.fillStyle = ehGrad;
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(168,85,247,0.9)';
        ctx.lineWidth = 3;
        ctx.stroke();
        // ring highlight
        const ringGrad = ctx.createRadialGradient(cx, cy, radius - 2, cx, cy, radius + 6);
        ringGrad.addColorStop(0, 'rgba(168,85,247,0.6)');
        ringGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = ringGrad; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy, radius + 2, 0, Math.PI * 2); ctx.stroke();

        updateTelemetryState(0, 0, 0, new THREE.Vector3(bhMass, bhBeamImpact, 0), 0, 0, {
          custom1Name: 'Schwarzschild Radius',
          custom1Val: `${(2.95 * bhMass).toFixed(2)} km`,
          custom2Name: 'Deflection Angle',
          custom2Val: `${((4 * 1.327e11) / Math.max(0.1, bhBeamImpact * 1e9)).toFixed(2)}°`,
          custom3Name: 'Black Hole Mass',
          custom3Val: `${bhMass.toFixed(1)} M☉`
        });
      }

      // =======================================================================
      // 24. CORIOLIS DEFLECTION
      // =======================================================================
      else if (activeMode === 'coriolis') {
        const radius = Math.min(170, Math.min(width, height) * 0.38);
        const cx = centerX;
        const cy = centerY;
        const t = simState.current.time || 0;

        // Rotating disk (gradient)
        const diskGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        diskGrad.addColorStop(0, isLight2 ? 'rgba(226,232,240,0.7)' : 'rgba(30,41,59,0.7)');
        diskGrad.addColorStop(1, isLight2 ? 'rgba(148,163,184,0.3)' : 'rgba(15,23,42,0.3)');
        ctx.fillStyle = diskGrad;
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
        const rimGrad = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy);
        rimGrad.addColorStop(0, '#475569'); rimGrad.addColorStop(1, '#94a3b8');
        ctx.strokeStyle = rimGrad; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();

        // Rotating spokes
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + t * corOmega * 0.4;
          ctx.strokeStyle = 'rgba(148,163,184,0.25)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
          ctx.stroke();
        }

        // Straight inertial path vs rotating-frame deflected path
        const travelTime = 2.4;
        ctx.strokeStyle = 'rgba(148,163,184,0.55)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + radius * 0.9, cy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Deflected path
        const reach = Math.max(40, radius * 0.92);
        const rawX = corSpeed * 9 * travelTime;
        const rawY = 0.5 * Math.abs(corOmega) * corSpeed * 12 * travelTime * travelTime;
        const rawLen = Math.max(1, Math.hypot(rawX, rawY));
        const fit = rawLen > reach ? reach / rawLen : 1;
        const defGrad = ctx.createLinearGradient(cx, cy, cx + radius, cy + radius);
        defGrad.addColorStop(0, '#38bdf8'); defGrad.addColorStop(1, '#a855f7');
        ctx.strokeStyle = defGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const ss = (i / 80) * travelTime;
          const x = cx + corSpeed * 9 * ss * fit;
          const y = cy - 0.5 * corOmega * corSpeed * 12 * ss * ss * fit;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Projectile (shaded)
        const sNow = Math.min(t % travelTime, travelTime);
        const projX = cx + corSpeed * 9 * sNow * fit;
        const projY = cy - 0.5 * corOmega * corSpeed * 12 * sNow * sNow * fit;
        const pGrad = ctx.createRadialGradient(projX - 2, projY - 2, 1, projX, projY, 8);
        pGrad.addColorStop(0, '#d8b4fe'); pGrad.addColorStop(1, '#6b21a8');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(projX, projY, 8, 0, Math.PI * 2);
        ctx.fill();

        const deflect = 0.5 * corOmega * corSpeed * travelTime * travelTime;
        updateTelemetryState(t, 0, 0, new THREE.Vector3(deflect, corSpeed, corOmega), corSpeed, 0, {
          custom1Name: 'Coriolis Accel a_c',
          custom1Val: `${(2 * corOmega * corSpeed).toFixed(2)} m/s²`,
          custom2Name: 'Deflection',
          custom2Val: `${deflect.toFixed(2)} m`,
          custom3Name: 'Frame Rotation Ω',
          custom3Val: `${corOmega.toFixed(2)} rad/s`
        });
      }

      // =======================================================================
      // 25. RADIOACTIVE DECAY
      // =======================================================================
      else if (activeMode === 'nuclear_decay') {
        const t = simState.current.time || 0;
        const remainFraction = Math.pow(0.5, t / Math.max(0.1, nucHalfLife));
        const total = Math.min(nucInitialN, 140);
        const remaining = Math.round(total * remainFraction);
        const cols = Math.max(6, Math.min(14, Math.floor((width - 60) / 24)));
        const spacing = Math.max(14, Math.min(24, (width - 60) / cols));
        const startX = centerX - ((cols - 1) * spacing) / 2;
        const startY = Math.max(topSafe + 16, centerY - 120 * U);

        for (let i = 0; i < total; i++) {
          const x = startX + (i % cols) * spacing;
          const y = startY + Math.floor(i / cols) * spacing;
          const alive = i < remaining;
          const nGrad = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, alive ? 7 : 4);
          nGrad.addColorStop(0, alive ? '#7dd3fc' : '#94a3b8');
          nGrad.addColorStop(1, alive ? '#0369a1' : '#334155');
          ctx.fillStyle = nGrad;
          ctx.beginPath(); ctx.arc(x, y, alive ? 7 : 4, 0, Math.PI * 2); ctx.fill();
        }

        // Decay curve (gradient plot)
        const plotW = Math.min(260, width - 60);
        const plotH = Math.min(110, height * 0.18);
        const plotX = centerX - plotW / 2;
        const plotY = Math.max(startY + Math.ceil(total / cols) * spacing + 14, height - bottomSafe - plotH - 10);
        const pGrad = ctx.createLinearGradient(plotX, plotY, plotX, plotY + plotH);
        pGrad.addColorStop(0, isLight2 ? 'rgba(255,255,255,0.6)' : 'rgba(15,23,42,0.6)');
        pGrad.addColorStop(1, isLight2 ? 'rgba(226,232,240,0.4)' : 'rgba(30,41,59,0.5)');
        ctx.fillStyle = pGrad;
        rr(plotX, plotY, plotW, plotH, 6); ctx.fill();
        ctx.strokeStyle = isLight2 ? '#94a3b8' : '#475569';
        ctx.lineWidth = 2;
        rr(plotX, plotY, plotW, plotH, 6); ctx.stroke();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const tt = (i / 100) * nucHalfLife * 4;
          const frac = Math.pow(0.5, tt / Math.max(0.1, nucHalfLife));
          const x = plotX + (i / 100) * plotW;
          const y = plotY + plotH - frac * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        updateTelemetryState(t, 0, 0, new THREE.Vector3(remaining, total - remaining, 0), 0, 0, {
          custom1Name: 'Remaining Nuclei',
          custom1Val: `${remaining} / ${total}`,
          custom2Name: 'Half Life t½',
          custom2Val: `${nucHalfLife.toFixed(1)} s`,
          custom3Name: 'Elapsed Time',
          custom3Val: `${t.toFixed(1)} s`
        });
      }

      // =======================================================================
      // 26. 1D HEAT CONDUCTION
      // =======================================================================
      else if (activeMode === 'heat_conduction') {
        const t = simState.current.time || 0;
        const rodW = Math.min(width - 80, 560);
        const rodX = centerX - rodW / 2;
        const rodY = centerY - 30;
        const rodH = 60;
        const alpha = Math.min(1, (heaConductivity / 400) * (0.4 + t * 0.06));

        // Rod with temperature gradient
        const grad = ctx.createLinearGradient(rodX, 0, rodX + rodW, 0);
        grad.addColorStop(0, `rgba(239,68,68,${0.35 + alpha * 0.6})`);
        grad.addColorStop(1, `rgba(56,189,248,${0.35 + alpha * 0.4})`);
        ctx.fillStyle = grad;
        ctx.fillRect(rodX, rodY, rodW, rodH);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(rodX, rodY, rodW, rodH);

        // Temperature curve (scaled to the rod so it never leaves the stage)
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const x = rodX + (i / 100) * rodW;
          const y = rodY - 44 * U + (i / 100) * 34 * U;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // End labels
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${heaTempLeft} K`, rodX + 30, rodY + rodH + 22);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(`${heaTempRight} K`, rodX + rodW - 30, rodY + rodH + 22);

        const flux = (heaConductivity * (heaTempLeft - heaTempRight)) / 1.0;
        updateTelemetryState(t, 0, 0, new THREE.Vector3(heaTempLeft, heaTempRight, 0), 0, 0, {
          custom1Name: 'Heat Flux q',
          custom1Val: `${(flux / 1000).toFixed(1)} kW/m²`,
          custom2Name: 'Conductivity k',
          custom2Val: `${heaConductivity} W/m·K`,
          custom3Name: 'ΔT',
          custom3Val: `${(heaTempLeft - heaTempRight).toFixed(0)} K`
        });
      }

      // =======================================================================
      // 27. MICHELSON INTERFEROMETER
      // =======================================================================
      else if (activeMode === 'michelson') {
        const cx = Math.max(120, centerX - 120 * U);
        const cy = centerY;
        const arm = Math.min(150, width * 0.22) * Math.max(0.7, U);

        // Beamsplitter (shaded)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        const bsGrad = ctx.createLinearGradient(-6, -60, 6, 60);
        bsGrad.addColorStop(0, 'rgba(203,213,225,0.9)');
        bsGrad.addColorStop(1, 'rgba(100,116,139,0.7)');
        ctx.fillStyle = bsGrad;
        ctx.fillRect(-6, -60, 12, 120);
        ctx.restore();

        // Mirrors (shaded)
        const mirGrad = ctx.createLinearGradient(cx - 40, cy - arm, cx + 40, cy + arm);
        mirGrad.addColorStop(0, '#94a3b8'); mirGrad.addColorStop(1, '#475569');
        ctx.strokeStyle = mirGrad;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + arm, cy - 40);
        ctx.lineTo(cx + arm, cy + 40);
        ctx.moveTo(cx - 40, cy - arm);
        ctx.lineTo(cx + 40, cy - arm);
        ctx.stroke();

        // Beams (gradient)
        const beamGrad = ctx.createLinearGradient(cx - arm, cy, cx + arm, cy);
        beamGrad.addColorStop(0, '#ef4444'); beamGrad.addColorStop(0.5, '#fca5a5'); beamGrad.addColorStop(1, '#ef4444');
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - arm, cy);
        ctx.lineTo(cx, cy);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + arm, cy);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - arm);
        ctx.stroke();

        // Fringe rings
        const screenX = cx + arm + 40;
        const rings = Math.max(1, Math.min(10, Math.round(micMirrorDisplacement * 4)));
        for (let i = rings; i >= 1; i--) {
          ctx.strokeStyle = `rgba(56,189,248,${0.15 + (i / rings) * 0.5})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(screenX + 90, cy, i * 13, 0, Math.PI * 2);
          ctx.stroke();
        }

        updateTelemetryState(0, 0, 0, new THREE.Vector3(micWavelength, micMirrorDisplacement, 0), 0, 0, {
          custom1Name: 'Fringe Shift',
          custom1Val: `${((2 * micMirrorDisplacement * 1000) / micWavelength).toFixed(1)} fringes`,
          custom2Name: 'Mirror Displacement',
          custom2Val: `${micMirrorDisplacement.toFixed(2)} µm`,
          custom3Name: 'Wavelength λ',
          custom3Val: `${micWavelength.toFixed(1)} nm`
        });
      }

      // =======================================================================
      // 28. CYCLOTRON SPIRAL
      // =======================================================================
      else if (activeMode === 'cyclotron') {
        const t = simState.current.time || 0;
        const cx = centerX;
        const cy = centerY;
        const maxR = Math.min(width, height) * 0.34;
        const turns = Math.max(2, Math.min(8, 4 + Math.round(cycMagneticB)));
        const bMag = cycMagneticB;

        // Dees (shaded)
        const deeGrad = ctx.createLinearGradient(cx - maxR, cy, cx + maxR, cy);
        deeGrad.addColorStop(0, 'rgba(148,163,184,0.6)'); deeGrad.addColorStop(0.5, 'rgba(56,189,248,0.4)'); deeGrad.addColorStop(1, 'rgba(148,163,184,0.6)');
        ctx.strokeStyle = deeGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, Math.PI / 2, (3 * Math.PI) / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();

        // Spiral path (gradient)
        const spGrad = ctx.createLinearGradient(cx - maxR, cy, cx + maxR, cy);
        spGrad.addColorStop(0, '#38bdf8'); spGrad.addColorStop(1, '#a855f7');
        ctx.strokeStyle = spGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 360; i++) {
          const p = i / 360;
          const ang = p * turns * Math.PI * 2;
          const r = 18 + p * (maxR - 18);
          const x = cx + Math.cos(ang) * r;
          const y = cy + Math.sin(ang) * r; 
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Particle on the current turn
        const pNow = ((t * 0.08 * Math.max(0.4, Math.min(2.5, cycMagneticB))) % 1);
        const angNow = pNow * turns * Math.PI * 2;
        const rNow = 18 + pNow * (maxR - 18);
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angNow) * rNow, cy + Math.sin(angNow) * rNow, 8, 0, Math.PI * 2);
        ctx.fill();

        // Gap with accelerating field
        ctx.strokeStyle = 'rgba(250,204,21,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy - maxR);
        ctx.lineTo(cx, cy + maxR);
        ctx.stroke();

        const freq = (cycMagneticB * 1.6e-19) / (2 * Math.PI * 1.67e-27);
        updateTelemetryState(t, 0, 0, new THREE.Vector3(rNow, 0, 0), 0, 0, {
          custom1Name: 'Cyclotron Frequency',
          custom1Val: `${(freq / 1e6).toFixed(2)} MHz`,
          custom2Name: 'Accelerating Voltage',
          custom2Val: `${cycVoltage.toFixed(1)} kV`,
          custom3Name: 'Magnetic Field B',
          custom3Val: `${bMag.toFixed(1)} T`
        });
      }

      // General fallback, kept only as a safety net.
      else {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Active Simulation Mode: ${activeMode.toUpperCase()}`, centerX, centerY);
      }

      ctx.restore();
    };

    frameId = requestAnimationFrame(render2D);

    const intersectionObserver = typeof IntersectionObserver !== 'undefined' && canvas2dRef.current
      ? new IntersectionObserver((entries) => {
          inView2dRef.current = entries.some((e) => e.isIntersecting);
        })
      : undefined;
    if (intersectionObserver && canvas2dRef.current) intersectionObserver.observe(canvas2dRef.current);

    return () => {
      cancelAnimationFrame(frameId);
      intersectionObserver?.disconnect();
    };
  }, [
    is2DMode,
    activeMode,
    isPlaying,
    simSpeed,
    levEffortDist,
    levLoadDist,
    levLoadMass,
    levEffortForce,
    pulCount,
    pulLoadMass,
    incAngle,
    incMass,
    incFriction,
    buoFluidDensity,
    buoObjectDensity,
    buoObjectVolume,
    refAngle,
    refN1,
    refN2,
    rlcResistance,
    rlcInductance,
    rlcCapacitance,
    rlcVoltage,
    rlcFrequency,
    qntLevel,
    qntWellWidth,
    showVectors,
    balVelocity,
    balAngle,
    balHeight,
    balGravity,
    balMass,
    shaSourceSize,
    shaObstacleDist,
    shaObstacleSize,
    magStrength,
    magPoleDist,
    penType,
    penLength1,
    penLength2,
    penMass1,
    penMass2,
    penAngle1,
    penAngle2,
    penDamping,
    oscMass,
    oscSpringK,
    oscDampingC,
    oscInitialX,
    colMass1,
    colMass2,
    colVel1,
    colVel2,
    colRestitution,
    strFreq,
    strAmplitude,
    strTension,
    strBoundary,
    optWavelength,
    optSlitSeparation,
    optScreenDistance,
    fluDensity,
    fluInletVel,
    fluRadiusIn,
    fluRadiusOut,
    thermoTemp,
    thermoCount,
    thermoVolume,
    charges,
    dopSourceSpeed,
    dopFrequency,
    rcVoltage,
    rcResistance,
    rcCapacitance,
    rcState,
    peWavelength,
    peIntensity,
    peWorkFunction,
    peStoppingVoltage,
    lorCharge,
    lorMass,
    lorVx,
    lorVy,
    lorVz,
    lorBx,
    lorBy,
    lorBz,
    bhMass,
    bhBeamImpact,
    corOmega,
    corSpeed,
    nucHalfLife,
    nucInitialN,
    heaConductivity,
    heaTempLeft,
    heaTempRight,
    micWavelength,
    micMirrorDisplacement,
    cycMagneticB,
    cycVoltage,
    isTelemetryOpen
  ]);

  // All 30 Simulation Definitions Categorized
  const simulationsList: Array<{
    id: PhysicsMode;
    name: string;
    grade: GradeLevel;
    cat: CategoryFilter;
    icon: any;
    desc: string;
    badge: string;
  }> = [
    // Elementary (5th-8th Grade)
    { id: 'lever', name: 'Archimedes Lever', grade: 'elem', cat: 'mechanics', icon: Scale, desc: 'Torque balance, fulcrum pivot distance & mechanical advantage', badge: '5th Grade' },
    { id: 'pulley', name: 'Block & Tackle Pulley', grade: 'elem', cat: 'mechanics', icon: Anchor, desc: 'Reduce required effort force with multi-rope pulley wheels', badge: '6th Grade' },
    { id: 'inclined_plane', name: 'Inclined Plane Ramp', grade: 'elem', cat: 'mechanics', icon: ArrowUpRight, desc: 'Ramp inclination angle, static friction & normal forces', badge: '6th Grade' },
    { id: 'buoyancy', name: 'Archimedes Buoyancy', grade: 'elem', cat: 'thermal', icon: Droplet, desc: 'Fluid density vs object density, floating & sinking equilibrium', badge: '7th Grade' },
    { id: 'reflection_refraction', name: "Snell's Refraction", grade: 'elem', cat: 'optics', icon: Sun, desc: 'Light refraction across glass/water boundaries & critical angle', badge: '7th Grade' },
    { id: 'shadow_eclipse', name: 'Shadow Umbra & Penumbra', grade: 'elem', cat: 'optics', icon: Eye, desc: 'Light source geometry, solar/lunar eclipse shadow profiles', badge: '5th Grade' },
    { id: 'magnet_iron', name: 'Bar Magnet Fields', grade: 'elem', cat: 'em', icon: Magnet, desc: 'N/S dipole attraction/repulsion & iron filing field vector alignment', badge: '6th Grade' },

    // High School (9th-12th Grade)
    { id: 'ballistics', name: 'Projectile Motion', grade: 'hs', cat: 'mechanics', icon: Target, desc: 'RK4 parabolic ballistics with elevation angle & air drag', badge: 'High School' },
    { id: 'pendulum', name: 'Chaotic Pendulum', grade: 'hs', cat: 'mechanics', icon: Repeat, desc: 'Non-linear double pendulum chaos & phase space trajectory', badge: 'High School' },
    { id: 'orbital', name: 'Keplerian Orbits', grade: 'hs', cat: 'mechanics', icon: Orbit, desc: 'Gravitational N-body orbital speeds, moons & escape velocity', badge: 'High School' },
    { id: 'oscillator', name: 'Driven Resonance', grade: 'hs', cat: 'mechanics', icon: Activity, desc: 'Mass-spring damper resonance under harmonic driving force', badge: 'High School' },
    { id: 'collision', name: '1D Elastic Collisions', grade: 'hs', cat: 'mechanics', icon: CircleDot, desc: 'Momentum conservation & coefficient of restitution impulse', badge: 'High School' },
    { id: 'wave_string', name: 'Transverse String Waves', grade: 'hs', cat: 'waves', icon: Waves, desc: 'Standing wave harmonics, string tension & node reflections', badge: 'High School' },
    { id: 'wave_optics', name: "Young's Double Slit", grade: 'hs', cat: 'optics', icon: Lightbulb, desc: 'Laser interference fringes, slit separation & diffraction', badge: 'High School' },
    { id: 'fluid_dynamics', name: 'Venturi Bernoulli Fluid', grade: 'hs', cat: 'thermal', icon: Droplet, desc: 'Pipe constriction speedup & Bernoulli pressure manometer drop', badge: 'High School' },
    { id: 'thermodynamics', name: 'Ideal Gas Kinetic Law', grade: 'hs', cat: 'thermal', icon: Thermometer, desc: 'Maxwell-Boltzmann gas particle speed distribution & temperature', badge: 'High School' },
    { id: 'electrostatics', name: 'Coulomb Charge Grid', grade: 'hs', cat: 'em', icon: Radio, desc: 'Multiple +Q and -Q charges, vector electric field grid', badge: 'High School' },
    { id: 'circuits_rlc', name: 'RLC AC Circuit', grade: 'hs', cat: 'em', icon: Cpu, desc: 'Resonance frequency curve, impedance & current phase angle', badge: 'High School' },
    { id: 'doppler_effect', name: 'Acoustic Doppler Shift', grade: 'hs', cat: 'waves', icon: RadioReceiver, desc: 'Frequency shifts & supersonic Mach shock wave cone', badge: 'High School' },
    { id: 'capacitor_rc', name: 'Capacitor RC Transient', grade: 'hs', cat: 'em', icon: Battery, desc: 'Exponential charging/discharging curves & time constant tau', badge: 'High School' },
    { id: 'photoelectric', name: 'Photoelectric Effect', grade: 'hs', cat: 'quantum', icon: Zap, desc: 'Photon energy E=hf, metal work function & stopping potential', badge: 'High School' },

    // College & PG (Advanced)
    { id: 'lorentz', name: 'Relativistic Lorentz Force', grade: 'pg', cat: 'em', icon: Sparkles, desc: 'Helical particle trajectories in E and B vector fields', badge: 'College / PG' },
    { id: 'black_hole', name: 'Black Hole Lensing', grade: 'pg', cat: 'quantum', icon: Sun, desc: 'General relativity photon deflection & accretion disk', badge: 'College / PG' },
    { id: 'coriolis', name: 'Coriolis Force Frame', grade: 'pg', cat: 'mechanics', icon: RefreshCw, desc: 'Rotating coordinate frame deflection & apparent acceleration', badge: 'College / PG' },
    { id: 'nuclear_decay', name: 'Radioactive Decay Chain', grade: 'pg', cat: 'quantum', icon: ZapOff, desc: 'Exponential half-life decay statistics & daughter accumulation', badge: 'College / PG' },
    { id: 'heat_conduction', name: '1D Fourier Heat Diffusion', grade: 'pg', cat: 'thermal', icon: HeatIcon, desc: 'Partial differential transient heat diffusion equation', badge: 'College / PG' },
    { id: 'michelson', name: 'Michelson Interferometer', grade: 'pg', cat: 'optics', icon: Box, desc: 'Sub-micron mirror path length interference ring pattern', badge: 'College / PG' },
    { id: 'quantum_well', name: '1D Infinite Quantum Well', grade: 'pg', cat: 'quantum', icon: Atom, desc: 'Quantum wavefunctions psi_n & probability density levels', badge: 'College / PG' },
    { id: 'cyclotron', name: 'Cyclotron Particle Accel.', grade: 'pg', cat: 'em', icon: Compass, desc: 'Resonant RF gap acceleration & outward magnetic spiral', badge: 'College / PG' },
    { id: 'gyroscope', name: 'Gyroscopic Precession', grade: 'pg', cat: 'mechanics', icon: RotateCcw, desc: 'Precession frequency Omega_p & angular momentum conservation', badge: 'College / PG' }
  ];

  const filteredSims = simulationsList.filter((s) => {
    const matchesGrade = gradeFilter === 'all' || s.grade === gradeFilter;
    const matchesCategory = categoryFilter === 'all' || s.cat === categoryFilter;
    const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesGrade && matchesCategory && matchesSearch;
  });

  const renderControls = () => (
    <div className="space-y-4">
      {activeMode === 'lever' && (<>
        <CSlider label="Effort distance" value={levEffortDist} min={0.5} max={4.0} step={0.1} unit="m" onChange={setLevEffortDist} />
        <CSlider label="Load distance" value={levLoadDist} min={0.5} max={3.0} step={0.1} unit="m" onChange={setLevLoadDist} />
        <CSlider label="Load mass" value={levLoadMass} min={10} max={200} step={5} unit="kg" onChange={setLevLoadMass} />
        <CSlider label="Effort force" value={levEffortForce} min={50} max={500} step={10} unit="N" onChange={setLevEffortForce} />
      </>)}
      {activeMode === 'pulley' && (<>
        <CSelect label="Pulley count" value={pulCount} options={[{v:1,l:'1'},{v:2,l:'2'},{v:3,l:'3'},{v:4,l:'4'}]} onChange={setPulCount} />
        <CSlider label="Load mass" value={pulLoadMass} min={5} max={100} step={1} unit="kg" onChange={setPulLoadMass} />
      </>)}
      {activeMode === 'inclined_plane' && (<>
        <CSlider label="Incline angle" value={incAngle} min={0} max={80} step={1} unit="deg" onChange={setIncAngle} />
        <CSlider label="Mass" value={incMass} min={1} max={50} step={1} unit="kg" onChange={setIncMass} />
        <CSlider label="Friction coefficient" value={incFriction} min={0} max={1} step={0.01} unit="μ" onChange={setIncFriction} />
      </>)}
      {activeMode === 'buoyancy' && (<>
        <CSlider label="Fluid density" value={buoFluidDensity} min={500} max={14000} step={50} unit="kg/m³" onChange={setBuoFluidDensity} />
        <CSlider label="Object density" value={buoObjectDensity} min={100} max={8000} step={10} unit="kg/m³" onChange={setBuoObjectDensity} />
        <CSlider label="Object volume" value={buoObjectVolume} min={0.001} max={0.1} step={0.001} unit="m³" onChange={setBuoObjectVolume} />
      </>)}
      {activeMode === 'reflection_refraction' && (<>
        <CSlider label="Incidence angle" value={refAngle} min={0} max={89} step={1} unit="deg" onChange={setRefAngle} />
        <CSlider label="Medium 1 index n1" value={refN1} min={1.0} max={2.5} step={0.01} unit="" onChange={setRefN1} />
        <CSlider label="Medium 2 index n2" value={refN2} min={1.0} max={2.5} step={0.01} unit="" onChange={setRefN2} />
      </>)}
      {activeMode === 'shadow_eclipse' && (<>
        <CSlider label="Source size" value={shaSourceSize} min={5} max={60} step={1} unit="px" onChange={setShaSourceSize} />
        <CSlider label="Obstacle distance" value={shaObstacleDist} min={40} max={300} step={1} unit="px" onChange={setShaObstacleDist} />
        <CSlider label="Obstacle size" value={shaObstacleSize} min={10} max={80} step={1} unit="px" onChange={setShaObstacleSize} />
      </>)}
      {activeMode === 'magnet_iron' && (<>
        <CSlider label="Magnet strength" value={magStrength} min={1} max={10} step={0.1} unit="" onChange={setMagStrength} />
        <CSlider label="Pole separation" value={magPoleDist} min={40} max={200} step={1} unit="px" onChange={setMagPoleDist} />
      </>)}
      {activeMode === 'ballistics' && (<>
        <button onClick={resetSimulation} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-bold flex items-center justify-center space-x-2 shadow-lg shadow-sky-500/25 transition active:scale-95 min-h-[40px]">
          <Flame className="w-4 h-4" /><span>Fire Cannon / Launch</span>
        </button>
        <CSlider label="Launch velocity" value={balVelocity} min={5} max={150} step={1} unit="m/s" onChange={setBalVelocity} />
        <CSlider label="Elevation angle" value={balAngle} min={0} max={90} step={1} unit="deg" onChange={setBalAngle} />
        <CSlider label="Azimuth angle" value={balAzimuth} min={-90} max={90} step={1} unit="deg" onChange={setBalAzimuth} />
        <CSlider label="Launch height" value={balHeight} min={0} max={50} step={0.5} unit="m" onChange={setBalHeight} />
        <CSlider label="Mass" value={balMass} min={0.1} max={10} step={0.1} unit="kg" onChange={setBalMass} />
        <CSlider label="Gravity" value={balGravity} min={1} max={25} step={0.1} unit="m/s²" onChange={setBalGravity} />
        <CToggle label="Air resistance" value={balAirResist} onChange={setBalAirResist} />
        <CSlider label="Drag coefficient" value={balDragCoeff} min={0.1} max={1.2} step={0.01} unit="" onChange={setBalDragCoeff} />
        <CSlider label="Air density" value={balAirDensity} min={0.1} max={2.0} step={0.01} unit="kg/m³" onChange={setBalAirDensity} />
        <CSlider label="Projectile radius" value={balRadius} min={0.05} max={1.0} step={0.01} unit="m" onChange={setBalRadius} />
      </>)}
      {activeMode === 'pendulum' && (<>
        <CSelect label="Pendulum type" value={penType} options={[{v:'simple',l:'Simple'},{v:'damped',l:'Damped'},{v:'double',l:'Double'}]} onChange={setPenType} />
        <CSlider label="Length 1" value={penLength1} min={0.5} max={6} step={0.1} unit="m" onChange={setPenLength1} />
        <CSlider label="Length 2" value={penLength2} min={0.5} max={6} step={0.1} unit="m" onChange={setPenLength2} />
        <CSlider label="Mass 1" value={penMass1} min={0.5} max={5} step={0.1} unit="kg" onChange={setPenMass1} />
        <CSlider label="Mass 2" value={penMass2} min={0.5} max={5} step={0.1} unit="kg" onChange={setPenMass2} />
        <CSlider label="Initial angle 1" value={penAngle1} min={-180} max={180} step={1} unit="deg" onChange={setPenAngle1} />
        <CSlider label="Initial angle 2" value={penAngle2} min={-180} max={180} step={1} unit="deg" onChange={setPenAngle2} />
        <CSlider label="Damping" value={penDamping} min={0} max={0.5} step={0.01} unit="" onChange={setPenDamping} />
      </>)}
      {activeMode === 'orbital' && (<>
        <CSlider label="Gravitational constant G" value={orbG} min={1} max={50} step={1} unit="" onChange={setOrbG} />
        <CSlider label="Central mass" value={orbCentralMass} min={100} max={10000} step={50} unit="kg" onChange={setOrbCentralMass} />
        <CSlider label="Orbit radius" value={orbSatRadius} min={5} max={80} step={1} unit="m" onChange={setOrbSatRadius} />
        <CSlider label="Satellite velocity" value={orbSatVelocity} min={1} max={80} step={1} unit="m/s" onChange={setOrbSatVelocity} />
        <CSlider label="Satellite mass" value={orbSatMass} min={0.1} max={10} step={0.1} unit="kg" onChange={setOrbSatMass} />
        <CToggle label="Add moon" value={orbAddMoon} onChange={setOrbAddMoon} />
      </>)}
      {activeMode === 'oscillator' && (<>
        <CSlider label="Mass" value={oscMass} min={0.5} max={10} step={0.1} unit="kg" onChange={setOscMass} />
        <CSlider label="Spring constant k" value={oscSpringK} min={1} max={60} step={0.5} unit="N/m" onChange={setOscSpringK} />
        <CSlider label="Damping c" value={oscDampingC} min={0} max={5} step={0.1} unit="N·s/m" onChange={setOscDampingC} />
        <CSlider label="Driving force" value={oscDrivingF} min={0} max={10} step={0.1} unit="N" onChange={setOscDrivingF} />
        <CSlider label="Driving frequency" value={oscDrivingFreq} min={0.1} max={10} step={0.01} unit="rad/s" onChange={setOscDrivingFreq} />
        <CSlider label="Initial displacement" value={oscInitialX} min={-8} max={8} step={0.1} unit="m" onChange={setOscInitialX} />
      </>)}
      {activeMode === 'collision' && (<>
        <CSlider label="Mass 1" value={colMass1} min={0.5} max={10} step={0.1} unit="kg" onChange={setColMass1} />
        <CSlider label="Mass 2" value={colMass2} min={0.5} max={10} step={0.1} unit="kg" onChange={setColMass2} />
        <CSlider label="Velocity 1" value={colVel1} min={-20} max={20} step={0.5} unit="m/s" onChange={setColVel1} />
        <CSlider label="Velocity 2" value={colVel2} min={-20} max={20} step={0.5} unit="m/s" onChange={setColVel2} />
        <CSlider label="Restitution e" value={colRestitution} min={0} max={1} step={0.01} unit="" onChange={setColRestitution} />
      </>)}
      {activeMode === 'wave_string' && (<>
        <CSlider label="Frequency" value={strFreq} min={0.5} max={8} step={0.1} unit="Hz" onChange={setStrFreq} />
        <CSlider label="Amplitude" value={strAmplitude} min={5} max={80} step={1} unit="px" onChange={setStrAmplitude} />
        <CSlider label="Tension" value={strTension} min={10} max={200} step={1} unit="N" onChange={setStrTension} />
        <CSelect label="Boundary" value={strBoundary} options={[{v:'fixed',l:'Fixed'},{v:'free',l:'Free'}]} onChange={setStrBoundary} />
      </>)}
      {activeMode === 'wave_optics' && (<>
        <CSlider label="Wavelength" value={optWavelength} min={380} max={780} step={0.1} unit="nm" onChange={setOptWavelength} />
        <CSlider label="Slit separation" value={optSlitSeparation} min={0.05} max={1.0} step={0.01} unit="mm" onChange={setOptSlitSeparation} />
        <CSlider label="Slit width" value={optSlitWidth} min={0.01} max={0.5} step={0.01} unit="mm" onChange={setOptSlitWidth} />
        <CSlider label="Screen distance" value={optScreenDistance} min={0.5} max={5} step={0.1} unit="m" onChange={setOptScreenDistance} />
      </>)}
      {activeMode === 'fluid_dynamics' && (<>
        <CSlider label="Fluid density" value={fluDensity} min={500} max={2000} step={10} unit="kg/m³" onChange={setFluDensity} />
        <CSlider label="Inlet velocity" value={fluInletVel} min={0.5} max={10} step={0.1} unit="m/s" onChange={setFluInletVel} />
        <CSlider label="Inlet radius" value={fluRadiusIn} min={0.05} max={0.3} step={0.01} unit="m" onChange={setFluRadiusIn} />
        <CSlider label="Outlet radius" value={fluRadiusOut} min={0.02} max={0.2} step={0.01} unit="m" onChange={setFluRadiusOut} />
      </>)}
      {activeMode === 'thermodynamics' && (<>
        <CSlider label="Temperature" value={thermoTemp} min={100} max={800} step={5} unit="K" onChange={setThermoTemp} />
        <CSlider label="Particle count" value={thermoCount} min={20} max={200} step={5} unit="" onChange={setThermoCount} />
        <CSlider label="Volume" value={thermoVolume} min={30} max={150} step={1} unit="%" onChange={setThermoVolume} />
      </>)}
      {activeMode === 'electrostatics' && (
        <p className="text-slate-400 text-xs">Drag charges on the canvas to move them. Reset restores two opposite charges.</p>
      )}
      {activeMode === 'circuits_rlc' && (<>
        <CSlider label="Resistance" value={rlcResistance} min={1} max={100} step={1} unit="Ω" onChange={setRlcResistance} />
        <CSlider label="Inductance" value={rlcInductance} min={0.01} max={1} step={0.01} unit="H" onChange={setRlcInductance} />
        <CSlider label="Capacitance" value={rlcCapacitance} min={1} max={500} step={1} unit="μF" onChange={setRlcCapacitance} />
        <CSlider label="Voltage" value={rlcVoltage} min={1} max={24} step={1} unit="V" onChange={setRlcVoltage} />
        <CSlider label="AC frequency" value={rlcFrequency} min={5} max={150} step={0.5} unit="Hz" onChange={setRlcFrequency} />
      </>)}
      {activeMode === 'doppler_effect' && (<>
        <CSlider label="Source speed" value={dopSourceSpeed} min={0} max={400} step={5} unit="m/s" onChange={setDopSourceSpeed} />
        <CSlider label="Source frequency" value={dopFrequency} min={100} max={1000} step={10} unit="Hz" onChange={setDopFrequency} />
      </>)}
      {activeMode === 'capacitor_rc' && (<>
        <CSlider label="Voltage" value={rcVoltage} min={1} max={24} step={1} unit="V" onChange={setRcVoltage} />
        <CSlider label="Resistance" value={rcResistance} min={1} max={100} step={1} unit="kΩ" onChange={setRcResistance} />
        <CSlider label="Capacitance" value={rcCapacitance} min={10} max={2000} step={10} unit="μF" onChange={setRcCapacitance} />
        <CSelect label="State" value={rcState} options={[{v:'charging',l:'Charging'},{v:'discharging',l:'Discharging'}]} onChange={setRcState} />
      </>)}
      {activeMode === 'photoelectric' && (<>
        <CSlider label="Wavelength" value={peWavelength} min={100} max={800} step={1} unit="nm" onChange={setPeWavelength} />
        <CSlider label="Intensity" value={peIntensity} min={0} max={100} step={1} unit="%" onChange={setPeIntensity} />
        <CSlider label="Work function" value={peWorkFunction} min={1} max={6} step={0.1} unit="eV" onChange={setPeWorkFunction} />
        <CSlider label="Stopping voltage" value={peStoppingVoltage} min={0} max={10} step={0.1} unit="V" onChange={setPeStoppingVoltage} />
      </>)}
      {activeMode === 'lorentz' && (<>
        <CSlider label="Charge" value={lorCharge} min={-5} max={5} step={0.1} unit="C" onChange={setLorCharge} />
        <CSlider label="Mass" value={lorMass} min={0.1} max={5} step={0.1} unit="kg" onChange={setLorMass} />
        <CSlider label="Velocity x" value={lorVx} min={-15} max={15} step={0.5} unit="m/s" onChange={setLorVx} />
        <CSlider label="Velocity y" value={lorVy} min={-15} max={15} step={0.5} unit="m/s" onChange={setLorVy} />
        <CSlider label="Velocity z" value={lorVz} min={-15} max={15} step={0.5} unit="m/s" onChange={setLorVz} />
        <CSlider label="B field x" value={lorBx} min={-3} max={3} step={0.1} unit="T" onChange={setLorBx} />
        <CSlider label="B field y" value={lorBy} min={-3} max={3} step={0.1} unit="T" onChange={setLorBy} />
        <CSlider label="B field z" value={lorBz} min={-3} max={3} step={0.1} unit="T" onChange={setLorBz} />
        <CSlider label="E field y" value={lorEy} min={-5} max={5} step={0.1} unit="V/m" onChange={setLorEy} />
      </>)}
      {activeMode === 'black_hole' && (<>
        <CSlider label="Mass" value={bhMass} min={1} max={10} step={0.1} unit="M☉" onChange={setBhMass} />
        <CSlider label="Beam impact param" value={bhBeamImpact} min={3} max={30} step={0.5} unit="m" onChange={setBhBeamImpact} />
      </>)}
      {activeMode === 'coriolis' && (<>
        <CSlider label="Rotation rate Ω" value={corOmega} min={0.1} max={5} step={0.1} unit="rad/s" onChange={setCorOmega} />
        <CSlider label="Launch speed" value={corSpeed} min={1} max={30} step={0.5} unit="m/s" onChange={setCorSpeed} />
      </>)}
      {activeMode === 'nuclear_decay' && (<>
        <CSlider label="Half-life" value={nucHalfLife} min={0.5} max={20} step={0.5} unit="s" onChange={setNucHalfLife} />
        <CSlider label="Initial nuclei" value={nucInitialN} min={10} max={300} step={5} unit="" onChange={setNucInitialN} />
      </>)}
      {activeMode === 'heat_conduction' && (<>
        <CSlider label="Conductivity" value={heaConductivity} min={1} max={400} step={1} unit="W/mK" onChange={setHeaConductivity} />
        <CSlider label="Left temp" value={heaTempLeft} min={250} max={500} step={1} unit="K" onChange={setHeaTempLeft} />
        <CSlider label="Right temp" value={heaTempRight} min={200} max={400} step={1} unit="K" onChange={setHeaTempRight} />
      </>)}
      {activeMode === 'michelson' && (<>
        <CSlider label="Wavelength" value={micWavelength} min={400} max={800} step={0.1} unit="nm" onChange={setMicWavelength} />
        <CSlider label="Mirror displacement" value={micMirrorDisplacement} min={0} max={5} step={0.01} unit="μm" onChange={setMicMirrorDisplacement} />
      </>)}
      {activeMode === 'quantum_well' && (<>
        <CSelect label="Energy level n" value={qntLevel} options={[{v:1,l:'n=1'},{v:2,l:'n=2'},{v:3,l:'n=3'},{v:4,l:'n=4'}]} onChange={setQntLevel} />
        <CSlider label="Well width" value={qntWellWidth} min={0.5} max={3} step={0.1} unit="nm" onChange={setQntWellWidth} />
      </>)}
      {activeMode === 'cyclotron' && (<>
        <CSlider label="Magnetic field B" value={cycMagneticB} min={0.5} max={3} step={0.1} unit="T" onChange={setCycMagneticB} />
        <CSlider label="Accelerating voltage" value={cycVoltage} min={1} max={20} step={0.5} unit="kV" onChange={setCycVoltage} />
      </>)}
      {activeMode === 'gyroscope' && (<>
        <CSlider label="Spin rate" value={gyroSpinRate} min={10} max={500} step={5} unit="rad/s" onChange={setGyroSpinRate} />
        <CSlider label="Mass" value={gyroMass} min={0.5} max={5} step={0.1} unit="kg" onChange={setGyroMass} />
      </>)}
    </div>
  );

  return (
    <div className="pg-root flex overflow-hidden text-slate-100 font-sans select-none" style={{ background: 'var(--glass-bg)', color: 'var(--ink)' }}>
      {isBooting && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950/85 backdrop-blur-sm pg-boot">
          <div className="pg-spinner" aria-hidden="true" />
          <div className="text-cyan-200 text-sm font-semibold tracking-wide">Loading playground</div>
          <div className="text-slate-400 text-xs">Preparing 3D scene…</div>
        </div>
      )}
      {/* LEFT SIDEBAR: SIMULATION PICKER & CONTROLS */}
      {/* On small screens it slides in over the stage instead of crowding it. */}
      {isSidebarOpen && (
        <button
          aria-label="Close simulation list"
          onClick={() => setIsSidebarOpen(false)}
          className="lg:hidden fixed inset-0 z-20 bg-slate-950/60"
        />
      )}
      <aside
        aria-hidden={isCompact && !isSidebarOpen}
        className={cn(
          'glass phys-drawer phys-sheet flex flex-col shrink-0 transition-transform duration-300',
          // Phone: bottom sheet. Desktop: static column that always shows.
          'fixed inset-y-0 left-0 z-30 w-[288px] lg:static lg:translate-x-0 lg:w-84',
          isSidebarOpen ? 'phys-sheet-open translate-x-0' : 'phys-drawer-closed -translate-x-full lg:translate-x-0',
        )}
      >
        <div className="lg:hidden flex items-center justify-between px-4 pt-2 pb-1">
          <span className="text-xs font-bold text-slate-300">Simulations &amp; Parameters</span>
          <button type="button" aria-label="Close panel" onClick={() => setIsSidebarOpen(false)} className="pg-icon-btn rounded-lg bg-slate-800 border border-slate-700 text-slate-200">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                title="Return to Main Workspace"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div>
              <h1 className="theme-heading font-extrabold text-base bg-gradient-to-r from-sky-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                Physics Lab Sandbox
              </h1>
              <p className="text-[11px] text-slate-400 font-medium">30 Multi-Level Simulations</p>
            </div>
          </div>
          {onSwitchPlayground && (
            <button
              type="button"
              onClick={() => onSwitchPlayground('atomic')}
              className="ml-auto px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold hover:bg-cyan-500/30 transition"
            >
              Atomic Lab
            </button>
          )}
        </div>

        {/* Sidebar Nav Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 p-1">
          <button
            onClick={() => setSidebarTab('simulations')}
            className={cn(
              'flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition',
              sidebarTab === 'simulations' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'text-slate-400 hover:text-slate-200'
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Simulations ({filteredSims.length})</span>
          </button>

          <button
            onClick={() => setSidebarTab('controls')}
            className={cn(
              'flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition',
              sidebarTab === 'controls' ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'text-slate-400 hover:text-slate-200'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Parameters</span>
          </button>
        </div>

        {/* TAB 1: SIMULATIONS PICKER */}
        {sidebarTab === 'simulations' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-3 border-b border-slate-800 space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search 30 physics experiments..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              {/* Grade Level Pills */}
              <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                {[
                  { id: 'all', label: 'All Grades' },
                  { id: 'elem', label: 'Elementary (5th-8th)' },
                  { id: 'hs', label: 'High School' },
                  { id: 'pg', label: 'College/PG' }
                ].map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setGradeFilter(g.id as GradeLevel)}
                    className={cn(
                      'px-2 py-1 rounded-md transition',
                      gradeFilter === g.id ? 'bg-sky-500 text-white' : 'bg-slate-950 text-slate-400 hover:bg-slate-800'
                    )}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Simulation List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
              {filteredSims.map((sim) => {
                const Icon = sim.icon;
                const isActive = activeMode === sim.id;
                return (
                  <button
                    key={sim.id}
                    onClick={() => {
                      setActiveMode(sim.id);
                      setSidebarTab('controls');
                      setIsSidebarOpen(false);
                    }}
                    className={cn(
                      'w-full p-3 rounded-xl border text-left transition-all group relative overflow-hidden',
                      isActive
                        ? 'bg-gradient-to-r from-sky-500/20 to-indigo-600/20 border-sky-500/60 text-white shadow-lg shadow-sky-500/10'
                        : 'bg-slate-950/40 border-slate-800/80 text-slate-300 hover:bg-slate-800/60 hover:border-slate-700'
                    )}
                  >
                    <div className="flex items-start justify-between mb-1.5">
                      <div className="flex items-center space-x-2">
                        <div className={cn('p-2 rounded-lg', isActive ? 'bg-sky-500 text-white' : 'bg-slate-800 text-sky-400')}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className="font-bold text-xs tracking-tight">{sim.name}</h3>
                      </div>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                        {sim.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">{sim.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: PARAMETERS & CONTROLS */}
        {sidebarTab === 'controls' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <span className="font-bold text-sky-400 uppercase tracking-wider text-[11px] block">
                  {simulationsList.find((s) => s.id === activeMode)?.name}
                </span>
                <span className="block text-[10px] text-slate-400 leading-snug mt-0.5">
                  {simulationsList.find((s) => s.id === activeMode)?.desc}
                </span>
              </div>
              <button onClick={() => { resetParams(activeMode); resetSimulation(); }} className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1 min-h-[36px]" title="Reset to defaults">
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold">Reset</span>
              </button>
            </div>
            {renderControls()}
          </div>
        )}
      </aside>

      {/* MAIN WORKSPACE STAGE */}
      <main className="flex-1 relative h-full overflow-hidden flex flex-col">
        {/* TOP HUD */}
        <header className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-20 flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="glass lg:hidden flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-xl"
            style={{ color: 'var(--ink)' }}
            title="Open simulation list"
          >
            <Layers className="w-4 h-4" />
            <span>{simulationsList.find((s) => s.id === activeMode)?.name || 'Simulations'}</span>
          </button>
          <button
            onClick={() => setIsControlsOpen(true)}
            className="glass lg:hidden flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-xl"
            style={{ color: 'var(--ink)' }}
            title="Open parameters"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Params</span>
          </button>
          <div className="glass flex items-center space-x-3 px-4 py-2 rounded-2xl shadow-xl">
          {activeMode === 'ballistics' && (
            <button
              onClick={() => setBalViewMode(balViewMode === '2d' ? '3d' : '2d')}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold text-xs hover:bg-sky-500/30 transition"
            >
              <Box className="w-4 h-4" />
              <span>{balViewMode === '2d' ? '3D Stage' : '2D Profile Arc'}</span>
            </button>
          )}

          <button
            onClick={() => setIsTelemetryOpen(!isTelemetryOpen)}
            className={cn(
              'flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition',
              isTelemetryOpen ? 'bg-purple-500/20 text-purple-300 border-purple-500/50' : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
            )}
          >
            <BarChart2 className="w-4 h-4" />
            <span>Telemetry</span>
          </button>
          </div>
        </header>

        {/* 3D WebGL Layer */}
        <div ref={canvasRef} className={cn('pg-canvas-layer absolute inset-0 w-full h-full transition-opacity duration-300', is3DMode ? 'opacity-100 z-10' : 'opacity-0 -z-10 pointer-events-none')} />

        {/* 2D HTML5 Layer */}
        <div className={cn('absolute inset-0 w-full h-full transition-opacity duration-300', is2DMode ? 'opacity-100 z-10' : 'opacity-0 -z-10 pointer-events-none')}>
          <canvas
            ref={canvas2dRef}
            className="pg-canvas-layer w-full h-full block touch-none"
            aria-label="Physics simulation stage. Drag to interact."
          />
        </div>

        {is3DMode && (
          <div className="glass absolute top-[4.25rem] sm:top-20 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full text-[11px] font-bold tabular-nums whitespace-nowrap max-w-[calc(100%-1.5rem)] overflow-hidden text-ellipsis" style={{ color: 'var(--ink)' }}>
            {telemetry.custom1Name ? `${telemetry.custom1Name}: ${telemetry.custom1Val}` : ''}{telemetry.custom1Val && telemetry.custom2Val ? ' · ' : ''}{telemetry.custom2Val ? `${telemetry.custom2Name}: ${telemetry.custom2Val}` : ''}{telemetry.custom2Val && telemetry.custom3Val ? ' · ' : ''}{telemetry.custom3Val ? `${telemetry.custom3Name}: ${telemetry.custom3Val}` : ''}
          </div>
        )}

        {showHint && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-20 sm:bottom-24 z-40 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-white/15 bg-slate-950/90 backdrop-blur-2xl p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-bold text-white">How to use this playground</p>
              <button type="button" aria-label="Dismiss hint" onClick={dismissHint} className="pg-icon-btn shrink-0 rounded-lg bg-white/10 border border-white/15 text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
              <li><strong className="text-sky-300">Drag</strong> on the stage to move things and orbit the view.</li>
              <li><strong className="text-sky-300">Pinch</strong> with two fingers to zoom in the 3D view.</li>
              <li>Tap the simulation name (top left) for experiments and parameters.</li>
            </ul>
            <button type="button" onClick={dismissHint} className="mt-3 w-full rounded-xl bg-sky-500 px-4 py-3 text-sm font-bold text-white">Got it</button>
          </div>
        )}

        {/* BOTTOM PLAYBACK TOOLBAR */}
        <div className="glass absolute left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-2 sm:gap-4 px-3 sm:px-6 py-2.5 sm:py-3 rounded-2xl shadow-2xl max-w-[calc(100%-1rem)] overflow-x-auto" style={{ position: 'absolute', bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-3 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/30 hover:scale-105 active:scale-95 transition"
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>

          <button onClick={resetSimulation} className="pg-icon-btn px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition flex items-center gap-1.5" title="Reset Simulation">
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-bold">Reset</span>
          </button>

          <div className="h-6 w-px bg-slate-800" />

          {/* Speed Selector */}
          <div className="flex items-center gap-1 shrink-0">
            {[0.2, 0.5, 1.0, 2.0, 5.0].map((speed) => (
              <button
                key={speed}
                onClick={() => setSimSpeed(speed)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-semibold transition',
                  simSpeed === speed ? 'bg-sky-500/20 text-sky-400 border border-sky-500/40' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>

        {/* TELEMETRY PANEL DRAWER */}
        <AnimatePresence>
          {isTelemetryOpen && (
            <motion.div
              initial={{ y: 250, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 250, opacity: 0 }}
              className="glass absolute bottom-48 sm:bottom-24 left-3 right-3 sm:left-6 sm:right-6 z-30 rounded-2xl p-4 sm:p-5 flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-purple-400" />
                  <h3 className="font-bold text-sm text-slate-100">Live Telemetry & Governing Equations</h3>
                </div>
                <button onClick={() => setIsTelemetryOpen(false)} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
                <div className="p-3 rounded-xl glass">
                  <p className="font-medium" style={{ color: 'var(--ink-soft)' }}>{telemetry.custom1Name || 'Metric 1'}</p>
                  <p className="text-base font-bold text-sky-400 mt-1 tabular-nums">{telemetry.custom1Val || '---'}</p>
                </div>
                <div className="p-3 rounded-xl glass">
                  <p className="font-medium" style={{ color: 'var(--ink-soft)' }}>{telemetry.custom2Name || 'Metric 2'}</p>
                  <p className="text-base font-bold text-purple-400 mt-1 tabular-nums">{telemetry.custom2Val || '---'}</p>
                </div>
                <div className="p-3 rounded-xl glass">
                  <p className="font-medium" style={{ color: 'var(--ink-soft)' }}>{telemetry.custom3Name || 'Status'}</p>
                  <p className="text-base font-bold text-emerald-400 mt-1 tabular-nums">{telemetry.custom3Val || 'Active'}</p>
                </div>
                <div className="p-3 rounded-xl glass flex items-center justify-center">
                  <MathEq tex="\vec{F} = m\vec{a}" block />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Phone controls bottom sheet */}
        {isControlsOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end">
            <button aria-label="Close controls" onClick={() => setIsControlsOpen(false)} className="absolute inset-0 bg-slate-950/60" />
            <div className="relative glass rounded-t-2xl p-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">
                  {simulationsList.find((s) => s.id === activeMode)?.name} parameters
                </span>
                <button onClick={() => setIsControlsOpen(false)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <button onClick={() => { resetParams(activeMode); resetSimulation(); }} className="mb-3 w-full p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center gap-1 min-h-[40px] text-xs font-bold">
                <RotateCcw className="w-3.5 h-3.5" /> Reset to defaults
              </button>
              {renderControls()}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
