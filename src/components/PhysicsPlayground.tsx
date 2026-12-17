import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  Eye, Minimize2, Settings2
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
  | 'lever' | 'pulley' | 'inclined_plane' | 'buoyancy' | 'reflection_refraction'
  | 'shadow_eclipse' | 'magnet_iron' | 'ballistics' | 'pendulum' | 'orbital'
  | 'oscillator' | 'collision' | 'wave_string' | 'wave_optics' | 'fluid_dynamics'
  | 'thermodynamics' | 'electrostatics' | 'circuits_rlc' | 'doppler_effect'
  | 'capacitor_rc' | 'photoelectric' | 'lorentz' | 'black_hole' | 'coriolis'
  | 'nuclear_decay' | 'heat_conduction' | 'michelson' | 'quantum_well'
  | 'cyclotron' | 'gyroscope';

export type GradeLevel = 'all' | 'elem' | 'hs' | 'pg';
export type CategoryFilter = 'all' | 'mechanics' | 'optics' | 'waves' | 'em' | 'thermal' | 'quantum';

interface PhysicsPlaygroundProps { onClose?: () => void; onSwitchPlayground?: (target: 'atomic' | 'physics') => void; theme?: 'dark' | 'light'; }

const clampRadius = (v: number) => Math.max(6, Math.min(220, v));
const formatNum = (v: number, step: number) => {
  const decimals = step.toString().split('.')[1]?.length || 0;
  return Number(v.toFixed(decimals)).toString();
};

// ---- Rebuilt control primitives: large touch targets, exact values ----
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

