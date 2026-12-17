import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { disposeObject3D, releaseRenderer } from '../lib/three-cleanup';
import { usePageVisible } from '../lib/use-page-visible';
import { useIsCompact } from '../lib/use-container-size';
import { ALL_ELEMENTS_118, getFullElectronShells, ElementData } from '../data/elements118';
import {
  ArrowLeft, RotateCcw, Play, Pause, Eye, Sliders, Info, Sparkles, Layers,
  Activity, Atom, ShieldCheck, Zap, Search, Plus, Trash2, Maximize2, Grid,
  Compass, MousePointer, CheckCircle2, Copy, X, Settings2, Beaker, BookOpen
} from 'lucide-react';

function cn(...inputs: (string | boolean | undefined | null)[]) {
  return inputs.filter(Boolean).join(' ');
}

interface AtomState { id: string; protons: number; neutrons: number; electrons: number; posX: number; posY: number; posZ: number; elementZ?: number; }

interface BondState { id: string; from: string; to: string; order: 1 | 2 | 3; }

export interface AtomicPlaygroundProps { onClose: () => void; onSwitchPlayground?: (target: 'atomic' | 'physics') => void; theme?: 'dark' | 'light'; }

const getElementColor = (z: number) => {
  const colors: Record<number, number> = { 1: 0x38bdf8, 6: 0x64748b, 7: 0x3b82f6, 8: 0xef4444, 9: 0x10b981, 17: 0x10b981, 11: 0xa855f7, 19: 0xa855f7 };
  return colors[z] || 0x06b6d4;
};

const MOLECULES: Record<string, { atoms: { z: number; pos: [number, number, number] }[]; bonds: { from: number; to: number; order: 1 | 2 | 3 }[]; name: string; formula: string; bondNames: string[] }> = {
  H2O: { atoms: [{ z: 8, pos: [0, 0, 0] }, { z: 1, pos: [-3.5, 2.5, 0] }, { z: 1, pos: [3.5, 2.5, 0] }], bonds: [{ from: 0, to: 1, order: 1 }, { from: 0, to: 2, order: 1 }], name: 'Water', formula: 'H2O', bondNames: ['O-H (polar covalent)', 'O-H (polar covalent)'] },
  CO2: { atoms: [{ z: 6, pos: [0, 0, 0] }, { z: 8, pos: [-4, 0, 0] }, { z: 8, pos: [4, 0, 0] }], bonds: [{ from: 0, to: 1, order: 2 }, { from: 0, to: 2, order: 2 }], name: 'Carbon Dioxide', formula: 'CO2', bondNames: ['C=O (double)', 'C=O (double)'] },
  CH4: { atoms: [{ z: 6, pos: [0, 0, 0] }, { z: 1, pos: [0, 4, 0] }, { z: 1, pos: [3.8, -1.3, 0] }, { z: 1, pos: [-1.9, -1.3, 3.3] }, { z: 1, pos: [-1.9, -1.3, -3.3] }], bonds: [{ from: 0, to: 1, order: 1 }, { from: 0, to: 2, order: 1 }, { from: 0, to: 3, order: 1 }, { from: 0, to: 4, order: 1 }], name: 'Methane', formula: 'CH4', bondNames: ['C-H (single) x4'] },
  NaCl: { atoms: [{ z: 11, pos: [-4, 0, 0] }, { z: 17, pos: [4, 0, 0] }], bonds: [{ from: 0, to: 1, order: 1 }], name: 'Sodium Chloride', formula: 'NaCl', bondNames: ['Ionic bond'] },
  O2: { atoms: [{ z: 8, pos: [-2, 0, 0] }, { z: 8, pos: [2, 0, 0] }], bonds: [{ from: 0, to: 1, order: 2 }], name: 'Oxygen', formula: 'O2', bondNames: ['O=O (double)'] },
  NH3: { atoms: [{ z: 7, pos: [0, 0, 0] }, { z: 1, pos: [0, 3.5, 0] }, { z: 1, pos: [3.3, -1.2, 0] }, { z: 1, pos: [-3.3, -1.2, 0] }], bonds: [{ from: 0, to: 1, order: 1 }, { from: 0, to: 2, order: 1 }, { from: 0, to: 3, order: 1 }], name: 'Ammonia', formula: 'NH3', bondNames: ['N-H (single) x3'] },
};

