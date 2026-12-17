import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { disposeObject3D, releaseRenderer } from '../lib/three-cleanup';
import { usePageVisible } from '../lib/use-page-visible';
import { useIsCompact } from '../lib/use-container-size';
import { ALL_ELEMENTS_118, getFullElectronShells, ElementData } from '../data/elements118';
import {
  ArrowLeft, RotateCcw, Play, Pause, Eye, Sliders, Info, Sparkles, Layers,
  Activity, Atom, ShieldCheck, Zap, Search, Plus, Trash2, Maximize2, Grid,
  Compass, MousePointer, CheckCircle2, Copy, X, Settings2
} from 'lucide-react';

function cn(...inputs: (string | boolean | undefined | null)[]) {
  return inputs.filter(Boolean).join(' ');
}

interface AtomState { id: string; protons: number; neutrons: number; electrons: number; posX: number; posY: number; posZ: number; }

export interface AtomicPlaygroundProps { onClose: () => void; onSwitchPlayground?: (target: 'atomic' | 'physics') => void; theme?: 'dark' | 'light'; }

const getElementColor = (z: number) => {
  if (z === 1) return 0x38bdf8;
  if (z === 6) return 0x64748b;
  if (z === 7) return 0x3b82f6;
  if (z === 8) return 0xef4444;
  if (z === 9 || z === 17) return 0x10b981;
  if (z === 11 || z === 19) return 0xa855f7;
  return 0x06b6d4;
};