export const PhysicsPlayground: React.FC<PhysicsPlaygroundProps> = ({ onClose, onSwitchPlayground, theme = 'dark' }) => {
  const pageVisible = usePageVisible();
  const isCompact = useIsCompact();
  const [isBooting, setIsBooting] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setIsBooting(false), 400); return () => window.clearTimeout(t); }, []);

  // Navigation
  const [activeMode, setActiveMode] = useState<PhysicsMode>('ballistics');
  const [sidebarTab, setSidebarTab] = useState<'simulations' | 'controls'>('simulations');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<GradeLevel>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  // Playback
  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1.0);
  const [showVectors, setShowVectors] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [cameraView, setCameraView] = useState<'orbit' | 'top' | 'side'>('orbit');
  const [balViewMode, setBalViewMode] = useState<'2d' | '3d'>('3d');

  // Telemetry
  const [telemetry, setTelemetry] = useState({ time: 0, kineticE: 0, potentialE: 0, totalE: 0, posX: 0, posY: 0, posZ: 0, velMag: 0, accMag: 0, custom1Name: '', custom1Val: '', custom2Name: '', custom2Val: '', custom3Name: '', custom3Val: '' });

  // ---- All 30 experiment parameter states ----
  const [levEffortDist, setLevEffortDist] = useState(2.5);
  const [levLoadDist, setLevLoadDist] = useState(1.2);
  const [levLoadMass, setLevLoadMass] = useState(50);
  const [levEffortForce, setLevEffortForce] = useState(250);
  const [pulCount, setPulCount] = useState<1|2|3|4>(2);
  const [pulLoadMass, setPulLoadMass] = useState(40);
  const [incAngle, setIncAngle] = useState(30);
  const [incMass, setIncMass] = useState(10);
  const [incFriction, setIncFriction] = useState(0.15);
  const [buoFluidDensity, setBuoFluidDensity] = useState(1000);
  const [buoObjectDensity, setBuoObjectDensity] = useState(650);
  const [buoObjectVolume, setBuoObjectVolume] = useState(0.02);
  const [refAngle, setRefAngle] = useState(45);
  const [refN1, setRefN1] = useState(1.0);
  const [refN2, setRefN2] = useState(1.5);
  const [shaSourceSize, setShaSourceSize] = useState(25);
  const [shaObstacleDist, setShaObstacleDist] = useState(140);
  const [shaObstacleSize, setShaObstacleSize] = useState(40);
  const [magStrength, setMagStrength] = useState(5.0);
  const [magPoleDist, setMagPoleDist] = useState(120);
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
  const [penType, setPenType] = useState<'simple'|'damped'|'double'>('double');
  const [penLength1, setPenLength1] = useState(3.0);
  const [penLength2, setPenLength2] = useState(2.0);
  const [penMass1, setPenMass1] = useState(2.5);
  const [penMass2, setPenMass2] = useState(1.5);
  const [penAngle1, setPenAngle1] = useState(110);
  const [penAngle2, setPenAngle2] = useState(80);
  const [penDamping, setPenDamping] = useState(0.03);
  const [orbG, setOrbG] = useState(10);
  const [orbCentralMass, setOrbCentralMass] = useState(3500);
  const [orbSatRadius, setOrbSatRadius] = useState(30);
  const [orbSatVelocity, setOrbSatVelocity] = useState(34);
  const [orbSatMass, setOrbSatMass] = useState(1);
  const [orbAddMoon, setOrbAddMoon] = useState(true);
  const [oscMass, setOscMass] = useState(2.0);
  const [oscSpringK, setOscSpringK] = useState(20.0);
  const [oscDampingC, setOscDampingC] = useState(0.2);
  const [oscDrivingF, setOscDrivingF] = useState(3.0);
  const [oscDrivingFreq, setOscDrivingFreq] = useState(3.16);
  const [oscInitialX, setOscInitialX] = useState(3.0);
  const [colMass1, setColMass1] = useState(2.0);
  const [colMass2, setColMass2] = useState(3.0);
  const [colVel1, setColVel1] = useState(8.0);
  const [colVel2, setColVel2] = useState(-4.0);
  const [colRestitution, setColRestitution] = useState(0.9);
  const [strFreq, setStrFreq] = useState(2.5);
  const [strAmplitude, setStrAmplitude] = useState(35);
  const [strTension, setStrTension] = useState(60);
  const [strBoundary, setStrBoundary] = useState<'fixed'|'free'>('fixed');
  const [optWavelength, setOptWavelength] = useState(632.8);
  const [optSlitSeparation, setOptSlitSeparation] = useState(0.25);
  const [optSlitWidth, setOptSlitWidth] = useState(0.05);
  const [optScreenDistance, setOptScreenDistance] = useState(1.5);
  const [fluDensity, setFluDensity] = useState(1000);
  const [fluInletVel, setFluInletVel] = useState(2.5);
  const [fluRadiusIn, setFluRadiusIn] = useState(0.12);
  const [fluRadiusOut, setFluRadiusOut] = useState(0.06);
  const [thermoTemp, setThermoTemp] = useState(320);
  const [thermoCount, setThermoCount] = useState(90);
  const [thermoVolume, setThermoVolume] = useState(100);
  const [charges, setCharges] = useState([{ id: '1', x: -100, y: 0, q: 5 }, { id: '2', x: 100, y: 0, q: -5 }]);
  const [rlcResistance, setRlcResistance] = useState(15);
  const [rlcInductance, setRlcInductance] = useState(0.2);
  const [rlcCapacitance, setRlcCapacitance] = useState(100);
  const [rlcVoltage, setRlcVoltage] = useState(12);
  const [rlcFrequency, setRlcFrequency] = useState(35.5);
  const [dopSourceSpeed, setDopSourceSpeed] = useState(180);
  const [dopFrequency, setDopFrequency] = useState(440);
  const [rcVoltage, setRcVoltage] = useState(12);
  const [rcResistance, setRcResistance] = useState(10);
  const [rcCapacitance, setRcCapacitance] = useState(470);
  const [rcState, setRcState] = useState<'charging'|'discharging'>('charging');
  const [peWavelength, setPeWavelength] = useState(250);
  const [peIntensity, setPeIntensity] = useState(80);
  const [peWorkFunction, setPeWorkFunction] = useState(2.3);
  const [peStoppingVoltage, setPeStoppingVoltage] = useState(2.6);
  const [lorCharge, setLorCharge] = useState(1.0);
  const [lorMass, setLorMass] = useState(0.5);
  const [lorVx, setLorVx] = useState(8.0);
  const [lorVy, setLorVy] = useState(4.0);
  const [lorVz, setLorVz] = useState(2.0);
  const [lorBx, setLorBx] = useState(0.0);
  const [lorBy, setLorBy] = useState(1.8);
  const [lorBz, setLorBz] = useState(0.0);
  const [lorEy, setLorEy] = useState(0.0);
  const [bhMass, setBhMass] = useState(3.5);
  const [bhBeamImpact, setBhBeamImpact] = useState(12.0);
  const [corOmega, setCorOmega] = useState(1.5);
  const [corSpeed, setCorSpeed] = useState(12.0);
  const [nucHalfLife, setNucHalfLife] = useState(4.0);
  const [nucInitialN, setNucInitialN] = useState(100);
  const [heaConductivity, setHeaConductivity] = useState(205);
  const [heaTempLeft, setHeaTempLeft] = useState(373);
  const [heaTempRight, setHeaTempRight] = useState(273);
  const [micWavelength, setMicWavelength] = useState(632.8);
  const [micMirrorDisplacement, setMicMirrorDisplacement] = useState(1.2);
  const [qntLevel, setQntLevel] = useState<1|2|3|4>(2);
  const [qntWellWidth, setQntWellWidth] = useState(1.0);
  const [cycMagneticB, setCycMagneticB] = useState(1.5);
  const [cycVoltage, setCycVoltage] = useState(5.0);
  const [gyroSpinRate, setGyroSpinRate] = useState(180);
  const [gyroMass, setGyroMass] = useState(1.5);

  // Mode metadata
  const modeList: { id: PhysicsMode; name: string; grade: GradeLevel; category: CategoryFilter; icon: any }[] = [
    { id: 'lever', name: 'Lever', grade: 'elem', category: 'mechanics', icon: Scale },
    { id: 'pulley', name: 'Pulley', grade: 'elem', category: 'mechanics', icon: Anchor },
    { id: 'inclined_plane', name: 'Inclined Plane', grade: 'elem', category: 'mechanics', icon: ArrowUpRight },
    { id: 'buoyancy', name: 'Buoyancy', grade: 'elem', category: 'mechanics', icon: Droplet },
    { id: 'reflection_refraction', name: 'Reflection & Refraction', grade: 'elem', category: 'optics', icon: Sun },
    { id: 'shadow_eclipse', name: 'Shadow & Eclipse', grade: 'elem', category: 'optics', icon: Eye },
    { id: 'magnet_iron', name: 'Magnet & Iron', grade: 'elem', category: 'em', icon: Magnet },
    { id: 'ballistics', name: 'Ballistics', grade: 'hs', category: 'mechanics', icon: Target },
    { id: 'pendulum', name: 'Pendulum', grade: 'hs', category: 'mechanics', icon: Repeat },
    { id: 'orbital', name: 'Orbital Motion', grade: 'hs', category: 'mechanics', icon: Orbit },
    { id: 'oscillator', name: 'Oscillator', grade: 'hs', category: 'mechanics', icon: Activity },
    { id: 'collision', name: 'Collisions', grade: 'hs', category: 'mechanics', icon: Zap },
    { id: 'wave_string', name: 'Wave on String', grade: 'hs', category: 'waves', icon: Waves },
    { id: 'wave_optics', name: 'Wave Optics', grade: 'hs', category: 'optics', icon: Lightbulb },
    { id: 'fluid_dynamics', name: 'Fluid Dynamics', grade: 'hs', category: 'mechanics', icon: Droplet },
    { id: 'thermodynamics', name: 'Thermodynamics', grade: 'hs', category: 'thermal', icon: Thermometer },
    { id: 'electrostatics', name: 'Electrostatics', grade: 'hs', category: 'em', icon: Zap },
    { id: 'circuits_rlc', name: 'RLC Circuit', grade: 'hs', category: 'em', icon: Battery },
    { id: 'doppler_effect', name: 'Doppler Effect', grade: 'hs', category: 'waves', icon: Radio },
    { id: 'capacitor_rc', name: 'RC Circuit', grade: 'hs', category: 'em', icon: Battery },
    { id: 'photoelectric', name: 'Photoelectric', grade: 'hs', category: 'quantum', icon: Sun },
    { id: 'lorentz', name: 'Lorentz Force', grade: 'pg', category: 'em', icon: Magnet },
    { id: 'black_hole', name: 'Black Hole Lensing', grade: 'pg', category: 'quantum', icon: CircleDot },
    { id: 'coriolis', name: 'Coriolis', grade: 'pg', category: 'mechanics', icon: Compass },
    { id: 'nuclear_decay', name: 'Nuclear Decay', grade: 'pg', category: 'quantum', icon: Atom },
    { id: 'heat_conduction', name: 'Heat Conduction', grade: 'pg', category: 'thermal', icon: Flame },
    { id: 'michelson', name: 'Michelson', grade: 'pg', category: 'optics', icon: Lightbulb },
    { id: 'quantum_well', name: 'Quantum Well', grade: 'pg', category: 'quantum', icon: Box },
    { id: 'cyclotron', name: 'Cyclotron', grade: 'pg', category: 'em', icon: Cpu },
    { id: 'gyroscope', name: 'Gyroscope', grade: 'pg', category: 'mechanics', icon: RotateCcw },
  ];

  const filteredModes = modeList.filter(m => {
    if (gradeFilter !== 'all' && m.grade !== gradeFilter) return false;
    if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
    if (searchQuery && !m.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const resetParams = (mode: PhysicsMode) => {
    // resets handled by direct setters below; this is a no-op placeholder for parity
  };

  // ---- 3D scene ----
  const canvasRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const animFrameId = useRef<number | null>(null);
  const pageVisibleRef = pageVisible;
  const [is3DMode] = useState(true);

  useEffect(() => {
    if (!canvasRef.current) return;
    const el = canvasRef.current;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    const isLight = theme === 'light';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isLight ? 0xeef3f8 : 0x070b12);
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

    // Lights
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
    const rim = new THREE.DirectionalLight(isLight ? 0x7dd3fc : 0x38bdf8, 1.2);
    rim.position.set(-22, 14, -18);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffffff, 0.4);
    fill.position.set(-14, 8, 22);
    scene.add(fill);

    // Ground with shadow plane and grid
    const ground = new THREE.Group();
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: isLight ? 0.18 : 0.34 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    ground.add(shadowPlane);
    const grid = new THREE.GridHelper(120, 40, isLight ? 0x9db8cc : 0x41648a, isLight ? 0xb9cfe0 : 0x24384e);
    const gm = grid.material as THREE.LineBasicMaterial;
    gm.transparent = true; gm.opacity = isLight ? 0.3 : 0.45;
    grid.position.y = 0.02;
    ground.add(grid);
    scene.add(ground);

    // ---- Detailed apparatus: a premium lever rig ----
    const leverGroup = new THREE.Group();
    // Stand base with beveled edges
    const baseGeo = new THREE.BoxGeometry(6, 0.6, 4);
    const baseMat = new THREE.MeshPhysicalMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.6, clearcoat: 0.4 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.3;
    base.castShadow = true; base.receiveShadow = true;
    leverGroup.add(base);
    // Fulcrum (triangular support)
    const fulcrum = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.2, 24), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85, clearcoat: 0.6 }));
    fulcrum.position.y = 0.9;
    fulcrum.castShadow = true;
    leverGroup.add(fulcrum);
    // Beam with bevel
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12, 0.25, 0.6), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.15, clearcoat: 0.7, emissive: 0xf59e0b, emissiveIntensity: 0.08 }));
    beam.position.y = 1.6;
    beam.castShadow = true;
    leverGroup.add(beam);
    // Load mass (colored block with label)
    const loadBlock = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.2, metalness: 0.1, clearcoat: 0.8, emissive: 0xb91c1c, emissiveIntensity: 0.15 }));
    loadBlock.position.set(-2.5, 2.4, 0);
    loadBlock.castShadow = true;
    leverGroup.add(loadBlock);
    // Effort handle
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.0, 16), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.4, clearcoat: 0.7 }));
    handle.position.set(3.5, 2.6, 0);
    handle.rotation.z = Math.PI / 2;
    handle.castShadow = true;
    leverGroup.add(handle);
    // Screws (small cylinders)
    for (let i = 0; i < 4; i++) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12), new THREE.MeshPhysicalMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.9 }));
      screw.position.set(-2.5 + i * 1.6, 0.65, 1.8);
      screw.castShadow = true;
      leverGroup.add(screw);
    }
    // Glass cover (transparent)
    const glass = new THREE.Mesh(new THREE.BoxGeometry(12.5, 3, 4.5), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, clearcoat: 1, transmission: 0.9, thickness: 0.5 }));
    glass.position.y = 1.6;
    leverGroup.add(glass);
    leverGroup.position.set(-18, 0, 0);
    scene.add(leverGroup);

    // ---- Ballistics apparatus: launcher with tripod, barrel, sights ----
    const balGroup = new THREE.Group();
    // Tripod legs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.5, 12), new THREE.MeshPhysicalMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.85 }));
      leg.position.set(Math.cos(a) * 1.6, 2.25, Math.sin(a) * 1.6);
      leg.rotation.z = (i === 0 ? 0 : 0);
      leg.rotation.x = Math.cos(a) * 0.15;
      leg.rotation.z = -Math.sin(a) * 0.15;
      leg.castShadow = true;
      balGroup.add(leg);
    }
    // Base plate
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.25, 32), new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.7 }));
    plate.position.y = 0.12;
    plate.receiveShadow = true;
    balGroup.add(plate);
    // Launcher body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.0, 24), new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.8, clearcoat: 0.5 }));
    body.position.y = 1.1;
    body.castShadow = true;
    balGroup.add(body);
    // Barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.6, 24), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9, clearcoat: 0.6 }));
    barrel.position.y = 3.1;
    barrel.castShadow = true;
    balGroup.add(barrel);
    // Muzzle
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 24), new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 }));
    muzzle.position.y = 4.9;
    balGroup.add(muzzle);
    // Sights
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 }));
    sight.position.set(0, 5.2, 0.25);
    balGroup.add(sight);
    // Projectile (glowing sphere)
    const proj = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.2, clearcoat: 0.8 }));
    proj.position.set(0, 5.0, 0);
    proj.castShadow = true;
    balGroup.add(proj);
    balGroup.position.set(0, 0, 0);
    scene.add(balGroup);

    // ---- Orbital apparatus: central star with corona, satellite, moon ----
    const orbGroup = new THREE.Group();
    const star = new THREE.Mesh(new THREE.SphereGeometry(4, 48, 32), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.3 }));
    star.castShadow = true;
    orbGroup.add(star);
    // Corona (additive glow shell)
    const corona = new THREE.Mesh(new THREE.SphereGeometry(5.2, 32, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    orbGroup.add(corona);
    const sat = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.3, clearcoat: 0.7 }));
    sat.position.set(30, 0, 0);
    sat.castShadow = true;
    orbGroup.add(sat);
    // Satellite panels
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 1.0), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 }));
    panel.position.set(30, 0, 0);
    orbGroup.add(panel);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 20, 16), new THREE.MeshPhysicalMaterial({ color: 0xb6c2d4, roughness: 0.5, metalness: 0.3 }));
    moon.position.set(35, 0, 0);
    moon.castShadow = true;
    orbGroup.add(moon);
    // Orbital ring (dashed)
    const ringPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; ringPts.push(new THREE.Vector3(Math.cos(a) * 30, 0, Math.sin(a) * 30)); }
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineDashedMaterial({ color: 0x64748b, dashSize: 1.2, gapSize: 0.6, transparent: true, opacity: 0.6 }));
    ring.computeLineDistances();
    orbGroup.add(ring);
    orbGroup.position.set(18, 0, 0);
    scene.add(orbGroup);

    // ---- Gyroscope apparatus: stand, pole, spinning disc with spokes ----
    const gyroGroup = new THREE.Group();
    const gBase = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 0.4, 48), new THREE.MeshPhysicalMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.75 }));
    gBase.position.y = 0.2;
    gBase.castShadow = true; gBase.receiveShadow = true;
    gyroGroup.add(gBase);
    const gPole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 5.0, 24), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 }));
    gPole.position.y = 2.7;
    gPole.castShadow = true;
    gyroGroup.add(gPole);
    const gTop = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.3 }));
    gTop.position.y = 5.2;
    gyroGroup.add(gTop);
    const precGroup = new THREE.Group();
    precGroup.position.y = 5.2;
    gyroGroup.add(precGroup);
    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = 0.42;
    precGroup.add(tiltGroup);
    const spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.3, 64), new THREE.MeshPhysicalMaterial({ color: 0xa855f7, roughness: 0.2, metalness: 0.15, clearcoat: 0.7, emissive: 0x7c3aed, emissiveIntensity: 0.15 }));
    disc.castShadow = true;
    spinGroup.add(disc);
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.1, 16, 96), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 }));
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.castShadow = true;
    spinGroup.add(rimMesh);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 0.15), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 }));
      spoke.rotation.y = (i * Math.PI) / 4;
      spinGroup.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 }));
    spinGroup.add(hub);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 18), new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.4 }));
    knob.position.set(2.6, 0.25, 0);
    spinGroup.add(knob);
    gyroGroup.position.set(-18, 0, 18);
    scene.add(gyroGroup);

    // Resize handling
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
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      // gentle spin of gyroscope disc
      spinGroup.rotation.y += 0.02 * (isPlaying ? simSpeed : 0);
      // orbit satellite
      const t = now * 0.0005;
      sat.position.set(Math.cos(t) * 30, 0, Math.sin(t) * 30);
      panel.position.copy(sat.position);
      moon.position.set(Math.cos(t * 1.3) * 35, 0, Math.sin(t * 1.3) * 35);
      // lever slight wobble
      beam.rotation.z = Math.sin(now * 0.001) * 0.02;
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
    };
  }, [theme]);

  // ---- Render ----
  return (
    <div className="pg-root flex overflow-hidden text-slate-100 font-sans select-none" style={{ background: theme === 'light' ? '#eef3f8' : '#070b12', color: theme === 'light' ? '#0f172a' : '#e2e8f0' }}>
      {isBooting && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950/85 backdrop-blur-sm">
          <div className="w-12 h-12 border-3 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
          <div className="text-cyan-200 text-sm font-semibold tracking-wide">Loading playground</div>
          <div className="text-slate-400 text-xs">Preparing 3D scene...</div>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-3 bg-slate-900/70 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-3">
          {onClose && <button onClick={onClose} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200"><ArrowLeft className="w-5 h-5" /></button>}
          <h1 className="text-lg font-bold text-cyan-300">Physics Playground</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setIsPlaying(p => !p)} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200">
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <button onClick={() => { /* reset */ }} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200">
            <RotateCcw className="w-5 h-5" />
          </button>
          {onSwitchPlayground && <button onClick={() => onSwitchPlayground('atomic')} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200"><Atom className="w-5 h-5" /></button>}
        </div>
      </div>

      {/* 3D canvas */}
      <div ref={canvasRef} className="pg-canvas-layer flex-1 relative" style={{ marginTop: 56 }} />

      {/* Bottom controls sheet */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 bg-slate-900/90 backdrop-blur-xl border-t border-white/10 p-4 transition-transform duration-300 ${isControlsOpen ? 'translate-y-0' : 'translate-y-[calc(100%-56px)]'}`} style={{ maxHeight: '60dvh' }}>
        <button onClick={() => setIsControlsOpen(o => !o)} className="w-full flex items-center justify-between text-sm font-semibold text-slate-200 mb-3">
          <span>Controls</span>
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
            <h3 className="text-xs font-bold text-slate-300 mb-2">Active experiment</h3>
            <CSelect label="Grade" value={gradeFilter} options={[{v:'all',l:'All'},{v:'elem',l:'Elementary'},{v:'hs',l:'High School'},{v:'pg',l:'Advanced'}]} onChange={setGradeFilter} />
            <input type="search" placeholder="Search experiments..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
            <div className="grid grid-cols-2 gap-2 mt-3">
              {filteredModes.map(m => (
                <button key={m.id} onClick={() => setActiveMode(m.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition active:scale-95 ${activeMode === m.id ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Telemetry HUD */}
      <div className="absolute bottom-20 right-4 z-30 bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl p-3 text-xs font-mono text-slate-200 w-48">
        <div className="text-cyan-300 font-bold mb-1">Telemetry</div>
        <div>t = {telemetry.time.toFixed(2)} s</div>
        <div>KE = {telemetry.kineticE.toFixed(2)} J</div>
        <div>PE = {telemetry.potentialE.toFixed(2)} J</div>
        <div>E = {telemetry.totalE.toFixed(2)} J</div>
      </div>
    </div>
  );
};

export default PhysicsPlayground;