export const AtomicPlayground: React.FC<AtomicPlaygroundProps> = ({ onClose, onSwitchPlayground, theme = 'dark' }) => {
  const pageVisible = usePageVisible();
  const isCompact = useIsCompact();
  const [isBooting, setIsBooting] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setIsBooting(false), 500); return () => window.clearTimeout(t); }, []);

  const [atoms, setAtoms] = useState<AtomState[]>([{ id: 'atom-1', protons: 6, neutrons: 6, electrons: 6, posX: 0, posY: 0, posZ: 0, elementZ: 6 }]);
  const [bonds, setBonds] = useState<BondState[]>([]);
  const [selectedAtomId, setSelectedAtomId] = useState('atom-1');
  const [viewMode, setViewMode] = useState<'shells' | 'cloud' | 'compare'>('shells');
  const [animSpeed, setAnimSpeed] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [buildMode, setBuildMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedElementZ, setSelectedElementZ] = useState(6);
  const [activeMolecule, setActiveMolecule] = useState<string | null>(null);

  const activeAtom = atoms.find(a => a.id === selectedAtomId) || atoms[0];
  const currentElement = ALL_ELEMENTS_118[activeAtom.protons] || { z: activeAtom.protons, symbol: 'El', name: `Element ${activeAtom.protons}`, category: 'Unknown', standardNeutrons: activeAtom.protons, mass: activeAtom.protons + activeAtom.neutrons, period: 1, group: 1 };

  const netCharge = activeAtom.protons - activeAtom.electrons;
  const massNumber = activeAtom.protons + activeAtom.neutrons;

  const handleSelectElement = (z: number) => {
    const el = ALL_ELEMENTS_118[z] || { z, standardNeutrons: z };
    setAtoms(prev => prev.map(a => a.id === selectedAtomId ? { ...a, protons: el.z, neutrons: el.standardNeutrons || el.z, electrons: el.z, elementZ: el.z } : a));
    setSelectedElementZ(el.z);
  };

  const handleAddAtom = (z: number = selectedElementZ) => {
    if (atoms.length >= 12) return;
    const newId = `atom-${Date.now()}`;
    const angle = (atoms.length / 6) * Math.PI * 2;
    const r = 9;
    const el = ALL_ELEMENTS_118[z] || { z, standardNeutrons: z };
    setAtoms(prev => [...prev, { id: newId, protons: el.z, neutrons: el.standardNeutrons || el.z, electrons: el.z, posX: Math.cos(angle) * r, posY: 0, posZ: Math.sin(angle) * r, elementZ: el.z }]);
    setSelectedAtomId(newId);
  };

  const handleRemoveAtom = (id: string) => {
    if (atoms.length <= 1) return;
    setAtoms(prev => prev.filter(a => a.id !== id));
    setBonds(prev => prev.filter(b => b.from !== id && b.to !== id));
    if (selectedAtomId === id && atoms.length > 1) setSelectedAtomId(atoms[0].id);
  };

  const handleAddBond = (from: string, to: string, order: 1 | 2 | 3 = 1) => {
    if (bonds.find(b => (b.from === from && b.to === to) || (b.from === to && b.to === from))) return;
    setBonds(prev => [...prev, { id: `bond-${Date.now()}`, from, to, order }]);
  };

  const applyMolecule = (key: string) => {
    const m = MOLECULES[key];
    if (!m) return;
    const newAtoms: AtomState[] = m.atoms.map((a, i) => {
      const el = ALL_ELEMENTS_118[a.z] || { z: a.z, standardNeutrons: a.z };
      return { id: `atom-${i}`, protons: el.z, neutrons: el.standardNeutrons || el.z, electrons: el.z, posX: a.pos[0], posY: a.pos[1], posZ: a.pos[2], elementZ: el.z };
    });
    const newBonds: BondState[] = m.bonds.map((b, i) => ({ id: `bond-${i}`, from: `atom-${b.from}`, to: `atom-${b.to}`, order: b.order }));
    setAtoms(newAtoms);
    setBonds(newBonds);
    setSelectedAtomId('atom-0');
    setActiveMolecule(key);
  };

  const computeFormula = () => {
    const counts: Record<string, number> = {};
    atoms.forEach(a => {
      const el = ALL_ELEMENTS_118[a.protons];
      const sym = el?.symbol || 'El';
      counts[sym] = (counts[sym] || 0) + 1;
    });
    return Object.entries(counts).map(([s, n]) => `${s}${n > 1 ? n : ''}`).join('');
  };

  // ---- 3D scene ----
  const mountRef = useRef<HTMLDivElement>(null);
  const threeRef = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null>(null);
  const atomMeshesRef = useRef<THREE.Group[]>([]);
  const animId = useRef<number | null>(null);
  const pageVisibleRef = pageVisible;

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
      scene.fog = new THREE.FogExp2(isLight ? 0xf8fafc : 0x030712, 0.015);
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
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = isLight ? 0.6 : 0.75;
      pmrem.dispose();
      const grid = new THREE.GridHelper(80, 40, 0x1e293b, 0x0f172a);
      grid.position.y = -8;
      grid.matrixAutoUpdate = false;
      grid.updateMatrix();
      scene.add(grid);
      threeRef.current = { renderer, scene, camera };
    }

    const { renderer: r, scene: s, camera: c } = threeRef.current!;
    // Clear previous
    atomMeshesRef.current.forEach(g => { disposeObject3D(g); s.remove(g); });
    atomMeshesRef.current = [];
    // remove bonds
    s.children.filter(ch => ch.userData?.isBond).forEach(ch => { disposeObject3D(ch); s.remove(ch); });

    const matProton = new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, emissive: 0x9f1239, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.1, clearcoat: 0.7 });
    const matNeutron = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1, clearcoat: 0.6 });
    const pGeo = new THREE.SphereGeometry(0.5, 16, 14);
    const nGeo = new THREE.SphereGeometry(0.5, 16, 14);

    atoms.forEach((atom) => {
      const group = new THREE.Group();
      group.position.set(atom.posX, atom.posY, atom.posZ);
      group.userData = { atomId: atom.id };

      const totalNucleons = atom.protons + atom.neutrons;
      const packingR = 0.65 * Math.pow(Math.max(1, totalNucleons), 1 / 3);
      const phi = Math.PI * (3 - Math.sqrt(5));

      for (let i = 0; i < totalNucleons; i++) {
        const y = 1 - (i / Math.max(1, totalNucleons - 1)) * 2;
        const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = phi * i;
        const r = packingR * Math.cbrt((i + 1) / Math.max(1, totalNucleons));
        const x = Math.cos(theta) * rAtY * r;
        const z = Math.sin(theta) * rAtY * r;
        const finalY = y * r;
        const isProton = i < atom.protons;
        const mesh = new THREE.Mesh(isProton ? pGeo : nGeo, isProton ? matProton : matNeutron);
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

        if (viewMode !== 'cloud') {
          const orbitGeo = new THREE.TorusGeometry(radius, 0.04, 12, 80);
          const orbitMat = new THREE.MeshBasicMaterial({ color: isLight ? 0x94a3b8 : 0x475569, transparent: true, opacity: 0.5 });
          const orbit = new THREE.Mesh(orbitGeo, orbitMat);
          orbit.rotation.x = Math.PI / 2 + tiltX;
          orbit.rotation.z = tiltZ;
          group.add(orbit);
        }

        const eGeo = new THREE.SphereGeometry(0.22, 12, 10);
        for (let e = 0; e < count; e++) {
          const angle = (e / Math.max(1, count)) * Math.PI * 2;
          const em = new THREE.Mesh(eGeo, eMat);
          const pos = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
          pos.applyEuler(new THREE.Euler(tiltX, 0, tiltZ));
          em.position.copy(pos);
          em.userData = { atomId: atom.id, electron: true, shellIdx, radius, tiltX, tiltZ, baseAngle: angle };
          group.add(em);
        }
      });

      // Cloud view: translucent electron cloud
      if (viewMode === 'cloud' || viewMode === 'compare') {
        const cloudR = 4.0 + shells.length * 1.5;
        const cloud = new THREE.Mesh(new THREE.SphereGeometry(cloudR, 24, 18), new THREE.MeshBasicMaterial({ color: eColor, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
        group.add(cloud);
      }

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
      sprite.position.set(0, packingR + 4 + shells.length * 0.5, 0);
      sprite.scale.set(4, 1.2, 1);
      group.add(sprite);

      // Selection glow
      if (atom.id === selectedAtomId) {
        const aura = new THREE.Mesh(new THREE.SphereGeometry(packingR + 2.5, 24, 18), new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
        group.add(aura);
      }

      s.add(group);
      atomMeshesRef.current.push(group);
    });

    // Bonds
    bonds.forEach(bond => {
      const fromAtom = atoms.find(a => a.id === bond.from);
      const toAtom = atoms.find(a => a.id === bond.to);
      if (!fromAtom || !toAtom) return;
      const start = new THREE.Vector3(fromAtom.posX, fromAtom.posY, fromAtom.posZ);
      const end = new THREE.Vector3(toAtom.posX, toAtom.posY, toAtom.posZ);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, len, 12), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.6 }));
      cyl.position.copy(mid);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      cyl.userData = { isBond: true };
      s.add(cyl);
      // Bond order extra cylinders
      if (bond.order >= 2) {
        const offset = new THREE.Vector3(0.3, 0, 0);
        const cyl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 12), new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.6 }));
        cyl2.position.copy(mid).add(offset);
        cyl2.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        cyl2.userData = { isBond: true };
        s.add(cyl2);
      }
    });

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
      if (!pageVisibleRef.current) { lastTime = now; return; }
      const dt = Math.min((now - lastTime) / 1000, 0.1) * (isPaused ? 0 : animSpeed);
      lastTime = now;
      atomMeshesRef.current.forEach((group) => {
        group.children.forEach(child => {
          if (child.userData?.electron) {
            const { radius, tiltX, tiltZ, baseAngle } = child.userData;
            const speed = 1.2 / (radius * 0.3 + 1);
            const angle = baseAngle + (child.userData.baseAngle || 0) + speed * (now * 0.001);
            const pos = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
            pos.applyEuler(new THREE.Euler(tiltX, 0, tiltZ));
            child.position.copy(pos);
          }
        });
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
  }, [theme, atoms, bonds, selectedAtomId, viewMode]);

  const filteredElements = Object.values(ALL_ELEMENTS_118).filter(el => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return el.name.toLowerCase().includes(q) || el.symbol.toLowerCase().includes(q) || String(el.z).includes(q);
  });

  return (
    <div className="pg-root fixed inset-0 z-50 bg-[#030712] text-slate-100 flex flex-col lg:flex-row overflow-hidden font-sans select-none">
      {isBooting && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950/85 backdrop-blur-sm">
          <div className="w-12 h-12 border-3 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
          <div className="text-cyan-200 text-sm font-semibold tracking-wide">Loading playground</div>
          <div className="text-slate-400 text-xs">Preparing 3D scene...</div>
        </div>
      )}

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

      <div ref={mountRef} className="pg-canvas-layer flex-1 relative" style={{ marginTop: 56 }} />

      <div className={`fixed bottom-0 left-0 right-0 z-40 lg:static lg:w-96 bg-slate-900/90 backdrop-blur-xl border-t lg:border-t-0 lg:border-l border-white/10 p-4 transition-transform duration-300 ${isPanelOpen ? 'translate-y-0' : 'translate-y-[calc(100%-56px)] lg:translate-y-0'}`} style={{ maxHeight: '60dvh' }}>
        <button onClick={() => setIsPanelOpen(o => !o)} className="lg:hidden w-full flex items-center justify-between text-sm font-semibold text-slate-200 mb-3">
          <span>Controls</span>
          <Settings2 className="w-5 h-5" />
        </button>
        <div className="overflow-y-auto" style={{ maxHeight: '50dvh' }}>
          {/* View mode */}
          <div className="text-xs font-bold text-slate-300 mb-2">View mode</div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {(['shells', 'cloud', 'compare'] as const).map(v => (
              <button key={v} onClick={() => setViewMode(v)} className={`py-2 rounded-xl text-xs font-semibold border ${viewMode === v ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>{v}</button>
            ))}
          </div>

          {/* Speed */}
          <div className="text-xs font-bold text-slate-300 mb-2">Speed</div>
          <input type="range" min={0.1} max={3} step={0.1} value={animSpeed} onChange={e => setAnimSpeed(Number(e.target.value))} className="w-full accent-cyan-500 mb-3" />

          {/* Active atom element */}
          <div className="text-xs font-bold text-slate-300 mb-2">Active atom</div>
          <div className="text-xs text-slate-400 mb-1">{currentElement.name} (Z={currentElement.z}) • {currentElement.category}</div>
          <div className="text-xs text-slate-400 mb-2">Charge: {netCharge} | Mass #: {massNumber} | Shells: {getFullElectronShells(activeAtom.electrons).join(',')}</div>
          <input type="number" min={1} max={118} value={activeAtom.protons} onChange={e => handleSelectElement(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 mb-2" />

          {/* Element search */}
          <input type="search" placeholder="Search element..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 mb-2" />
          <div className="grid grid-cols-4 gap-1 mb-3 max-h-32 overflow-y-auto">
            {filteredElements.slice(0, 40).map(el => (
              <button key={el.z} onClick={() => handleSelectElement(el.z)}
                className={`py-1 rounded text-[10px] font-bold border ${activeAtom.protons === el.z ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                {el.symbol}
              </button>
            ))}
          </div>

          {/* Neutrons / electrons adjust */}
          <div className="text-xs font-bold text-slate-300 mb-2">Adjust active atom</div>
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div>
              <label className="text-[10px] text-slate-400">Neutrons</label>
              <input type="number" min={0} max={200} value={activeAtom.neutrons}
                onChange={e => setAtoms(prev => prev.map(a => a.id === selectedAtomId ? { ...a, neutrons: Number(e.target.value) } : a))}
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">Electrons</label>
              <input type="number" min={0} max={200} value={activeAtom.electrons}
                onChange={e => setAtoms(prev => prev.map(a => a.id === selectedAtomId ? { ...a, electrons: Number(e.target.value) } : a))}
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100" />
            </div>
          </div>

          {/* Build mode */}
          <div className="text-xs font-bold text-slate-300 mb-2">Build mode</div>
          <button onClick={() => setBuildMode(b => !b)} className={`w-full py-2 rounded-xl text-xs font-semibold border mb-2 ${buildMode ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
            {buildMode ? 'Build: ON' : 'Build: OFF'}
          </button>
          {buildMode && <>
            <div className="text-[10px] text-slate-400 mb-2">Add atom with selected element Z</div>
            <button onClick={() => handleAddAtom(selectedElementZ)} className="w-full py-2 rounded-xl text-xs font-semibold border bg-cyan-500/20 text-cyan-200 border-cyan-400/40 mb-2 active:scale-95">+ Add atom</button>
            <div className="text-[10px] text-slate-400 mb-2">Bond selected atom to another</div>
            <div className="grid grid-cols-2 gap-1 mb-2">
              {atoms.filter(a => a.id !== selectedAtomId).map(a => (
                <button key={a.id} onClick={() => handleAddBond(selectedAtomId, a.id, 1)} className="py-1 rounded text-[10px] font-semibold border bg-slate-800 text-slate-300 border-slate-700 active:scale-95">
                  Bond to {ALL_ELEMENTS_118[a.protons]?.symbol || 'El'}
                </button>
              ))}
            </div>
            <button onClick={() => handleRemoveAtom(selectedAtomId)} className="w-full py-2 rounded-xl text-xs font-semibold border bg-red-500/20 text-red-300 border-red-400/40 active:scale-95">Remove selected</button>
          </>}

          {/* Molecule presets */}
          <div className="text-xs font-bold text-slate-300 mt-3 mb-2">Molecule presets</div>
          <div className="grid grid-cols-3 gap-2 mb-2">
            {Object.keys(MOLECULES).map(k => (
              <button key={k} onClick={() => applyMolecule(k)} className={`py-2 rounded-xl text-xs font-semibold border ${activeMolecule === k ? 'bg-cyan-500 text-white border-cyan-400' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>{k}</button>
            ))}
          </div>
          {activeMolecule && MOLECULES[activeMolecule] && (
            <div className="text-[10px] text-slate-400 mb-2">
              {MOLECULES[activeMolecule].name} ({MOLECULES[activeMolecule].formula}) — bonds: {MOLECULES[activeMolecule].bondNames.join(', ')}
            </div>
          )}

          {/* Atoms list */}
          <div className="text-xs font-bold text-slate-300 mt-3 mb-2">Atoms ({atoms.length}) — formula: {computeFormula()}</div>
          <div className="space-y-1 mb-2">
            {atoms.map(a => (
              <button key={a.id} onClick={() => setSelectedAtomId(a.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs border ${selectedAtomId === a.id ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40' : 'bg-slate-800 text-slate-300 border-slate-700'}`}>
                {ALL_ELEMENTS_118[a.protons]?.symbol || 'El'} (Z={a.protons}) {a.id === selectedAtomId ? '• editing' : ''}
              </button>
            ))}
          </div>

          {/* Info card */}
          <div className="text-xs font-bold text-slate-300 mt-3 mb-2">Info</div>
          <div className="bg-slate-800/60 rounded-xl p-3 text-[10px] text-slate-300 space-y-1">
            <div><b>Element:</b> {currentElement.name} ({currentElement.symbol})</div>
            <div><b>Atomic number:</b> {currentElement.z}</div>
            <div><b>Category:</b> {currentElement.category}</div>
            <div><b>Period:</b> {currentElement.period} • <b>Group:</b> {currentElement.group}</div>
            <div><b>Mass:</b> {currentElement.mass} u</div>
            <div><b>Shells (e-):</b> {getFullElectronShells(activeAtom.electrons).join(', ')}</div>
            <div><b>Net charge:</b> {netCharge}</div>
            {activeMolecule && <div><b>Molecule:</b> {MOLECULES[activeMolecule].name} — {MOLECULES[activeMolecule].bondNames.join('; ')}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AtomicPlayground;