export const AtomicPlayground: React.FC<AtomicPlaygroundProps> = ({ onClose, onSwitchPlayground, theme = 'dark' }) => {
  const pageVisible = usePageVisible();
  const isCompact = useIsCompact();
  const [isBooting, setIsBooting] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setIsBooting(false), 400); return () => window.clearTimeout(t); }, []);

  const [atoms, setAtoms] = useState<AtomState[]>([{ id: 'atom-1', protons: 6, neutrons: 6, electrons: 6, posX: 0, posY: 0, posZ: 0 }]);
  const [selectedAtomId, setSelectedAtomId] = useState('atom-1');
  const [modelType, setModelType] = useState<'deBroglie' | 'quantumCloud'>('deBroglie');
  const [animSpeed, setAnimSpeed] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);

  const activeAtom = atoms.find(a => a.id === selectedAtomId) || atoms[0];
  const currentElement = ALL_ELEMENTS_118[activeAtom.protons] || { z: activeAtom.protons, symbol: 'El', name: `Element ${activeAtom.protons}`, category: 'Unknown', standardNeutrons: activeAtom.protons, mass: activeAtom.protons + activeAtom.neutrons, period: 1, group: 1 };

  const netCharge = activeAtom.protons - activeAtom.electrons;
  const massNumber = activeAtom.protons + activeAtom.neutrons;

  const handleSelectElement = (z: number) => {
    const el = ALL_ELEMENTS_118[z] || { z, standardNeutrons: z };
    setAtoms(prev => prev.map(a => a.id === selectedAtomId ? { ...a, protons: el.z, neutrons: el.standardNeutrons || el.z, electrons: el.z } : a));
  };

  const handleAddAtom = () => {
    if (atoms.length >= 12) return;
    const newId = `atom-${Date.now()}`;
    const angle = (atoms.length / 6) * Math.PI * 2;
    const r = 8;
    setAtoms(prev => [...prev, { id: newId, protons: 1, neutrons: 0, electrons: 1, posX: Math.cos(angle) * r, posY: 0, posZ: Math.sin(angle) * r }]);
    setSelectedAtomId(newId);
  };

  const handleRemoveAtom = (id: string) => {
    if (atoms.length <= 1) return;
    setAtoms(prev => prev.filter(a => a.id !== id));
    if (selectedAtomId === id && atoms.length > 1) setSelectedAtomId(atoms[0].id);
  };

  const applyPreset = (p: 'H2O' | 'CO2' | 'CH4' | 'NaCl') => {
    if (p === 'H2O') setAtoms([{ id: 'a1', protons: 8, neutrons: 8, electrons: 8, posX: 0, posY: 0, posZ: 0 }, { id: 'a2', protons: 1, neutrons: 0, electrons: 1, posX: -4, posY: 3, posZ: 0 }, { id: 'a3', protons: 1, neutrons: 0, electrons: 1, posX: 4, posY: 3, posZ: 0 }]);
    else if (p === 'CO2') setAtoms([{ id: 'a1', protons: 6, neutrons: 6, electrons: 6, posX: 0, posY: 0, posZ: 0 }, { id: 'a2', protons: 8, neutrons: 8, electrons: 8, posX: -5, posY: 0, posZ: 0 }, { id: 'a3', protons: 8, neutrons: 8, electrons: 8, posX: 5, posY: 0, posZ: 0 }]);
    else if (p === 'CH4') setAtoms([{ id: 'a1', protons: 6, neutrons: 6, electrons: 6, posX: 0, posY: 0, posZ: 0 }, { id: 'a2', protons: 1, neutrons: 0, electrons: 1, posX: 0, posY: 5, posZ: 0 }, { id: 'a3', protons: 1, neutrons: 0, electrons: 1, posX: -4, posY: -2, posZ: 3 }, { id: 'a4', protons: 1, neutrons: 0, electrons: 1, posX: 4, posY: -2, posZ: 3 }, { id: 'a5', protons: 1, neutrons: 0, electrons: 1, posX: 0, posY: -2, posZ: -4 }]);
    else if (p === 'NaCl') setAtoms([{ id: 'a1', protons: 11, neutrons: 12, electrons: 10, posX: -5, posY: 0, posZ: 0 }, { id: 'a2', protons: 17, neutrons: 18, electrons: 18, posX: 5, posY: 0, posZ: 0 }]);
    setSelectedAtomId('a1');
  };

  // ---- 3D scene ----
  const mountRef = useRef<HTMLDivElement>(null);
  const threeRef = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null>(null);
  const atomMeshesRef = useRef<THREE.Group[]>([]);
  const animId = useRef<number | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const el = mountRef.current;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    const isLight = theme === 'light';

    let renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera;
    if (threeRef.current) {
      renderer = threeRef.current.renderer; scene = threeRef.current.scene; camera = threeRef.current.camera;
      scene.background = new THREE.Color(isLight ? 0xf8fafc : 0x030712);
    } else {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(isLight ? 0xf8fafc : 0x030712);
      camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 1024 ? 1 : 1.25));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      el.innerHTML = '';
      el.appendChild(renderer.domElement);
      // Lights
      scene.add(new THREE.AmbientLight(0xffffff, 0.5));
      const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x0f172a, 0.4);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffffff, 1.3);
      key.position.set(20, 30, 20);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      scene.add(key);
      const rim = new THREE.PointLight(0x38bdf8, 1.0, 60);
      rim.position.set(-18, 12, -14);
      scene.add(rim);
      const accent = new THREE.PointLight(0xa855f7, 0.8, 50);
      accent.position.set(14, 8, 12);
      scene.add(accent);
      // Environment
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = isLight ? 0.6 : 0.75;
      pmrem.dispose();
      // Grid
      const grid = new THREE.GridHelper(80, 40, 0x1e293b, 0x0f172a);
      grid.position.y = -8;
      grid.matrixAutoUpdate = false;
      grid.updateMatrix();
      scene.add(grid);
      threeRef.current = { renderer, scene, camera };
    }

    const { renderer: r, scene: s, camera: c } = threeRef.current!;
    // Clear previous atom meshes
    atomMeshesRef.current.forEach(g => { disposeObject3D(g); s.remove(g); });
    atomMeshesRef.current = [];

    // Build each atom
    atoms.forEach((atom, idx) => {
      const group = new THREE.Group();
      group.position.set(atom.posX, atom.posY, atom.posZ);
      group.userData = { atomId: atom.id };

      const totalNucleons = atom.protons + atom.neutrons;
      const packingR = 0.65 * Math.pow(Math.max(1, totalNucleons), 1 / 3);
      const phi = Math.PI * (3 - Math.sqrt(5));

      // Nucleus: protons and neutrons with bevel (sphere clusters)
      const protonMat = new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.1, clearcoat: 0.7 });
      const neutronMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1, clearcoat: 0.6 });
      const pGeo = new THREE.SphereGeometry(0.5, 16, 14);
      const nGeo = new THREE.SphereGeometry(0.5, 16, 14);

      for (let i = 0; i < totalNucleons; i++) {
        const y = 1 - (i / Math.max(1, totalNucleons - 1)) * 2;
        const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = phi * i;
        const r = packingR * Math.cbrt((i + 1) / Math.max(1, totalNucleons));
        const x = Math.cos(theta) * rAtY * r;
        const z = Math.sin(theta) * rAtY * r;
        const finalY = y * r;
        const isProton = i < atom.protons;
        const mesh = new THREE.Mesh(isProton ? pGeo : nGeo, isProton ? protonMat : neutronMat);
        mesh.position.set(x, finalY, z);
        mesh.castShadow = true;
        group.add(mesh);
      }

      // Selection halo
      if (atom.id === selectedAtomId) {
        const halo = new THREE.Mesh(new THREE.RingGeometry(packingR + 0.9, packingR + 1.3, 48), new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
        halo.rotation.x = Math.PI / 2;
        group.add(halo);
      }

      // Electron shells
      const shells = getFullElectronShells(atom.electrons);
      const shellRadii = [4.0, 6.5, 9.0, 12.0, 15.0];
      const eColor = atom.id === selectedAtomId ? 0x06b6d4 : 0xc084fc;
      const eMat = new THREE.MeshPhysicalMaterial({ color: eColor, emissive: eColor, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.3, clearcoat: 0.5 });

      shells.forEach((count, shellIdx) => {
        const radius = shellRadii[shellIdx] || (4.0 + shellIdx * 2.5);
        const tiltX = shellIdx * 0.3 + 0.1;
        const tiltZ = shellIdx * 0.4 - 0.15;

        // Orbital path (torus)
        const orbitGeo = new THREE.TorusGeometry(radius, 0.04, 12, 80);
        const orbitMat = new THREE.MeshBasicMaterial({ color: isLight ? 0x94a3b8 : 0x475569, transparent: true, opacity: 0.5 });
        const orbit = new THREE.Mesh(orbitGeo, orbitMat);
        orbit.rotation.x = Math.PI / 2 + tiltX;
        orbit.rotation.z = tiltZ;
        group.add(orbit);

        // Electrons
        const eGeo = new THREE.SphereGeometry(0.22, 12, 10);
        for (let e = 0; e < count; e++) {
          const angle = (e / Math.max(1, count)) * Math.PI * 2;
          const em = new THREE.Mesh(eGeo, eMat);
          const pos = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
          pos.applyEuler(new THREE.Euler(tiltX, 0, tiltZ));
          em.position.copy(pos);
          em.userData = { atomId: atom.id, electron: true };
          group.add(em);
        }
      });

      // Label sprite
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 80;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isLight ? 'rgba(15,23,42,0.85)' : 'rgba(15,23,42,0.9)';
        ctx.fillRect(0, 0, 256, 80);
        ctx.font = 'bold 28px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(`${currentElement.symbol}`, 128, 36);
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`Z=${atom.protons}  N=${atom.neutrons}`, 128, 62);
      }
      const tex = new THREE.CanvasTexture(canvas);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sprite.position.set(0, packingR + 4, 0);
      sprite.scale.set(4, 1.2, 1);
      group.add(sprite);

      // Glow aura for selected atom
      if (atom.id === selectedAtomId) {
        const aura = new THREE.Mesh(new THREE.SphereGeometry(packingR + 2.5, 24, 18), new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
        group.add(aura);
      }

      s.add(group);
      atomMeshesRef.current.push(group);
    });

    // Bonds between close atoms (simple lines)
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const a = atoms[i], b = atoms[j];
        const dist = Math.hypot(a.posX - b.posX, a.posY - b.posY, a.posZ - b.posZ);
        if (dist < 12) {
          const pts = [new THREE.Vector3(a.posX, a.posY, a.posZ), new THREE.Vector3(b.posX, b.posY, b.posZ)];
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.6 }));
          s.add(line);
        }
      }
    }

    c.position.set(0, 12, 30);
    c.lookAt(0, 0, 0);

    const handleResize = () => {
      if (!el || !r || !c) return;
      const w2 = el.clientWidth, h2 = el.clientHeight;
      r.setSize(w2, h2);
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 1024 ? 1 : 1.25));
      c.aspect = w2 / h2;
      c.updateProjectionMatrix();
    };
    window.addEventListener('resize', handleResize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : undefined;
    if (ro) ro.observe(el);

    let lastTime = performance.now();
    const animate = (now: number) => {
      animId.current = requestAnimationFrame(animate);
      if (!pageVisible.current) { lastTime = now; return; }
      const dt = Math.min((now - lastTime) / 1000, 0.1) * (isPaused ? 0 : animSpeed);
      lastTime = now;
      // Rotate electrons
      atomMeshesRef.current.forEach((group, gi) => {
        group.children.forEach(child => {
          if (child.userData?.electron) {
            const radius = child.position.length();
            const speed = 1.2 / (radius * 0.3 + 1);
            const angle = Math.atan2(child.position.z, child.position.x) + speed * dt;
            const y = child.position.y;
            const r = Math.sqrt(child.position.x * child.position.x + child.position.z * child.position.z);
            child.position.x = Math.cos(angle) * r;
            child.position.z = Math.sin(angle) * r;
          }
        });
        // Slow atom rotation
        group.rotation.y += 0.002 * (isPaused ? 0 : animSpeed);
      });
      r.render(s, c);
    };
    animId.current = requestAnimationFrame(animate);

    return () => {
      if (animId.current) cancelAnimationFrame(animId.current);
      animId.current = null;
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
      atomMeshesRef.current.forEach(g => { disposeObject3D(g); s.remove(g); });
      atomMeshesRef.current = [];
      if (threeRef.current) {
        releaseRenderer(threeRef.current.renderer, threeRef.current.scene);
        threeRef.current = null;
      }
    };
  }, [theme, atoms, selectedAtomId, modelType]);

  return (
    <div className="pg-root fixed inset-0 z-50 bg-[#030712] text-slate-100 flex flex-col lg:flex-row overflow-hidden font-sans select-none">
      {isBooting && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950/85 backdrop-blur-sm">
          <div className="w-12 h-12 border-3 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
          <div className="text-cyan-200 text-sm font-semibold tracking-wide">Loading playground</div>
          <div className="text-slate-400 text-xs">Preparing 3D scene...</div>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 py-3 bg-slate-900/70 backdrop-blur-xl border-b border-white/10">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="text-lg font-bold text-cyan-300">Atomic Playground</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setIsPaused(p => !p)} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200">
            {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
          </button>
          {onSwitchPlayground && <button onClick={() => onSwitchPlayground('physics')} className="pg-icon-btn rounded-xl bg-slate-800 border border-slate-700 text-slate-200"><Atom className="w-5 h-5" /></button>}
        </div>
      </div>

      {/* 3D canvas */}
      <div ref={mountRef} className="pg-canvas-layer flex-1 relative" style={{ marginTop: 56 }} />

      {/* Side / bottom panel */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 lg:static lg:w-96 bg-slate-900/90 backdrop-blur-xl border-t lg:border-t-0 lg:border-l border-white/10 p-4 transition-transform duration-300 ${isPanelOpen ? 'translate-y-0' : 'translate-y-[calc(100%-56px)] lg:translate-y-0'}`} style={{ maxHeight: '60dvh' }}>
        <button onClick={() => setIsPanelOpen(o => !o)} className="lg:hidden w-full flex items-center justify-between text-sm font-semibold text-slate-200 mb-3">
          <span>Controls</span>
          <Settings2 className="w-5 h-5" />
        </button>
        <div className="overflow-y-auto" style={{ maxHeight: '50dvh' }}>
          <div className="text-xs font-bold text-slate-300 mb-2">Model</div>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button onClick={() => setModelType('deBroglie')} className={`py-2 rounded-xl text-xs font-semibold border ${modelType === 'deBroglie' ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>Shells</button>
            <button onClick={() => setModelType('quantumCloud')} className={`py-2 rounded-xl text-xs font-semibold border ${modelType === 'quantumCloud' ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>Cloud</button>
          </div>
          <div className="text-xs font-bold text-slate-300 mb-2">Speed</div>
          <input type="range" min={0.1} max={3} step={0.1} value={animSpeed} onChange={e => setAnimSpeed(Number(e.target.value))} className="w-full accent-cyan-500" />
          <div className="text-xs font-bold text-slate-300 mt-3 mb-2">Element (Z)</div>
          <input type="number" min={1} max={118} value={activeAtom.protons} onChange={e => handleSelectElement(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
          <div className="text-xs text-slate-400 mt-1">{currentElement.name} (Z={currentElement.z})</div>
          <div className="text-xs text-slate-400">Charge: {netCharge} | Mass #: {massNumber}</div>
          <div className="text-xs font-bold text-slate-300 mt-3 mb-2">Presets</div>
          <div className="grid grid-cols-2 gap-2">
            {(['H2O','CO2','CH4','NaCl'] as const).map(p => (
              <button key={p} onClick={() => applyPreset(p)} className="py-2 rounded-xl text-xs font-semibold border bg-slate-800 text-slate-300 border-slate-700 active:scale-95">{p}</button>
            ))}
          </div>
          <div className="text-xs font-bold text-slate-300 mt-3 mb-2">Atoms ({atoms.length}/12)</div>
          <div className="flex gap-2">
            <button onClick={handleAddAtom} className="flex-1 py-2 rounded-xl text-xs font-semibold border bg-cyan-500/20 text-cyan-200 border-cyan-400/40 active:scale-95">+ Add</button>
            <button onClick={() => handleRemoveAtom(selectedAtomId)} className="flex-1 py-2 rounded-xl text-xs font-semibold border bg-red-500/20 text-red-300 border-red-400/40 active:scale-95">Remove</button>
          </div>
          <div className="mt-3 space-y-1">
            {atoms.map(a => (
              <button key={a.id} onClick={() => setSelectedAtomId(a.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs border ${selectedAtomId === a.id ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                {ALL_ELEMENTS_118[a.protons]?.symbol || 'El'} (Z={a.protons}) {a.id === selectedAtomId ? '• editing' : ''}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AtomicPlayground;