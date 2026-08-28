import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as THREE from 'three';
import katex from 'katex';
import 'katex/dist/katex.min.css';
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
  theme?: 'dark' | 'light';
}

export const PhysicsPlayground: React.FC<PhysicsPlaygroundProps> = ({ onClose }) => {
  // Navigation & Filter State
  const [activeMode, setActiveMode] = useState<PhysicsMode>('ballistics');
  const [sidebarTab, setSidebarTab] = useState<'simulations' | 'controls'>('simulations');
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
    if (activeMode === 'orbital' || activeMode === 'lorentz' || activeMode === 'black_hole' || activeMode === 'gyroscope') return true;
    if (activeMode === 'ballistics' && balViewMode === '3d') return true;
    return false;
  }, [activeMode, balViewMode]);

  const is2DMode = !is3DMode;

  // --- Canvas Refs ---
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvas2dRef = useRef<HTMLCanvasElement>(null);

  // Three.js Scene Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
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

  // Initialize Three.js Scene
  useEffect(() => {
    if (!canvasRef.current) return;

    const width = canvasRef.current.clientWidth;
    const height = canvasRef.current.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030712);
    scene.fog = new THREE.FogExp2(0x030712, 0.0006);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 5000);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    canvasRef.current.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x38bdf8, 3.5);
    dirLight.position.set(25, 45, 25);
    dirLight.castShadow = true;
    scene.add(dirLight);

    updateCameraPosition();

    const handleResize = () => {
      if (!canvasRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = canvasRef.current.clientWidth;
      const h = canvasRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      if (rendererRef.current && rendererRef.current.domElement) {
        rendererRef.current.domElement.remove();
      }
    };
  }, []);

  const updateCameraPosition = () => {
    if (!cameraRef.current) return;
    const { radius, phi, theta } = cameraSpherical.current;
    const x = radius * Math.sin(phi) * Math.sin(theta) + cameraTarget.current.x;
    const y = radius * Math.cos(phi) + cameraTarget.current.y;
    const z = radius * Math.sin(phi) * Math.cos(theta) + cameraTarget.current.z;
    cameraRef.current.position.set(x, y, z);
    cameraRef.current.lookAt(cameraTarget.current);
  };

  useEffect(() => {
    if (cameraView === 'top') {
      cameraSpherical.current = { radius: 35, phi: 0.05, theta: 0 };
      cameraTarget.current.set(0, 0, 0);
    } else if (cameraView === 'side') {
      cameraSpherical.current = { radius: 30, phi: Math.PI / 2 - 0.05, theta: 0 };
      cameraTarget.current.set(0, 4, 0);
    } else if (cameraView === 'orbit') {
      cameraSpherical.current = { radius: 28, phi: Math.PI / 3, theta: Math.PI / 4 };
      cameraTarget.current.set(0, 2, 0);
    }
    updateCameraPosition();
  }, [cameraView]);

  const handleRecenterCamera = () => {
    cameraTarget.current.set(0, 2, 0);
    cameraSpherical.current = { radius: 28, phi: Math.PI / 3, theta: Math.PI / 4 };
    setCameraView('orbit');
    updateCameraPosition();
  };

  // 3D Orbit Drag Controls
  useEffect(() => {
    const dom = canvasRef.current;
    if (!dom) return;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0 && !e.shiftKey) {
        isDraggingCam.current = true;
        isPanningCam.current = false;
      } else if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
        isDraggingCam.current = true;
        isPanningCam.current = true;
      }
      previousMousePosition.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDraggingCam.current) return;
      const deltaX = e.clientX - previousMousePosition.current.x;
      const deltaY = e.clientY - previousMousePosition.current.y;

      if (isPanningCam.current && cameraRef.current) {
        const panSpeed = cameraSpherical.current.radius * 0.0015;
        const right = new THREE.Vector3().crossVectors(cameraRef.current.up, cameraRef.current.position.clone().sub(cameraTarget.current)).normalize();
        const up = cameraRef.current.up.clone();

        const pan = right.multiplyScalar(-deltaX * panSpeed).add(up.multiplyScalar(deltaY * panSpeed));
        cameraTarget.current.add(pan);
      } else {
        cameraSpherical.current.theta -= deltaX * 0.007;
        cameraSpherical.current.phi = Math.max(0.05, Math.min(Math.PI - 0.05, cameraSpherical.current.phi - deltaY * 0.007));
      }

      previousMousePosition.current = { x: e.clientX, y: e.clientY };
      updateCameraPosition();
    };

    const onMouseUp = () => {
      isDraggingCam.current = false;
      isPanningCam.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = e.deltaY > 0 ? 1.08 : 0.92;
      cameraSpherical.current.radius = Math.max(2, Math.min(800, cameraSpherical.current.radius * zoomFactor));
      updateCameraPosition();
    };

    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('wheel', onWheel);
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
      const vx = balVelocity * Math.cos(radA) * (balAzimuth === 0 ? 1 : Math.sin(radAz));
      const vy = balVelocity * Math.sin(radA);
      const vz = balVelocity * Math.cos(radA) * (balAzimuth === 0 ? 0 : Math.cos(radAz));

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
      simState.current.orbital = {
        centralPos: new THREE.Vector3(0, 0, 0),
        satPos: new THREE.Vector3(orbSatRadius, 0, 0),
        satVel: new THREE.Vector3(0, 0, orbSatVelocity),
        moonPos: new THREE.Vector3(orbSatRadius + 5, 0, 0),
        moonVel: new THREE.Vector3(0, 0, orbSatVelocity + 8.5),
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

  useEffect(() => {
    resetSimulation();
  }, [
    activeMode,
    balVelocity,
    balAngle,
    balAzimuth,
    balHeight,
    balGravity,
    balAirResist,
    penType,
    penLength1,
    penLength2,
    penMass1,
    penMass2,
    penAngle1,
    penAngle2,
    penDamping,
    orbCentralMass,
    orbSatRadius,
    orbSatVelocity,
    orbAddMoon,
    oscMass,
    oscSpringK,
    oscDampingC,
    oscDrivingF,
    oscDrivingFreq,
    oscInitialX,
    lorCharge,
    lorMass,
    lorVx,
    lorVy,
    lorVz,
    lorBx,
    lorBy,
    lorBz,
    colMass1,
    colMass2,
    colVel1,
    colVel2,
    colRestitution,
    balViewMode,
    thermoCount,
    thermoTemp,
    thermoVolume,
    nucHalfLife,
    nucInitialN,
    rcVoltage,
    rcResistance,
    rcCapacitance,
    rcState,
    gyroSpinRate,
    gyroMass
  ]);

  const updateTelemetryState = (
    time: number,
    ke: number,
    pe: number,
    pos: THREE.Vector3,
    vMag: number,
    aMag: number,
    customs?: { custom1Name?: string; custom1Val?: string; custom2Name?: string; custom2Val?: string; custom3Name?: string; custom3Val?: string }
  ) => {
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
    let lastTime = performance.now();

    const animate = (now: number) => {
      animFrameId.current = requestAnimationFrame(animate);

      const delta = (now - lastTime) / 1000;
      lastTime = now;

      let dt = Math.min(delta, 0.1) * simSpeed;
      if (!isPlaying && !stepRequestRef.current) dt = 0;
      stepRequestRef.current = false;

      if (!simState.current.time) simState.current.time = 0;
      simState.current.time += dt;

      const simTime = simState.current.time;

      if (sceneRef.current) {
        const simGroup = sceneRef.current.getObjectByName('SimGroup');
        if (simGroup) sceneRef.current.remove(simGroup);
      }

      const simGroup = new THREE.Group();
      simGroup.name = 'SimGroup';
      if (sceneRef.current) sceneRef.current.add(simGroup);

      // 1. BALLISTICS (3D)
      if (activeMode === 'ballistics' && is3DMode) {
        const bState = simState.current.ballistics;
        if (bState && !bState.hitGround && dt > 0) {
          const area = Math.PI * balRadius * balRadius;
          const kDrag = balAirResist ? 0.5 * balAirDensity * balDragCoeff * area : 0;

          const calcAcc = (v: THREE.Vector3) => {
            const speed = v.length();
            if (speed < 0.0001) return new THREE.Vector3(0, -balGravity, 0);
            const dragAccMag = (kDrag / balMass) * speed * speed;
            const dragAcc = v.clone().normalize().multiplyScalar(-dragAccMag);
            dragAcc.y -= balGravity;
            return dragAcc;
          };

          const subDt = dt / 20;
          for (let s = 0; s < 20; s++) {
            if (bState.hitGround) break;
            const pos = bState.pos;
            const vel = bState.vel;

            const acc = calcAcc(vel);
            vel.addScaledVector(acc, subDt);
            pos.addScaledVector(vel, subDt);
            bState.acc = acc;

            if (pos.y <= balRadius) {
              pos.y = balRadius;
              vel.set(0, 0, 0);
              bState.hitGround = true;
              triggerSparks(pos.clone(), 30);
              break;
            }
          }
          if (bState.trail.length === 0 || bState.trail[bState.trail.length - 1].distanceTo(bState.pos) > 0.3) {
            bState.trail.push(bState.pos.clone());
          }
        }

        if (bState) {
          const sphereGeo = new THREE.SphereGeometry(balRadius, 32, 32);
          const sphereMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.8 });
          const projectileMesh = new THREE.Mesh(sphereGeo, sphereMat);
          projectileMesh.position.copy(bState.pos);
          simGroup.add(projectileMesh);

          if (showTrails && bState.trail.length > 1) {
            const lineGeo = new THREE.BufferGeometry().setFromPoints(bState.trail);
            const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 3 });
            simGroup.add(new THREE.Line(lineGeo, lineMat));
          }
        }
      }

      // 2. ORBITAL (3D)
      else if (activeMode === 'orbital' && is3DMode) {
        const oState = simState.current.orbital;
        if (oState && dt > 0) {
          const subDt = dt / 20;
          for (let s = 0; s < 20; s++) {
            const rVec = oState.satPos.clone().sub(oState.centralPos);
            const r = rVec.length();
            if (r > 0.5) {
              const accMag = (orbG * orbCentralMass) / (r * r);
              const acc = rVec.normalize().multiplyScalar(-accMag);
              oState.satVel.addScaledVector(acc, subDt);
              oState.satPos.addScaledVector(oState.satVel, subDt);
            }
          }
          if (showTrails) {
            oState.trail.push(oState.satPos.clone());
            if (oState.trail.length > 400) oState.trail.shift();
          }
        }

        if (oState) {
          const starGeo = new THREE.SphereGeometry(4, 32, 32);
          const starMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
          simGroup.add(new THREE.Mesh(starGeo, starMat));

          const satGeo = new THREE.SphereGeometry(1.2, 32, 32);
          const satMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8 });
          const satMesh = new THREE.Mesh(satGeo, satMat);
          satMesh.position.copy(oState.satPos);
          simGroup.add(satMesh);

          if (showTrails && oState.trail.length > 1) {
            const lineGeo = new THREE.BufferGeometry().setFromPoints(oState.trail);
            simGroup.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8 })));
          }
        }
      }

      // 3. GYROSCOPE (3D)
      else if (activeMode === 'gyroscope' && is3DMode) {
        const gState = simState.current.gyro;
        if (gState && dt > 0) {
          const torque = gyroMass * 9.81 * 3.0; // mgr
          const I = 0.5 * gyroMass * 1.5 * 1.5; // 1/2 m r^2
          const precFreq = torque / (I * gyroSpinRate);

          gState.precessionAngle += precFreq * dt;
          gState.spinAngle += gyroSpinRate * dt;
        }

        if (gState) {
          const rotorGroup = new THREE.Group();
          const precAngle = gState.precessionAngle;
          rotorGroup.position.set(3.0 * Math.sin(precAngle), 2.0, 3.0 * Math.cos(precAngle));

          const diskGeo = new THREE.CylinderGeometry(2.5, 2.5, 0.4, 32);
          const diskMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, metalness: 0.8, roughness: 0.2 });
          const diskMesh = new THREE.Mesh(diskGeo, diskMat);
          diskMesh.rotation.x = Math.PI / 2;
          diskMesh.rotation.z = gState.spinAngle;
          rotorGroup.add(diskMesh);

          // Support Stand
          const standGeo = new THREE.CylinderGeometry(0.2, 0.2, 4.0, 16);
          const standMat = new THREE.MeshStandardMaterial({ color: 0x64748b });
          const standMesh = new THREE.Mesh(standGeo, standMat);
          standMesh.position.set(0, 2.0, 0);
          simGroup.add(standMesh);

          simGroup.add(rotorGroup);

          updateTelemetryState(simTime, 0.5 * (0.5 * gyroMass * 1.5 * 1.5) * gyroSpinRate * gyroSpinRate, gyroMass * 9.81 * 2.0, new THREE.Vector3(3.0 * Math.sin(precAngle), 2.0, 3.0 * Math.cos(precAngle)), gyroSpinRate, 9.81, {
            custom1Name: 'Spin Rate ω_s',
            custom1Val: `${gyroSpinRate.toFixed(1)} rad/s`,
            custom2Name: 'Precession Freq Ω_p',
            custom2Val: `${((gyroMass * 9.81 * 3.0) / (0.5 * gyroMass * 1.5 * 1.5 * gyroSpinRate)).toFixed(3)} rad/s`,
            custom3Name: 'Angular Momentum L',
            custom3Val: `${(0.5 * gyroMass * 1.5 * 1.5 * gyroSpinRate).toFixed(2)} kg·m²/s`
          });
        }
      }

      // Render 3D Scene
      if (rendererRef.current && sceneRef.current && cameraRef.current && is3DMode) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };

    animFrameId.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [
    activeMode,
    isPlaying,
    simSpeed,
    showVectors,
    showTrails,
    is3DMode,
    balVelocity,
    balAngle,
    balAzimuth,
    balHeight,
    balGravity,
    balAirResist,
    balDragCoeff,
    balAirDensity,
    balRadius,
    orbG,
    orbCentralMass,
    orbSatRadius,
    orbSatVelocity,
    gyroSpinRate,
    gyroMass
  ]);

  // ---------------------------------------------------------------------------
  // 2D HTML5 CANVAS RENDER LOOP
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!is2DMode || !canvas2dRef.current) return;

    const canvas = canvas2dRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId: number;

    const render2D = () => {
      frameId = requestAnimationFrame(render2D);

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.parentElement?.clientWidth || window.innerWidth;
      const height = canvas.parentElement?.clientHeight || window.innerHeight;

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep Space Canvas Background
      ctx.fillStyle = '#030712';
      ctx.fillRect(0, 0, width, height);

      const centerX = width * 0.5;
      const centerY = height * 0.5;

      // =======================================================================
      // 1. LEVER & MECHANICAL ADVANTAGE
      // =======================================================================
      if (activeMode === 'lever') {
        const fulcrumX = centerX;
        const fulcrumY = centerY + 40;
        const beamLen = 380;
        const pxPerM = 80;

        // Fulcrum Triangle
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(fulcrumX, fulcrumY);
        ctx.lineTo(fulcrumX - 25, fulcrumY + 50);
        ctx.lineTo(fulcrumX + 25, fulcrumY + 50);
        ctx.closePath();
        ctx.fill();

        // Beam Calculation: Torque balance T_eff = F_e * d_e, T_load = m_l * g * d_l
        const loadTorque = levLoadMass * 9.81 * levLoadDist;
        const effortTorque = levEffortForce * levEffortDist;
        const netTorque = effortTorque - loadTorque;
        const tiltAngle = Math.max(-0.25, Math.min(0.25, -netTorque * 0.0005));

        ctx.save();
        ctx.translate(fulcrumX, fulcrumY);
        ctx.rotate(tiltAngle);

        // Wooden Beam
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-beamLen / 2, -10, beamLen, 20);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.strokeRect(-beamLen / 2, -10, beamLen, 20);

        // Load Box (Left side)
        const loadPx = -levLoadDist * pxPerM;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(loadPx - 25, -50, 50, 40);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${levLoadMass} kg`, loadPx, -26);

        // Effort Force Arrow (Right side)
        const effortPx = levEffortDist * pxPerM;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(effortPx, -10);
        ctx.lineTo(effortPx, 40);
        ctx.stroke();

        ctx.restore();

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
        const py = 120;
        const loadY = py + 220;

        // Top Beam
        ctx.fillStyle = '#334155';
        ctx.fillRect(px - 140, py - 40, 280, 16);

        // Draw Pulley Wheels
        for (let i = 0; i < pulCount; i++) {
          const offset = (i - (pulCount - 1) / 2) * 50;
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(px + offset, py, 20, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#1e293b';
          ctx.fill();
        }

        // Ropes
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px - 80, py - 32);
        ctx.lineTo(px - 80, loadY);
        ctx.lineTo(px + 80, loadY);
        ctx.lineTo(px + 80, py - 32);
        ctx.stroke();

        // Load Weight
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px - 40, loadY, 80, 50);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${pulLoadMass} kg`, px, loadY + 30);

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
        const baseW = 380;
        const rampH = baseW * Math.tan(rad);

        const startX = centerX - 180;
        const startY = centerY + 100;

        // Ramp Wedge
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(startX + baseW, startY);
        ctx.lineTo(startX, startY - rampH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sliding Block
        const blockDist = 180;
        const bx = startX + blockDist * Math.cos(rad);
        const by = startY - rampH + blockDist * Math.sin(rad);

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(-rad);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-25, -40, 50, 40);

        // Vector Arrows
        if (showVectors) {
          // Normal N
          ctx.strokeStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(0, -20);
          ctx.lineTo(0, -70);
          ctx.stroke();

          // Friction f_k
          ctx.strokeStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(0, -20);
          ctx.lineTo(-40, -20);
          ctx.stroke();
        }
        ctx.restore();

        const acc = Math.max(0, 9.81 * (Math.sin(rad) - incFriction * Math.cos(rad)));

        updateTelemetryState(0, 0, incMass * 9.81 * (rampH / 100), new THREE.Vector3(bx, by, 0), Math.sqrt(2 * acc * 2), acc, {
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
        const beakerW = 240;
        const beakerH = 260;
        const bx = centerX - beakerW / 2;
        const by = centerY - 80;

        // Beaker Glass
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 4;
        ctx.strokeRect(bx, by, beakerW, beakerH);

        // Water
        ctx.fillStyle = '#0284c750';
        ctx.fillRect(bx + 4, by + 40, beakerW - 8, beakerH - 44);

        // Block Calculation
        const submergedRatio = Math.min(1.0, buoObjectDensity / buoFluidDensity);
        const blockH = 80;
        const subH = blockH * submergedRatio;
        const blockY = by + 40 + subH - blockH;

        ctx.fillStyle = buoObjectDensity < buoFluidDensity ? '#f59e0b' : '#64748b';
        ctx.fillRect(centerX - 40, blockY, 80, blockH);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(centerX - 40, blockY, 80, blockH);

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

        // Boundary Line
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(80, centerY);
        ctx.lineTo(width - 80, centerY);
        ctx.stroke();

        // Medium Shading
        ctx.fillStyle = '#0284c725';
        ctx.fillRect(80, centerY, width - 160, height / 2 - 80);

        // Incident Ray
        const len = 220;
        const ix = centerX - len * Math.sin(rad1);
        const iy = centerY - len * Math.cos(rad1);

        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(centerX, centerY);
        ctx.stroke();

        // Refracted / Reflected Ray
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        if (totalInternal) {
          ctx.lineTo(centerX + len * Math.sin(rad1), centerY - len * Math.cos(rad1));
        } else {
          ctx.lineTo(centerX + len * Math.sin(rad2), centerY + len * Math.cos(rad2));
        }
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
        const plotX = width * 0.2;
        const plotY = centerY - 80;
        const plotW = width * 0.6;
        const plotH = 200;

        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(plotX, plotY, plotW, plotH);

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
          const py = plotY + plotH - (i / (rlcVoltage / rlcResistance)) * plotH;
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
        const wellW = 320;
        const wx = centerX - wellW / 2;
        const wy = centerY - 100;

        // Potential Infinite Walls
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx - 30, wy, 30, 220);
        ctx.fillRect(wx + wellW, wy, 30, 220);

        // Wavefunction ψ_n(x)
        const t = simState.current.time;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let x = 0; x <= wellW; x += 2) {
          const normX = x / wellW;
          const psi = Math.sin(qntLevel * Math.PI * normX) * Math.cos(t * 4);
          const py = wy + 110 - psi * 60;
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

      // General fallback rendering for other 2D modes...
      else {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Active Simulation Mode: ${activeMode.toUpperCase()}`, centerX, centerY);
      }

      ctx.restore();
    };

    frameId = requestAnimationFrame(render2D);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [
    is2DMode,
    activeMode,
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
    showVectors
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

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans select-none">
      {/* LEFT SIDEBAR: SIMULATION PICKER & CONTROLS */}
      <aside className="w-84 border-r border-slate-800 bg-slate-900/95 backdrop-blur-xl flex flex-col z-30 shadow-2xl shrink-0">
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
              <h1 className="font-extrabold text-base bg-gradient-to-r from-sky-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                Physics Lab Sandbox
              </h1>
              <p className="text-[11px] text-slate-400 font-medium">30 Multi-Level Simulations</p>
            </div>
          </div>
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
              <div className="flex items-center space-x-1 text-[10px] font-bold">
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
              <span className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">
                {simulationsList.find((s) => s.id === activeMode)?.name}
              </span>
              <button onClick={resetSimulation} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300" title="Reset Simulation">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* LEVER CONTROLS */}
            {activeMode === 'lever' && (
              <div className="space-y-4">
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>Effort Distance d_effort</span>
                    <span className="text-sky-400 font-mono">{levEffortDist} m</span>
                  </label>
                  <input type="range" min="0.5" max="4.0" step="0.1" value={levEffortDist} onChange={(e) => setLevEffortDist(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>Load Distance d_load</span>
                    <span className="text-sky-400 font-mono">{levLoadDist} m</span>
                  </label>
                  <input type="range" min="0.5" max="3.0" step="0.1" value={levLoadDist} onChange={(e) => setLevLoadDist(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>Load Mass m</span>
                    <span className="text-sky-400 font-mono">{levLoadMass} kg</span>
                  </label>
                  <input type="range" min="10" max="200" step="5" value={levLoadMass} onChange={(e) => setLevLoadMass(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
              </div>
            )}

            {/* BALLISTICS CONTROLS */}
            {activeMode === 'ballistics' && (
              <div className="space-y-4">
                <button
                  onClick={resetSimulation}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-bold flex items-center justify-center space-x-2 shadow-lg shadow-sky-500/25 hover:scale-102 transition active:scale-98"
                >
                  <Flame className="w-4 h-4" />
                  <span>🔥 Fire Cannon / Launch</span>
                </button>
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>Launch Velocity v₀</span>
                    <span className="text-sky-400 font-mono">{balVelocity} m/s</span>
                  </label>
                  <input type="range" min="5" max="150" value={balVelocity} onChange={(e) => setBalVelocity(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>Elevation Angle θ</span>
                    <span className="text-sky-400 font-mono">{balAngle}°</span>
                  </label>
                  <input type="range" min="0" max="90" value={balAngle} onChange={(e) => setBalAngle(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
              </div>
            )}

            {/* RLC CIRCUIT CONTROLS */}
            {activeMode === 'circuits_rlc' && (
              <div className="space-y-4">
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>AC Frequency f</span>
                    <span className="text-sky-400 font-mono">{rlcFrequency} Hz</span>
                  </label>
                  <input type="range" min="5" max="150" step="0.5" value={rlcFrequency} onChange={(e) => setRlcFrequency(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
                <div>
                  <label className="text-slate-300 font-semibold flex justify-between">
                    <span>Resistance R</span>
                    <span className="text-sky-400 font-mono">{rlcResistance} Ω</span>
                  </label>
                  <input type="range" min="1" max="100" value={rlcResistance} onChange={(e) => setRlcResistance(Number(e.target.value))} className="w-full mt-1.5 accent-sky-500" />
                </div>
              </div>
            )}

            {/* QUANTUM WELL CONTROLS */}
            {activeMode === 'quantum_well' && (
              <div className="space-y-4">
                <div>
                  <label className="text-slate-300 font-semibold block mb-2">Quantum Energy Level n</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4].map((n) => (
                      <button
                        key={n}
                        onClick={() => setQntLevel(n as any)}
                        className={cn('py-2 rounded-xl font-bold border transition', qntLevel === n ? 'bg-sky-500 text-white border-sky-400' : 'bg-slate-950 text-slate-400 border-slate-800')}
                      >
                        n = {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* MAIN WORKSPACE STAGE */}
      <main className="flex-1 relative h-full overflow-hidden flex flex-col">
        {/* TOP HUD */}
        <header className="absolute top-4 left-4 z-20 flex items-center space-x-3 bg-slate-900/90 backdrop-blur-md px-4 py-2 rounded-2xl border border-slate-800 shadow-xl">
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
        </header>

        {/* 3D WebGL Layer */}
        <div ref={canvasRef} className={cn('absolute inset-0 w-full h-full transition-opacity duration-300', is3DMode ? 'opacity-100 z-10' : 'opacity-0 -z-10 pointer-events-none')} />

        {/* 2D HTML5 Layer */}
        <div className={cn('absolute inset-0 w-full h-full transition-opacity duration-300', is2DMode ? 'opacity-100 z-10' : 'opacity-0 -z-10 pointer-events-none')}>
          <canvas ref={canvas2dRef} className="w-full h-full block" />
        </div>

        {/* BOTTOM PLAYBACK TOOLBAR */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-4 bg-slate-900/90 backdrop-blur-md px-6 py-3 rounded-2xl border border-slate-800 shadow-2xl">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-3 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/30 hover:scale-105 active:scale-95 transition"
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>

          <button onClick={resetSimulation} className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition" title="Reset Simulation">
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="h-6 w-px bg-slate-800" />

          {/* Speed Selector */}
          <div className="flex items-center space-x-1">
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
              className="absolute bottom-24 left-6 right-6 h-52 bg-slate-900/95 backdrop-blur-xl border border-slate-800 z-30 rounded-2xl p-5 flex flex-col shadow-2xl overflow-hidden"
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

              <div className="grid grid-cols-4 gap-4 mt-4 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">{telemetry.custom1Name || 'Metric 1'}</p>
                  <p className="text-base font-bold text-sky-400 mt-1">{telemetry.custom1Val || '---'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">{telemetry.custom2Name || 'Metric 2'}</p>
                  <p className="text-base font-bold text-purple-400 mt-1">{telemetry.custom2Val || '---'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <p className="text-slate-400 font-medium">{telemetry.custom3Name || 'Status'}</p>
                  <p className="text-base font-bold text-emerald-400 mt-1">{telemetry.custom3Val || 'Active'}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-center">
                  <MathEq tex="\vec{F} = m\vec{a}" block />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};
