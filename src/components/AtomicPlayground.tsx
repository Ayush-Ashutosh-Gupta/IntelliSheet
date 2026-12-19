import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { 
  Atom, 
  RotateCcw, 
  Play, 
  Pause, 
  Eye, 
  Sliders, 
  Info, 
  Sparkles, 
  Layers, 
  Activity, 
  ArrowLeft,
  ShieldCheck,
  AlertTriangle,
  Zap,
  Search,
  Plus,
  Trash2,
  Move,
  Maximize2,
  Grid,
  Compass,
  ZapOff,
  MousePointer,
  CheckCircle2,
  Copy,
  XCircle,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ALL_ELEMENTS_118, getFullElectronShells, ElementData } from '../data/elements118';
import { disposeObject3D, releaseRenderer } from '../lib/three-cleanup';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { usePageVisible, createAdaptivePixelRatio } from '../lib/use-page-visible';
import { useIsCompact } from '../lib/use-container-size';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AtomState {
  id: string;
  protons: number;
  neutrons: number;
  electrons: number;
  posX: number;
  posY: number;
  posZ: number;
}

export interface CompoundState {
  id: string;
  name: string;
  formula: string;
  atoms: AtomState[];
  posX: number;
  posY: number;
  posZ: number;
  color?: number;
}

export function identifyCompound(atomList: AtomState[]): { name: string; formula: string; color: number } {
  if (atomList.length === 0) return { name: "Empty Group", formula: "None", color: 0x64748b };

  const counts: Record<number, number> = {};
  atomList.forEach(a => {
    counts[a.protons] = (counts[a.protons] || 0) + 1;
  });

  const matches = (target: Record<number, number>) => {
    const keys1 = Object.keys(counts).map(Number);
    const keys2 = Object.keys(target).map(Number);
    if (keys1.length !== keys2.length) return false;
    return keys1.every(k => counts[k] === target[k]);
  };

  if (matches({ 1: 2, 8: 1 })) return { name: "Water", formula: "H₂O", color: 0x38bdf8 };
  if (matches({ 11: 1, 17: 1 })) return { name: "Sodium Chloride (Salt)", formula: "NaCl", color: 0x10b981 };
  if (matches({ 6: 1, 8: 2 })) return { name: "Carbon Dioxide", formula: "CO₂", color: 0xf59e0b };
  if (matches({ 6: 1, 1: 4 })) return { name: "Methane", formula: "CH₄", color: 0x34d399 };
  if (matches({ 7: 1, 1: 3 })) return { name: "Ammonia", formula: "NH₃", color: 0xa855f7 };
  if (matches({ 1: 2 })) return { name: "Hydrogen Gas", formula: "H₂", color: 0x38bdf8 };
  if (matches({ 8: 2 })) return { name: "Oxygen Gas", formula: "O₂", color: 0xef4444 };
  if (matches({ 8: 3 })) return { name: "Ozone", formula: "O₃", color: 0xf43f5e };
  if (matches({ 7: 2 })) return { name: "Nitrogen Gas", formula: "N₂", color: 0x3b82f6 };
  if (matches({ 1: 2, 8: 2 })) return { name: "Hydrogen Peroxide", formula: "H₂O₂", color: 0x06b6d4 };
  if (matches({ 7: 1, 8: 1 })) return { name: "Nitric Oxide", formula: "NO", color: 0x8b5cf6 };
  if (matches({ 7: 1, 8: 2 })) return { name: "Nitrogen Dioxide", formula: "NO₂", color: 0xa855f7 };
  if (matches({ 7: 2, 8: 1 })) return { name: "Nitrous Oxide", formula: "N₂O", color: 0xc084fc };
  if (matches({ 6: 6, 1: 6 })) return { name: "Benzene", formula: "C₆H₆", color: 0xf43f5e };
  if (matches({ 6: 6, 1: 12, 8: 6 })) return { name: "Glucose", formula: "C₆H₁₂O₆", color: 0xec4899 };
  if (matches({ 1: 1, 17: 1 })) return { name: "Hydrochloric Acid", formula: "HCl", color: 0x06b6d4 };
  if (matches({ 11: 1, 8: 1, 1: 1 })) return { name: "Sodium Hydroxide", formula: "NaOH", color: 0x8b5cf6 };
  if (matches({ 20: 1, 6: 1, 8: 3 })) return { name: "Calcium Carbonate", formula: "CaCO₃", color: 0xe2e8f0 };
  if (matches({ 26: 2, 8: 3 })) return { name: "Iron(III) Oxide", formula: "Fe₂O₃", color: 0xb45309 };
  if (matches({ 6: 1, 8: 1 })) return { name: "Carbon Monoxide", formula: "CO", color: 0x64748b };
  if (matches({ 16: 1, 8: 2 })) return { name: "Sulfur Dioxide", formula: "SO₂", color: 0xeab308 };
  if (matches({ 1: 2, 16: 1, 8: 4 })) return { name: "Sulfuric Acid", formula: "H₂SO₄", color: 0xd97706 };
  if (matches({ 6: 1, 17: 4 })) return { name: "Carbon Tetrachloride", formula: "CCl₄", color: 0x10b981 };
  if (matches({ 17: 2 })) return { name: "Chlorine Gas", formula: "Cl₂", color: 0x10b981 };
  if (matches({ 9: 2 })) return { name: "Fluorine Gas", formula: "F₂", color: 0x34d399 };
  if (matches({ 1: 2, 6: 1, 8: 3 })) return { name: "Carbonic Acid", formula: "H₂CO₃", color: 0x38bdf8 };
  if (matches({ 1: 3, 15: 1, 8: 4 })) return { name: "Phosphoric Acid", formula: "H₃PO₄", color: 0xa855f7 };
  if (matches({ 6: 2, 1: 6, 8: 1 })) return { name: "Ethanol", formula: "C₂H₅OH", color: 0xf43f5e };
  if (matches({ 6: 1, 1: 4, 8: 1 })) return { name: "Methanol", formula: "CH₃OH", color: 0xef4444 };
  if (matches({ 6: 3, 1: 6, 8: 1 })) return { name: "Acetone", formula: "C₃H₆O", color: 0xec4899 };
  if (matches({ 20: 1, 8: 1 })) return { name: "Calcium Oxide", formula: "CaO", color: 0xe2e8f0 };
  if (matches({ 19: 1, 8: 1, 1: 1 })) return { name: "Potassium Hydroxide", formula: "KOH", color: 0xa855f7 };

  // Fallback formula generation
  const sortedZ = Object.keys(counts).map(Number).sort((a, b) => {
    if (a === 6) return -1; if (b === 6) return 1;
    if (a === 1) return -1; if (b === 1) return 1;
    const symA = ALL_ELEMENTS_118[a]?.symbol || '';
    const symB = ALL_ELEMENTS_118[b]?.symbol || '';
    return symA.localeCompare(symB);
  });

  const subMap: Record<string, string> = { '0':'₀', '1':'₁', '2':'₂', '3':'₃', '4':'₄', '5':'₅', '6':'₆', '7':'₇', '8':'₈', '9':'₉' };
  const toSub = (n: number) => n > 1 ? n.toString().split('').map(c => subMap[c] || c).join('') : '';

  let formula = '';
  sortedZ.forEach(z => {
    const sym = ALL_ELEMENTS_118[z]?.symbol || `E${z}`;
    formula += `${sym}${toSub(counts[z])}`;
  });

  return {
    name: `Compound (${formula})`,
    formula: formula || 'Molecule',
    color: 0x06b6d4
  };
}

function createCompoundLabelSprite(name: string, formula: string, atomCount: number, isSelected: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 380;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = isSelected ? 'rgba(168, 85, 247, 0.95)' : 'rgba(15, 23, 42, 0.90)';
  ctx.strokeStyle = isSelected ? '#c084fc' : 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 4;

  const x = 10, y = 10, w = 360, h = 140, r = 24;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 48px sans-serif';
  ctx.fillStyle = isSelected ? '#ffffff' : '#38bdf8';
  ctx.textAlign = 'center';
  ctx.fillText(formula, 190, 62);

  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = isSelected ? '#f3e8ff' : '#94a3b8';
  ctx.fillText(`${name} • ${atomCount} Atoms`, 190, 102);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createCompoundMesh(comp: CompoundState, isSelected: boolean) {
  const compGroup = new THREE.Group();
  compGroup.position.set(comp.posX, comp.posY, comp.posZ);
  compGroup.userData = { compoundId: comp.id };

  const radius = Math.min(6.5, 2.4 + Math.sqrt(comp.atoms.length) * 0.5);
  const compGeo = new THREE.SphereGeometry(radius, 20, 14);
  const colorHex = comp.color || 0x06b6d4;

  const compMat = new THREE.MeshBasicMaterial({ color: colorHex });
  const mainBall = new THREE.Mesh(compGeo, compMat);
  mainBall.userData = { compoundId: comp.id };
  compGroup.add(mainBall);

  const auraGeo = new THREE.SphereGeometry(radius * 1.35, 16, 12);
  const auraMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: isSelected ? 0.35 : 0.18,
    wireframe: true
  });
  const aura = new THREE.Mesh(auraGeo, auraMat);
  aura.userData = { compoundId: comp.id };
  compGroup.add(aura);

  const spriteTexture = createCompoundLabelSprite(comp.name, comp.formula, comp.atoms.length, isSelected);
  if (spriteTexture) {
    const spriteMat = new THREE.SpriteMaterial({ map: spriteTexture, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, radius + 2.8, 0);
    sprite.scale.set(10, 4.2, 1);
    sprite.userData = { compoundId: comp.id };
    compGroup.add(sprite);
  }

  if (isSelected) {
    const ringGeo = new THREE.RingGeometry(radius * 1.5, radius * 1.68, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.userData = { compoundId: comp.id };
    compGroup.add(ring);
  }

  return compGroup;
}

interface AtomicPlaygroundProps {
  onClose: () => void;
  onSwitchPlayground?: (target: 'atomic' | 'physics') => void;
  theme?: 'dark' | 'light';
}

// Category Color Mapping for Authentic Periodic Table
const CATEGORY_COLORS: Record<string, { bg: string; border: string; text: string; badge: string }> = {
  'Reactive Nonmetal': { bg: 'bg-emerald-950/80', border: 'border-emerald-500/50', text: 'text-emerald-300', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  'Noble Gas': { bg: 'bg-purple-950/80', border: 'border-purple-500/50', text: 'text-purple-300', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40' },
  'Alkali Metal': { bg: 'bg-rose-950/80', border: 'border-rose-500/50', text: 'text-rose-300', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
  'Alkaline Earth Metal': { bg: 'bg-amber-950/80', border: 'border-amber-500/50', text: 'text-amber-300', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  'Metalloid': { bg: 'bg-teal-950/80', border: 'border-teal-500/50', text: 'text-teal-300', badge: 'bg-teal-500/20 text-teal-300 border-teal-500/40' },
  'Transition Metal': { bg: 'bg-blue-950/80', border: 'border-blue-500/50', text: 'text-blue-300', badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  'Post-Transition Metal': { bg: 'bg-sky-950/80', border: 'border-sky-500/50', text: 'text-sky-300', badge: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  'Lanthanide': { bg: 'bg-pink-950/80', border: 'border-pink-500/50', text: 'text-pink-300', badge: 'bg-pink-500/20 text-pink-300 border-pink-500/40' },
  'Actinide': { bg: 'bg-fuchsia-950/80', border: 'border-fuchsia-500/50', text: 'text-fuchsia-300', badge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40' },
  'Unknown Category': { bg: 'bg-slate-900', border: 'border-slate-700', text: 'text-slate-400', badge: 'bg-slate-800 text-slate-300 border-slate-700' },
};

// CPK & Element Ball Color Helper for Multi-Atom Mode
const getElementBallColor = (protons: number, category?: string) => {
  if (protons === 1) return { main: 0x38bdf8, emissive: 0x0284c7 }; // Hydrogen - White/Cyan
  if (protons === 6) return { main: 0x64748b, emissive: 0x334155 }; // Carbon - Dark Slate
  if (protons === 7) return { main: 0x3b82f6, emissive: 0x1d4ed8 }; // Nitrogen - Blue
  if (protons === 8) return { main: 0xef4444, emissive: 0xb91c1c }; // Oxygen - Red
  if (protons === 9 || protons === 17 || protons === 35 || protons === 53) return { main: 0x10b981, emissive: 0x047857 }; // Halogens - Emerald
  if (protons === 11 || protons === 19) return { main: 0xa855f7, emissive: 0x7e22ce }; // Alkali Metals - Violet
  if (category === 'Alkali Metal') return { main: 0xf43f5e, emissive: 0xbe123c };
  if (category === 'Noble Gas') return { main: 0xc084fc, emissive: 0x9333ea };
  if (category === 'Alkaline Earth Metal') return { main: 0xf59e0b, emissive: 0xb45309 };
  if (category === 'Transition Metal') return { main: 0x0284c7, emissive: 0x0369a1 };
  if (category === 'Post-Transition Metal') return { main: 0x38bdf8, emissive: 0x0284c7 };
  return { main: 0x06b6d4, emissive: 0x0891b2 };
};

// Helper for Multi-Atom Ball Label Sprite Canvas Texture
function createBallLabelSprite(symbol: string, name: string, netCharge: number, valenceElectrons: number, isSelected: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 140;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background Box with Rounded Corners
  ctx.fillStyle = isSelected ? 'rgba(6, 182, 212, 0.95)' : 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 4;

  const x = 10, y = 10, w = 300, h = 120, r = 24;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Atomic Symbol with Charge Superscript
  let chargeStr = '';
  if (netCharge > 0) chargeStr = `⁺${netCharge > 1 ? netCharge : ''}`;
  if (netCharge < 0) chargeStr = `⁻${Math.abs(netCharge) > 1 ? Math.abs(netCharge) : ''}`;

  ctx.font = '900 46px sans-serif';
  ctx.fillStyle = isSelected ? '#030712' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${symbol}${chargeStr}`, 160, 60);

  // Subtext with Element Name & Valence Electrons
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = isSelected ? '#0f172a' : '#38bdf8';
  ctx.fillText(`${name} • Val: ${valenceElectrons}e⁻`, 160, 96);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

// Helper to create 3D Sprite Label Canvas Texture
function createTextSpriteTexture(text: string, subtext: string, isSelected: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 380;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background box with rounded corners
  ctx.fillStyle = isSelected ? 'rgba(6, 182, 212, 0.9)' : 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 4;

  const x = 10, y = 10, w = 360, h = 100, r = 20;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Primary Text
  ctx.font = 'bold 36px sans-serif';
  ctx.fillStyle = isSelected ? '#030712' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, 190, 52);

  // Subtext
  ctx.font = '22px sans-serif';
  ctx.fillStyle = isSelected ? '#0f172a' : '#94a3b8';
  ctx.fillText(subtext, 190, 88);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export const AtomicPlayground: React.FC<AtomicPlaygroundProps> = ({ onClose, onSwitchPlayground, theme = 'dark' }) => {
  // The render loop skips its work while the tab is hidden.
  const pageVisible = usePageVisible();
  const isCompact = useIsCompact();
  const [isBooting, setIsBooting] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setIsBooting(false), 280);
    return () => window.clearTimeout(t);
  }, []);
  const inViewRef = useRef(true);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [showHint, setShowHint] = useState<boolean>(() => {
    try { return !localStorage.getItem('intellisheet_atomic_hint_seen'); } catch { return true; }
  });
  const dismissHint = () => {
    setShowHint(false);
    try { localStorage.setItem('intellisheet_atomic_hint_seen', '1'); } catch { /* private mode */ }
  };

  // Multi-Atom State (Support 1 to 15 atoms in scene)
  const [atoms, setAtoms] = useState<AtomState[]>([
    {
      id: 'atom-1',
      protons: 1,
      neutrons: 0,
      electrons: 1,
      posX: 0,
      posY: 0,
      posZ: 0
    }
  ]);

  // Selected atom currently being edited in sidebar
  const [selectedAtomId, setSelectedAtomId] = useState<string>('atom-1');

  // Grouped Compounds State
  const [compounds, setCompounds] = useState<CompoundState[]>([]);

  // Selection Sets
  const [selectedAtomIds, setSelectedAtomIds] = useState<string[]>(['atom-1']);
  const [selectedCompoundIds, setSelectedCompoundIds] = useState<string[]>([]);

  // Box Marquee Drag Select Mode
  const [isBoxSelectMode, setIsBoxSelectMode] = useState<boolean>(false);
  const [isMarqueeDragging, setIsMarqueeDragging] = useState<boolean>(false);
  const [marqueeStart, setMarqueeStart] = useState<{ x: number; y: number } | null>(null);
  const [marqueeCurrent, setMarqueeCurrent] = useState<{ x: number; y: number } | null>(null);

  // Helper to get selected atoms list (including atoms in selected compounds)
  const getSelectedAtomsList = (): AtomState[] => {
    const list: AtomState[] = [];
    atoms.forEach(a => {
      if (selectedAtomIds.includes(a.id)) list.push(a);
    });
    compounds.forEach(c => {
      if (selectedCompoundIds.includes(c.id)) {
        c.atoms.forEach(ca => {
          list.push({
            ...ca,
            posX: c.posX + ca.posX,
            posY: c.posY + ca.posY,
            posZ: c.posZ + ca.posZ
          });
        });
      }
    });
    return list;
  };

  // Group selected items into a single Compound
  const handleGroupSelected = () => {
    const atomsToGroup: AtomState[] = [];

    // Collect directly selected atoms
    atoms.forEach(a => {
      if (selectedAtomIds.includes(a.id)) {
        atomsToGroup.push(a);
      }
    });

    // Collect constituent atoms from selected compounds
    compounds.forEach(c => {
      if (selectedCompoundIds.includes(c.id)) {
        c.atoms.forEach(ca => {
          atomsToGroup.push({
            ...ca,
            posX: c.posX + ca.posX,
            posY: c.posY + ca.posY,
            posZ: c.posZ + ca.posZ
          });
        });
      }
    });

    if (atomsToGroup.length < 2) return;

    // Calculate center of mass
    let avgX = 0, avgY = 0, avgZ = 0;
    atomsToGroup.forEach(a => {
      avgX += a.posX; avgY += a.posY; avgZ += a.posZ;
    });
    avgX /= atomsToGroup.length;
    avgY /= atomsToGroup.length;
    avgZ /= atomsToGroup.length;

    const info = identifyCompound(atomsToGroup);

    const newCompound: CompoundState = {
      id: `compound-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: info.name,
      formula: info.formula,
      color: info.color,
      posX: parseFloat(avgX.toFixed(2)),
      posY: parseFloat(avgY.toFixed(2)),
      posZ: parseFloat(avgZ.toFixed(2)),
      atoms: atomsToGroup.map(a => ({
        ...a,
        posX: parseFloat((a.posX - avgX).toFixed(2)),
        posY: parseFloat((a.posY - avgY).toFixed(2)),
        posZ: parseFloat((a.posZ - avgZ).toFixed(2))
      }))
    };

    // Remove grouped atoms from atoms state
    setAtoms(prev => prev.filter(a => !selectedAtomIds.includes(a.id)));

    // Remove merged compounds from compounds state & add new compound
    setCompounds(prev => [...prev.filter(c => !selectedCompoundIds.includes(c.id)), newCompound]);

    // Set selection to new compound
    setSelectedCompoundIds([newCompound.id]);
    setSelectedAtomIds([]);
  };

  // Ungroup selected compounds back into constituent atoms
  const handleUngroupSelected = () => {
    if (selectedCompoundIds.length === 0) return;

    const restoredAtoms: AtomState[] = [];

    compounds.forEach(c => {
      if (selectedCompoundIds.includes(c.id)) {
        c.atoms.forEach((ca, idx) => {
          restoredAtoms.push({
            ...ca,
            id: `atom-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
            posX: parseFloat((c.posX + ca.posX).toFixed(2)),
            posY: parseFloat((c.posY + ca.posY).toFixed(2)),
            posZ: parseFloat((c.posZ + ca.posZ).toFixed(2))
          });
        });
      }
    });

    if (restoredAtoms.length === 0) return;

    setCompounds(prev => prev.filter(c => !selectedCompoundIds.includes(c.id)));
    setAtoms(prev => [...prev, ...restoredAtoms]);

    const newAtomIds = restoredAtoms.map(a => a.id);
    setSelectedAtomIds(newAtomIds);
    setSelectedCompoundIds([]);
    if (newAtomIds.length > 0) setSelectedAtomId(newAtomIds[0]);
  };

  // Copy / Duplicate all selected items together
  const handleCopySelected = () => {
    const newAtoms: AtomState[] = [];
    const newCompounds: CompoundState[] = [];

    const newAtomIds: string[] = [];
    const newCompIds: string[] = [];

    // Duplicate selected atoms
    atoms.forEach((a, idx) => {
      if (selectedAtomIds.includes(a.id)) {
        const newId = `atom-dup-${Date.now()}-${idx}`;
        newAtoms.push({
          ...a,
          id: newId,
          posX: parseFloat((a.posX + 4.5).toFixed(2)),
          posY: parseFloat((a.posY + 1.5).toFixed(2)),
          posZ: parseFloat((a.posZ).toFixed(2))
        });
        newAtomIds.push(newId);
      }
    });

    // Duplicate selected compounds
    compounds.forEach((c, idx) => {
      if (selectedCompoundIds.includes(c.id)) {
        const newId = `comp-dup-${Date.now()}-${idx}`;
        newCompounds.push({
          ...c,
          id: newId,
          posX: parseFloat((c.posX + 4.5).toFixed(2)),
          posY: parseFloat((c.posY + 1.5).toFixed(2)),
          posZ: parseFloat((c.posZ).toFixed(2)),
          atoms: c.atoms.map(ca => ({ ...ca }))
        });
        newCompIds.push(newId);
      }
    });

    if (newAtoms.length > 0) setAtoms(prev => [...prev, ...newAtoms]);
    if (newCompounds.length > 0) setCompounds(prev => [...prev, ...newCompounds]);

    if (newAtomIds.length > 0 || newCompIds.length > 0) {
      setSelectedAtomIds(newAtomIds);
      setSelectedCompoundIds(newCompIds);
      if (newAtomIds.length > 0) setSelectedAtomId(newAtomIds[0]);
    }
  };

  // Delete all selected items
  const handleDeleteSelected = () => {
    setAtoms(prev => prev.filter(a => !selectedAtomIds.includes(a.id)));
    setCompounds(prev => prev.filter(c => !selectedCompoundIds.includes(c.id)));
    setSelectedAtomIds([]);
    setSelectedCompoundIds([]);
    setSelectedAtomId('');
  };

  // Deselect all selected items
  const handleDeselectAll = () => {
    setSelectedAtomIds([]);
    setSelectedCompoundIds([]);
    setSelectedAtomId('');
  };

  // Global Keyboard Shortcuts: Space key to toggle Box Select mode, Esc to Deselect All
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement)?.isContentEditable
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsBoxSelectMode(prev => !prev);
      } else if (e.code === 'Escape') {
        handleDeselectAll();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Interatomic Force Physics Simulation state
  const [isPhysicsSimulating, setIsPhysicsSimulating] = useState<boolean>(false);

  // Model & Visualization Settings
  const [modelType, setModelType] = useState<'deBroglie' | 'quantumCloud'>('deBroglie');
  const [animSpeed, setAnimSpeed] = useState<number>(1);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Periodic Table Search & Picker Modal
  const [isPeriodicModalOpen, setIsPeriodicModalOpen] = useState<boolean>(false);
  const [modalViewMode, setModalViewMode] = useState<'table18' | 'gridList'>('table18');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');

  // Hovered element in periodic table for live preview tooltip
  const [hoveredElement, setHoveredElement] = useState<ElementData | null>(null);

  // Three.js Mount Ref & Camera Reset Trigger
  const mountRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
  const pointerStart = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  // One WebGL renderer/scene/camera per mount. State changes rebuild only the
  // meshes inside the existing scene, so the context count stays at 1.
  const threeRef = useRef<{ renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; adaptive?: ReturnType<typeof createAdaptivePixelRatio> } | null>(null);
  // Values the render loop and pointer handlers read live, without rebuilding.
  const liveRef = useRef({ animSpeed: 1, isPaused: false, isPhysicsSimulating: false, isBoxSelectMode: false });
  useEffect(() => {
    liveRef.current = { animSpeed, isPaused, isPhysicsSimulating, isBoxSelectMode };
  }, [animSpeed, isPaused, isPhysicsSimulating, isBoxSelectMode]);
  // Released only when the playground unmounts, never on a state change.
  useEffect(() => () => {
    if (threeRef.current) {
      releaseRenderer(threeRef.current.renderer, threeRef.current.scene);
      threeRef.current = null;
    }
    if (cameraRef.current) cameraRef.current = null;
  }, []);

  // Current Active Compound helper
  const activeCompound = compounds.find(c => selectedCompoundIds.includes(c.id));

  const activeCompoundMetrics = useMemo(() => {
    if (!activeCompound) return null;

    let totalProtons = 0;
    let totalNeutrons = 0;
    let totalElectrons = 0;
    let exactMolarMass = 0;
    const elementMap: Record<number, { symbol: string; name: string; count: number; atomicMass: number }> = {};

    activeCompound.atoms.forEach(a => {
      totalProtons += a.protons;
      totalNeutrons += a.neutrons;
      totalElectrons += a.electrons;

      const el = ALL_ELEMENTS_118[a.protons] || { 
        symbol: `E${a.protons}`, 
        name: `Element ${a.protons}`, 
        mass: a.protons + a.neutrons 
      };

      const atomicMass = el.mass || (a.protons + a.neutrons);
      exactMolarMass += atomicMass;

      if (!elementMap[a.protons]) {
        elementMap[a.protons] = { 
          symbol: el.symbol, 
          name: el.name, 
          count: 0,
          atomicMass
        };
      }
      elementMap[a.protons].count += 1;
    });

    const massNumber = totalProtons + totalNeutrons;
    const netCharge = totalProtons - totalElectrons;
    const currentIdentify = identifyCompound(activeCompound.atoms);

    const elementsWithMass = Object.values(elementMap).map(el => {
      const elementTotalMass = el.count * el.atomicMass;
      const massPercent = exactMolarMass > 0 ? ((elementTotalMass / exactMolarMass) * 100).toFixed(1) : '0';
      return {
        ...el,
        elementTotalMass: parseFloat(elementTotalMass.toFixed(3)),
        massPercent: parseFloat(massPercent)
      };
    });

    return {
      totalProtons,
      totalNeutrons,
      totalElectrons,
      massNumber,
      exactMolarMass: parseFloat(exactMolarMass.toFixed(3)),
      netCharge,
      name: currentIdentify.name || activeCompound.name,
      formula: currentIdentify.formula || activeCompound.formula,
      elements: elementsWithMass
    };
  }, [activeCompound]);

  // Current Active Atom helper
  const activeAtom = atoms.find(a => a.id === selectedAtomId) || atoms[0] || {
    id: 'atom-1', protons: 1, neutrons: 0, electrons: 1, posX: 0, posY: 0, posZ: 0
  };
  const selectedAtom = activeAtom;

  const setActiveAtom = (updater: (prev: AtomState) => AtomState) => {
    setAtoms(prev => prev.map(a => a.id === activeAtom.id ? updater(a) : a));
  };

  const currentElement = ALL_ELEMENTS_118[activeAtom.protons] || {
    z: activeAtom.protons,
    symbol: `El-${activeAtom.protons}`,
    name: `Element ${activeAtom.protons}`,
    category: 'Superheavy Synthetic',
    standardNeutrons: activeAtom.protons,
    mass: activeAtom.protons + activeAtom.neutrons,
    period: 7,
    group: 1
  };

  const netCharge = activeAtom.protons - activeAtom.electrons;
  const massNumber = activeAtom.protons + activeAtom.neutrons;
  const ratioNZ = activeAtom.protons > 0 ? activeAtom.neutrons / activeAtom.protons : 0;

  // Isotope Stability Classification
  let stabilityText = "STABLE ISOTOPE";
  let isStable = true;
  if (activeAtom.protons === 1 && activeAtom.neutrons === 0) {
    stabilityText = "STABLE (PROTIUM)";
  } else if (activeAtom.protons === 1 && activeAtom.neutrons === 1) {
    stabilityText = "STABLE (DEUTERIUM)";
  } else if (activeAtom.protons === 1 && activeAtom.neutrons === 2) {
    stabilityText = "RADIOACTIVE (TRITIUM - t1/2 12.3 yr)";
    isStable = false;
  } else if (activeAtom.protons > 82) {
    stabilityText = "RADIOACTIVE (DECAYS FAST)";
    isStable = false;
  } else if (activeAtom.protons > 1 && (ratioNZ < 0.8 || ratioNZ > 1.65)) {
    stabilityText = "UNSTABLE ISOTOPE";
    isStable = false;
  }

  let ionStatus = "NEUTRAL ATOM";
  if (netCharge > 0) ionStatus = `CATION (+${netCharge})`;
  if (netCharge < 0) ionStatus = `ANION (${netCharge})`;

  // Add / Duplicate / Remove Atoms
  const handleAddAtom = (protons = 1) => {
    if (atoms.length >= 15) return;
    const count = atoms.length;
    const newId = `atom-${Date.now()}-${count + 1}`;
    const el = ALL_ELEMENTS_118[protons] || ALL_ELEMENTS_118[1];
    
    const angle = (count / 6) * Math.PI * 2;
    const radius = 6.5 + (count > 6 ? 4.0 : 0);
    
    const newAtom: AtomState = {
      id: newId,
      protons: el.z,
      neutrons: el.standardNeutrons || el.z,
      electrons: el.z,
      posX: parseFloat((Math.cos(angle) * radius).toFixed(1)),
      posY: parseFloat(((count % 3 - 1) * 2.5).toFixed(1)),
      posZ: parseFloat((Math.sin(angle) * radius).toFixed(1))
    };

    setAtoms(prev => [...prev, newAtom]);
    setSelectedAtomId(newId);
  };

  const handleDuplicateAtom = (idToDup: string) => {
    if (atoms.length >= 15) return;
    const source = atoms.find(a => a.id === idToDup);
    if (!source) return;
    const newId = `atom-${Date.now()}-${atoms.length + 1}`;
    const newAtom: AtomState = {
      ...source,
      id: newId,
      posX: parseFloat((source.posX + 4.5).toFixed(1)),
      posY: parseFloat((source.posY + 1.0).toFixed(1)),
      posZ: parseFloat((source.posZ).toFixed(1))
    };
    setAtoms(prev => [...prev, newAtom]);
    setSelectedAtomId(newId);
  };

  const handleRemoveAtom = (idToRemove: string) => {
    if (atoms.length <= 1) return;
    setAtoms(prev => {
      const next = prev.filter(a => a.id !== idToRemove);
      if (selectedAtomId === idToRemove && next.length > 0) {
        setSelectedAtomId(next[0].id);
      }
      return next;
    });
  };

  // Preset Interaction Configurations (2 to 12 atoms!)
  const applyInteractionPreset = (preset: 'H2' | 'NaCl' | 'H2O' | 'CO2' | 'CH4' | 'Benzene' | 'O2' | 'NH3') => {
    setIsPhysicsSimulating(true);

    if (preset === 'H2') {
      setAtoms([
        { id: 'atom-1', protons: 1, neutrons: 0, electrons: 1, posX: -3.5, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 1, neutrons: 0, electrons: 1, posX: 3.5, posY: 0, posZ: 0 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'NaCl') {
      setAtoms([
        { id: 'atom-1', protons: 11, neutrons: 12, electrons: 10, posX: -6.5, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 17, neutrons: 18, electrons: 18, posX: 6.5, posY: 0, posZ: 0 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'H2O') {
      setAtoms([
        { id: 'atom-1', protons: 8, neutrons: 8, electrons: 8, posX: 0, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 1, neutrons: 0, electrons: 1, posX: -4.5, posY: 3.2, posZ: 0 },
        { id: 'atom-3', protons: 1, neutrons: 0, electrons: 1, posX: 4.5, posY: 3.2, posZ: 0 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'CO2') {
      setAtoms([
        { id: 'atom-1', protons: 6, neutrons: 6, electrons: 6, posX: 0, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 8, neutrons: 8, electrons: 8, posX: -5.5, posY: 0, posZ: 0 },
        { id: 'atom-3', protons: 8, neutrons: 8, electrons: 8, posX: 5.5, posY: 0, posZ: 0 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'CH4') {
      setAtoms([
        { id: 'atom-1', protons: 6, neutrons: 6, electrons: 6, posX: 0, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 1, neutrons: 0, electrons: 1, posX: 0, posY: 4.8, posZ: 0 },
        { id: 'atom-3', protons: 1, neutrons: 0, electrons: 1, posX: -4.2, posY: -1.6, posZ: 2.8 },
        { id: 'atom-4', protons: 1, neutrons: 0, electrons: 1, posX: 4.2, posY: -1.6, posZ: 2.8 },
        { id: 'atom-5', protons: 1, neutrons: 0, electrons: 1, posX: 0, posY: -1.6, posZ: -4.8 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'O2') {
      setAtoms([
        { id: 'atom-1', protons: 8, neutrons: 8, electrons: 8, posX: -3.5, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 8, neutrons: 8, electrons: 8, posX: 3.5, posY: 0, posZ: 0 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'NH3') {
      setAtoms([
        { id: 'atom-1', protons: 7, neutrons: 7, electrons: 7, posX: 0, posY: 0, posZ: 0 },
        { id: 'atom-2', protons: 1, neutrons: 0, electrons: 1, posX: 0, posY: 4.0, posZ: 0 },
        { id: 'atom-3', protons: 1, neutrons: 0, electrons: 1, posX: 3.6, posY: -1.3, posZ: 0 },
        { id: 'atom-4', protons: 1, neutrons: 0, electrons: 1, posX: -3.6, posY: -1.3, posZ: 0 }
      ]);
      setSelectedAtomId('atom-1');
    } else if (preset === 'Benzene') {
      const benzene: AtomState[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const cR = 5.2;
        const hR = 9.2;
        benzene.push({
          id: `atom-C${i+1}`,
          protons: 6,
          neutrons: 6,
          electrons: 6,
          posX: parseFloat((Math.cos(angle) * cR).toFixed(2)),
          posY: 0,
          posZ: parseFloat((Math.sin(angle) * cR).toFixed(2))
        });
        benzene.push({
          id: `atom-H${i+1}`,
          protons: 1,
          neutrons: 0,
          electrons: 1,
          posX: parseFloat((Math.cos(angle) * hR).toFixed(2)),
          posY: 0,
          posZ: parseFloat((Math.sin(angle) * hR).toFixed(2))
        });
      }
      setAtoms(benzene);
      setSelectedAtomId('atom-C1');
    }
  };

  // Preset Element Selection
  const handleSelectElement = (zVal: number, targetAtomId?: string) => {
    const el = ALL_ELEMENTS_118[zVal] || { z: zVal, symbol: `E${zVal}`, name: `Element ${zVal}`, standardNeutrons: zVal };
    const targetId = targetAtomId || selectedAtomId;

    setAtoms(prev => prev.map(a => a.id === targetId ? {
      ...a,
      protons: el.z,
      neutrons: el.standardNeutrons || el.z,
      electrons: el.z
    } : a));
  };

  // Auto-Center & Fit Camera
  const handleRecenterCamera = () => {
    if (!cameraRef.current) return;
    let avgX = 0, avgY = 0, avgZ = 0;
    let count = 0;

    atoms.forEach(a => {
      avgX += a.posX; avgY += a.posY; avgZ += a.posZ; count++;
    });
    compounds.forEach(c => {
      avgX += c.posX; avgY += c.posY; avgZ += c.posZ; count++;
    });

    if (count > 0) {
      avgX /= count; avgY /= count; avgZ /= count;
    }

    let maxSpan = 0;
    atoms.forEach(a => {
      const d = Math.hypot(a.posX - avgX, a.posY - avgY, a.posZ - avgZ);
      if (d > maxSpan) maxSpan = d;
    });
    compounds.forEach(c => {
      const d = Math.hypot(c.posX - avgX, c.posY - avgY, c.posZ - avgZ);
      if (d > maxSpan) maxSpan = d;
    });

    const camDist = Math.max(22, maxSpan * 2.2 + 12);
    controlsTargetRef.current.set(avgX, avgY, avgZ);
    cameraRef.current.position.set(avgX, avgY + 12, avgZ + camDist);
    cameraRef.current.lookAt(controlsTargetRef.current);
  };

  // THREE.JS Engine Effect. The renderer, scene and camera are created once
  // per mount and reused; a state change removes the old meshes, disposes
  // them, and builds fresh ones in the same scene.
  useEffect(() => {
    if (!mountRef.current) return;

    const width = Math.max(1, mountRef.current.clientWidth);
    const height = Math.max(1, mountRef.current.clientHeight);

    let renderer: THREE.WebGLRenderer;
    let scene: THREE.Scene;
    let adaptive3d: ReturnType<typeof createAdaptivePixelRatio> | null = null;
    let camera: THREE.PerspectiveCamera;

    if (threeRef.current) {
      renderer = threeRef.current.renderer;
      scene = threeRef.current.scene;
      camera = threeRef.current.camera;
      adaptive3d = null;
      scene.background = new THREE.Color(theme === 'dark' ? 0x030712 : 0xf8fafc);
      // Remove and dispose the previous meshes; lights and grid stay.
      [...scene.children].forEach((child) => {
        const ud = child.userData || {};
        if (ud.atomId || ud.compoundId || child.name.startsWith('bondLine_') || child.name.startsWith('electronTransfer_') || child.name.startsWith('sharedCovalent_')) {
          disposeObject3D(child);
          scene.remove(child);
        }
      });
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      if (renderer.domElement.parentElement !== mountRef.current) {
        mountRef.current.innerHTML = '';
        mountRef.current.appendChild(renderer.domElement);
      }
    } else {
      // Scene
      scene = new THREE.Scene();
      scene.background = new THREE.Color(theme === 'dark' ? 0x030712 : 0xf8fafc);

      // Camera initialization centered cleanly
      camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
      cameraRef.current = camera;

      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
      renderer.setSize(width, height);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = theme === 'dark' ? 0.7 : 0.55;
      pmrem.dispose();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 1024 ? 1 : 1.25));
      mountRef.current.innerHTML = '';
      mountRef.current.appendChild(renderer.domElement);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';

      // Lighting: premium multi-point setup for depth and glow
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      scene.add(ambientLight);

      const hemiLight = new THREE.HemisphereLight(0xcfe8ff, 0x0f172a, 0.5);
      scene.add(hemiLight);

      const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.3);
      dirLight1.position.set(22, 34, 22);
      dirLight1.castShadow = true;
      scene.add(dirLight1);

      const dirLight2 = new THREE.DirectionalLight(0x94a3b8, 0.6);
      dirLight2.position.set(-22, -12, -22);
      scene.add(dirLight2);

      const rimPoint = new THREE.PointLight(0x38bdf8, 1.2, 70);
      rimPoint.position.set(-18, 12, -14);
      scene.add(rimPoint);

      const accentPoint = new THREE.PointLight(0xa855f7, 0.9, 50);
      accentPoint.position.set(14, 8, 12);
      scene.add(accentPoint);

      // Grid Floor Helper for spatial awareness (merged to one draw call)
      const gridHelper = new THREE.GridHelper(80, 40, 0x1e293b, 0x0f172a);
      gridHelper.position.y = -8;
      gridHelper.matrixAutoUpdate = false;
      gridHelper.updateMatrix();
      scene.add(gridHelper);

      threeRef.current = { renderer, scene, camera, adaptive: adaptive3d ?? undefined };
    }

    // Raycaster for Clicking Atoms in 3D Space
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    // Shared geometries: one sphere is reused by every atom instead of a new one per rebuild.
    const sharedGeos: { ball?: THREE.BufferGeometry; core?: THREE.BufferGeometry; aura?: THREE.BufferGeometry } = {};

      // Helper to build 3D Atom mesh
      const createAtomMesh = (atomData: AtomState, atomId: string, isSelected: boolean) => {
        const atomGroup = new THREE.Group();
        atomGroup.position.set(atomData.posX, atomData.posY, atomData.posZ);
        atomGroup.userData = { atomId };

        // Nucleus Group
        const nucleusGroup = new THREE.Group();
        nucleusGroup.userData = { atomId };
        atomGroup.add(nucleusGroup);

        if (atoms.length > 1) {
          // SIMPLIFIED, HIGH-PERFORMANCE ATOMIC BALL REPRESENTATION FOR MULTI-ATOM INTERACTION
          const elData = ALL_ELEMENTS_118[atomData.protons] || { z: atomData.protons, symbol: 'El', name: 'Element', category: 'Reactive Nonmetal' };
          const colorInfo = getElementBallColor(atomData.protons, elData.category);

          // Main Atomic Ball Sphere (flat material: same colour, far cheaper per frame)
          const ballRadius = 2.2;
          const ballGeo = new THREE.SphereGeometry(ballRadius, 16, 12);
          sharedGeos.ball ??= ballGeo;
          const ballMat = new THREE.MeshPhysicalMaterial({ color: colorInfo.main, roughness: 0.22, metalness: 0.28, emissive: colorInfo.emissive, emissiveIntensity: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.2 });
          const ballMesh = new THREE.Mesh(ballGeo, ballMat);
          ballMesh.userData = { atomId };
          nucleusGroup.add(ballMesh);

          // Inner Core Glow Sphere (merged with the valence dots into one cheap draw)
          const coreGeo = new THREE.SphereGeometry(1.3, 12, 9);
          sharedGeos.core ??= coreGeo;
          const coreMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.45
          });
          const coreMesh = new THREE.Mesh(coreGeo, coreMat);
          nucleusGroup.add(coreMesh);

          // Outer Charge / Interaction Aura Sphere (selected atom only: others skip this cost)
          const netCharge = atomData.protons - atomData.electrons;
          if (isSelected) {
            const auraColor = netCharge > 0 ? 0xf59e0b : netCharge < 0 ? 0x10b981 : colorInfo.main;
            const auraGeo = new THREE.SphereGeometry(2.7, 14, 10);
            sharedGeos.aura ??= auraGeo;
            const auraMat = new THREE.MeshBasicMaterial({
              color: auraColor,
              transparent: true,
              opacity: Math.abs(netCharge) > 0 ? 0.35 : 0.15
            });
            const auraMesh = new THREE.Mesh(auraGeo, auraMat);
            nucleusGroup.add(auraMesh);

            const haloGeo = new THREE.RingGeometry(3.0, 3.4, 32);
            const haloMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
            const haloRing = new THREE.Mesh(haloGeo, haloMat);
            haloRing.rotation.x = Math.PI / 2;
            nucleusGroup.add(haloRing);
          }

          // Label Sprite floating above ball (half size: same text, half the fill cost)
          const shells = getFullElectronShells(atomData.electrons);
          const valenceCount = shells.length > 0 ? shells[shells.length - 1] : 0;
          const spriteTex = createBallLabelSprite(elData.symbol, elData.name, netCharge, valenceCount, isSelected);

          if (spriteTex) {
            const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, depthTest: false, transparent: true });
            const labelSprite = new THREE.Sprite(spriteMat);
            labelSprite.position.set(0, 4.2, 0);
            labelSprite.scale.set(3.75, 1.6, 1);
            labelSprite.userData = { atomId };
            atomGroup.add(labelSprite);
          }

          // Valence Shell Ring (merged: ring + dots are one geometry, one draw call)
          const shownValence = Math.min(valenceCount, 8);
          const parts: THREE.BufferGeometry[] = [];
          const ringPart = new THREE.TorusGeometry(3.1, 0.04, 8, 40);
          ringPart.rotateX(Math.PI / 2);
          parts.push(ringPart);
          const dotGeo = new THREE.SphereGeometry(0.24, 8, 6);
          for (let v = 0; v < shownValence; v++) {
            const vAngle = (v / Math.max(1, shownValence)) * Math.PI * 2;
            const d = dotGeo.clone();
            d.translate(Math.cos(vAngle) * 3.1, 0, Math.sin(vAngle) * 3.1);
            parts.push(d);
          }
          const mergedRing = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p));
          parts.forEach(p => p.dispose());
          const ringMat = new THREE.MeshBasicMaterial({
            color: isSelected ? 0x06b6d4 : 0x94a3b8,
            transparent: true,
            opacity: 0.55
          });
          const valenceRing = new THREE.Mesh(mergedRing!, ringMat);
          valenceRing.userData = { atomId };
          atomGroup.add(valenceRing);

          return { atomGroup, nucleusGroup, localElectrons: [] };
        }

        const totalNucleons = atomData.protons + atomData.neutrons;
      const protonGeo = new THREE.SphereGeometry(0.48, 12, 10);
      const neutronGeo = new THREE.SphereGeometry(0.48, 12, 10);

      const protonMat = new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        emissive: 0x9f1239,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.1,
        clearcoat: 0.6,
        clearcoatRoughness: 0.18
      });

      const neutronMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.5,
        roughness: 0.22,
        metalness: 0.1,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2
      });

      // Fibonacci sphere packing
      const phiAngle = Math.PI * (3 - Math.sqrt(5));
      const packingRadiusBase = 0.65 * Math.pow(Math.max(1, totalNucleons), 1 / 3);

      for (let i = 0; i < totalNucleons; i++) {
        const y = 1 - (i / Math.max(1, totalNucleons - 1)) * 2;
        const radiusAtY = Math.sqrt(1 - y * y);
        const theta = phiAngle * i;

        const r = packingRadiusBase * Math.cbrt((i + 1) / Math.max(1, totalNucleons));
        const x = Math.cos(theta) * radiusAtY * r;
        const z = Math.sin(theta) * radiusAtY * r;
        const finalY = y * r;

        const isProton = i < atomData.protons;
        const mesh = new THREE.Mesh(isProton ? protonGeo : neutronGeo, isProton ? protonMat : neutronMat);
        mesh.position.set(x, finalY, z);
        mesh.userData = { atomId };
        nucleusGroup.add(mesh);
      }

      // Selection Halo for Active Atom
      if (isSelected) {
        const haloGeo = new THREE.RingGeometry(packingRadiusBase + 0.8, packingRadiusBase + 1.2, 32);
        const haloMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.8 });
        const haloRing = new THREE.Mesh(haloGeo, haloMat);
        haloRing.rotation.x = Math.PI / 2;
        nucleusGroup.add(haloRing);
      }

      // 3D Sprite Title Label above Nucleus
      const elData = ALL_ELEMENTS_118[atomData.protons] || { symbol: 'El', name: 'Element' };
      const labelText = `${atomId === 'atom1' ? 'Atom #1' : 'Atom #2'}: ${elData.symbol}`;
      const labelSubtext = `${elData.name} (Z=${atomData.protons}) ${isSelected ? '• [Editing]' : '• [Click to Edit]'}`;
      const spriteTex = createTextSpriteTexture(labelText, labelSubtext, isSelected);

      if (spriteTex) {
        const spriteMat = new THREE.SpriteMaterial({ map: spriteTex, depthTest: false, transparent: true });
        const labelSprite = new THREE.Sprite(spriteMat);
        labelSprite.position.set(0, packingRadiusBase + 3.2, 0);
        labelSprite.scale.set(7.5, 2.4, 1);
        labelSprite.userData = { atomId };
        atomGroup.add(labelSprite);
      }

      // Shells and Electrons
      const shells = getFullElectronShells(atomData.electrons);
      const shellRadii = [3.8, 6.2, 8.8, 11.5, 14.2, 17.0, 19.8];

      interface LocalElectron {
        mesh: THREE.Mesh;
        angle: number;
        speed: number;
        radius: number;
        tiltX: number;
        tiltZ: number;
      }

      const localElectrons: LocalElectron[] = [];

      if (modelType === 'deBroglie') {
        const eGeo = new THREE.SphereGeometry(0.28, 10, 8);
        const eMat = new THREE.MeshPhysicalMaterial({
          color: atomId === 'atom1' ? 0x06b6d4 : 0xc084fc,
          emissive: atomId === 'atom1' ? 0x0891b2 : 0x9333ea,
          emissiveIntensity: 1.3,
          roughness: 0.15,
          metalness: 0.25,
          clearcoat: 0.5,
          clearcoatRoughness: 0.15
        });

        shells.forEach((countInShell, shellIdx) => {
          const radius = shellRadii[shellIdx] || (3.8 + shellIdx * 2.8);
          const tiltX = (shellIdx * 0.35) + 0.1;
          const tiltZ = (shellIdx * 0.5) - 0.2;

          // Wave orbit standing ring
          const segments = 120;
          const wavePoints: THREE.Vector3[] = [];
          const nWave = shellIdx + 1;
          const waveAmp = 0.3;

          for (let s = 0; s <= segments; s++) {
            const theta = (s / segments) * Math.PI * 2;
            const rMod = radius + Math.sin(theta * nWave * 2) * waveAmp;
            const vec = new THREE.Vector3(Math.cos(theta) * rMod, 0, Math.sin(theta) * rMod);
            vec.applyEuler(new THREE.Euler(tiltX, 0, tiltZ));
            wavePoints.push(vec);
          }

          const lineGeo = new THREE.BufferGeometry().setFromPoints(wavePoints);
          const vc = new Float32Array(wavePoints.length * 3);
          const c1 = new THREE.Color(isSelected ? (atomId === 'atom1' ? 0x06b6d4 : 0xc084fc) : 0x64748b);
          const c2 = new THREE.Color(0xa855f7);
          for (let s = 0; s < wavePoints.length; s++) {
            const mix = s / Math.max(1, wavePoints.length - 1);
            const cc = c1.clone().lerp(c2, mix);
            vc[s * 3] = cc.r; vc[s * 3 + 1] = cc.g; vc[s * 3 + 2] = cc.b;
          }
          lineGeo.setAttribute('color', new THREE.BufferAttribute(vc, 3));
          const lineMat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: isSelected ? 0.75 : 0.4
          });
          const orbitLine = new THREE.Line(lineGeo, lineMat);
          atomGroup.add(orbitLine);

          // Place electrons
          for (let eIdx = 0; eIdx < countInShell; eIdx++) {
            const startAngle = (eIdx / countInShell) * Math.PI * 2;
            const eMesh = new THREE.Mesh(eGeo, eMat);
            eMesh.userData = { atomId };

            const eObj: LocalElectron = {
              mesh: eMesh,
              angle: startAngle,
              speed: (1.8 / (shellIdx + 1)) * 0.03,
              radius,
              tiltX,
              tiltZ
            };

            const pos = new THREE.Vector3(Math.cos(startAngle) * radius, 0, Math.sin(startAngle) * radius);
            pos.applyEuler(new THREE.Euler(tiltX, 0, tiltZ));
            eMesh.position.copy(pos);

            atomGroup.add(eMesh);
            localElectrons.push(eObj);
          }
        });
      } else {
        // Quantum Cloud
        const particleCount = Math.min(1200, 400 + atomData.electrons * 40);
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const colorCyan = new THREE.Color(atomId === 'atom1' ? 0x06b6d4 : 0xc084fc);
        const colorPink = new THREE.Color(0xec4899);

        for (let i = 0; i < particleCount; i++) {
          const shellIdx = Math.floor(Math.random() * Math.min(7, shells.length));
          const baseRadius = shellRadii[shellIdx] || 4;

          const u1 = Math.random();
          const rVal = baseRadius * (-Math.log(u1 + 0.001) * 0.75 + 0.25);
          const theta = Math.acos(2 * Math.random() - 1);
          const phi = 2 * Math.PI * Math.random();

          const x = rVal * Math.sin(theta) * Math.cos(phi);
          const y = rVal * Math.sin(theta) * Math.sin(phi);
          const z = rVal * Math.cos(theta);

          positions[i * 3] = x;
          positions[i * 3 + 1] = y;
          positions[i * 3 + 2] = z;

          const mix = colorCyan.clone().lerp(colorPink, Math.random());
          colors[i * 3] = mix.r;
          colors[i * 3 + 1] = mix.g;
          colors[i * 3 + 2] = mix.b;
        }

        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const pMat = new THREE.PointsMaterial({
          size: 0.18,
          vertexColors: true,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending
        });

        const cloud = new THREE.Points(pGeo, pMat);
        cloud.userData = { atomId };
        atomGroup.add(cloud);
      }

      return { atomGroup, nucleusGroup, localElectrons };
    };

    // Render All Atoms in Scene
    const sceneAtoms: Array<{ id: string; atomGroup: THREE.Group; nucleusGroup: THREE.Group; localElectrons: any[] }> = [];

    atoms.forEach(atomData => {
      const isSelected = selectedAtomIds.includes(atomData.id) || atomData.id === selectedAtomId;

      const aObj = createAtomMesh(atomData, atomData.id, isSelected);
      scene.add(aObj.atomGroup);
      sceneAtoms.push({ id: atomData.id, ...aObj });
    });

    // Render All Compounds in Scene
    compounds.forEach(compData => {
      const isSelected = selectedCompoundIds.includes(compData.id);
      const cMesh = createCompoundMesh(compData, isSelected);
      scene.add(cMesh);
    });

    // Render Interatomic Forces & Electron Flow between all close pairs of atoms
    if (atoms.length > 1) {
      for (let i = 0; i < atoms.length; i++) {
        for (let j = i + 1; j < atoms.length; j++) {
          const a1 = atoms[i];
          const a2 = atoms[j];
          const p1 = new THREE.Vector3(a1.posX, a1.posY, a1.posZ);
          const p2 = new THREE.Vector3(a2.posX, a2.posY, a2.posZ);
          const len = p1.distanceTo(p2);

          const r1 = 3.8 + (getFullElectronShells(a1.electrons).length - 1) * 2.2;
          const r2 = 3.8 + (getFullElectronShells(a2.electrons).length - 1) * 2.2;
          const threshold = (r1 + r2) * 1.35;

          if (len <= threshold) {
            // Dashed Inter-Atomic Bond Line
            const bondLineGeo = new THREE.BufferGeometry().setFromPoints([p1, p2]);
            const q1 = a1.protons - a1.electrons;
            const q2 = a2.protons - a2.electrons;
            const bondColor = (q1 * q2 < 0) ? 0x10b981 : (q1 * q2 > 0) ? 0xf43f5e : 0x38bdf8;
            
            const bondLineMat = new THREE.LineDashedMaterial({
              color: bondColor,
              dashSize: 0.6,
              gapSize: 0.3,
              transparent: true,
              opacity: 0.9
            });
            const bondLine = new THREE.Line(bondLineGeo, bondLineMat);
            bondLine.name = `bondLine_${i}_${j}`;
            bondLine.frustumCulled = false;
            bondLine.computeLineDistances();
            scene.add(bondLine);

            // Ionic Transfer or Covalent Shared Pair Flow Visualizations
            const isIonicTransfer = (q1 !== q2) || (a1.protons === 11 && a2.protons === 17) || (a1.protons === 17 && a2.protons === 11);

            if (isIonicTransfer) {
              // Slow, prominent glowing electron transfer spheres
              const transferGroup = new THREE.Group();
              transferGroup.name = `electronTransfer_${i}_${j}`;

              const eGeo = new THREE.SphereGeometry(0.38, 10, 8);
              const eMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });

              for (let k = 0; k < 3; k++) {
                const eMesh = new THREE.Mesh(eGeo, eMat);
                transferGroup.add(eMesh);
              }
              scene.add(transferGroup);
            } else {
              // Covalent Shared Electron Pair
              const covalentGroup = new THREE.Group();
              covalentGroup.name = `sharedCovalent_${i}_${j}`;

              const eGeo = new THREE.SphereGeometry(0.35, 10, 8);
              const eMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

              const e1 = new THREE.Mesh(eGeo, eMat);
              const e2 = new THREE.Mesh(eGeo, eMat);

              covalentGroup.add(e1);
              covalentGroup.add(e2);
              scene.add(covalentGroup);
            }
          }
        }
      }
    }

    // Bond visuals resolved once per rebuild; the loop must not search the scene graph per frame.
    const bondPairs: Array<{ i: number; j: number; transfer: THREE.Group | null; covalent: THREE.Group | null; line: THREE.Line | null; dists: number[] | null }> = [];
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const line = scene.getObjectByName(`bondLine_${i}_${j}`) as THREE.Line | undefined;
        const transfer = line ? (scene.getObjectByName(`electronTransfer_${i}_${j}`) as THREE.Group | undefined) : undefined;
        const covalent = line ? (scene.getObjectByName(`sharedCovalent_${i}_${j}`) as THREE.Group | undefined) : undefined;
        bondPairs.push({ i, j, transfer: transfer ?? null, covalent: covalent ?? null, line: line ?? null, dists: null });
      }
    }

    // Centering Camera on Mount
    handleRecenterCamera();

    // Mouse & Touch Controls
    let isDragging = false;
    let isBoxDragging = false;
    let boxStart = { x: 0, y: 0 };
    let dragButton = 0;
    let prevMouse = { x: 0, y: 0 };

    const dom = mountRef.current;

    const pointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;
    let pinchMoved = false;

    const onPointerDown = (e: PointerEvent) => {
      try { dom.setPointerCapture(e.pointerId); } catch { /* already released */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.pointerType === 'touch' && pointers.size === 2) {
        const pts = [...pointers.values()];
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchMoved = true;
        isDragging = false;
        isBoxDragging = false;
        setIsMarqueeDragging(false);
        return;
      }
      if (e.pointerType === 'touch' && pointers.size > 1) return;
      if (e.pointerType === 'touch' && liveRef.current.isBoxSelectMode) {
        isBoxDragging = true;
        boxStart = { x: e.clientX, y: e.clientY };
        setIsMarqueeDragging(true);
        setMarqueeStart({ x: e.clientX, y: e.clientY });
        setMarqueeCurrent({ x: e.clientX, y: e.clientY });
        return;
      }
      if (e.button === 0 && liveRef.current.isBoxSelectMode) {
        isBoxDragging = true;
        boxStart = { x: e.clientX, y: e.clientY };
        setIsMarqueeDragging(true);
        setMarqueeStart({ x: e.clientX, y: e.clientY });
        setMarqueeCurrent({ x: e.clientX, y: e.clientY });
        return;
      }

      isDragging = true;
      dragButton = e.button;
      prevMouse = { x: e.clientX, y: e.clientY };
      pointerStart.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.pointerType === 'touch' && pointers.size === 2) {
        const pts = [...pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist > 0 && d > 0) {
          const dir = camera.position.clone().sub(controlsTargetRef.current).normalize();
          const cur = camera.position.distanceTo(controlsTargetRef.current);
          const next = THREE.MathUtils.clamp(cur * (lastPinchDist / d), 6, 200);
          camera.position.copy(controlsTargetRef.current).add(dir.multiplyScalar(next));
          cameraDirty = true;
        }
        lastPinchDist = d;
        return;
      }
      if (isBoxDragging) {
        setMarqueeCurrent({ x: e.clientX, y: e.clientY });
        return;
      }

      if (!isDragging) return;
      const deltaX = e.clientX - prevMouse.x;
      const deltaY = e.clientY - prevMouse.y;

      if (dragButton === 0) {
        const offset = camera.position.clone().sub(controlsTargetRef.current);
        const spherical = new THREE.Spherical().setFromVector3(offset);

        spherical.theta -= deltaX * 0.008;
        spherical.phi -= deltaY * 0.008;
        spherical.phi = THREE.MathUtils.clamp(spherical.phi, 0.05, Math.PI - 0.05);

        offset.setFromSpherical(spherical);
        camera.position.copy(controlsTargetRef.current).add(offset);
        camera.lookAt(controlsTargetRef.current);
        cameraDirty = true;
      } else if (dragButton === 2 || e.shiftKey) {
        const panSpeed = 0.02;
        const right = new THREE.Vector3().crossVectors(camera.up, camera.position.clone().sub(controlsTargetRef.current)).normalize();
        const up = camera.up.clone();

        const pan = right.multiplyScalar(-deltaX * panSpeed).add(up.multiplyScalar(deltaY * panSpeed));
        controlsTargetRef.current.add(pan);
        camera.position.add(pan);
        cameraDirty = true;
      }

      prevMouse = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) { lastPinchDist = 0; }
      if (pinchMoved && e.pointerType === 'touch') {
        pinchMoved = false;
        isDragging = false;
        if (pointers.size === 0) { isBoxDragging = false; setIsMarqueeDragging(false); }
        return;
      }
      if (isBoxDragging && dom) {
        isBoxDragging = false;
        setIsMarqueeDragging(false);

        const rect = dom.getBoundingClientRect();
        const x1 = Math.min(boxStart.x, e.clientX) - rect.left;
        const x2 = Math.max(boxStart.x, e.clientX) - rect.left;
        const y1 = Math.min(boxStart.y, e.clientY) - rect.top;
        const y2 = Math.max(boxStart.y, e.clientY) - rect.top;

        if (Math.abs(x2 - x1) > 6 && Math.abs(y2 - y1) > 6) {
          const hitAtomIds: string[] = [];
          const hitCompIds: string[] = [];

          atoms.forEach(a => {
            const v = new THREE.Vector3(a.posX, a.posY, a.posZ);
            v.project(camera);
            const px = ((v.x + 1) * rect.width) / 2;
            const py = ((-v.y + 1) * rect.height) / 2;
            if (px >= x1 && px <= x2 && py >= y1 && py <= y2) {
              hitAtomIds.push(a.id);
            }
          });

          compounds.forEach(c => {
            const v = new THREE.Vector3(c.posX, c.posY, c.posZ);
            v.project(camera);
            const px = ((v.x + 1) * rect.width) / 2;
            const py = ((-v.y + 1) * rect.height) / 2;
            if (px >= x1 && px <= x2 && py >= y1 && py <= y2) {
              hitCompIds.push(c.id);
            }
          });

          if (e.shiftKey) {
            setSelectedAtomIds(prev => Array.from(new Set([...prev, ...hitAtomIds])));
            setSelectedCompoundIds(prev => Array.from(new Set([...prev, ...hitCompIds])));
          } else {
            setSelectedAtomIds(hitAtomIds);
            setSelectedCompoundIds(hitCompIds);
            if (hitAtomIds.length > 0) setSelectedAtomId(hitAtomIds[0]);
          }
        }
        return;
      }

      isDragging = false;

      const dx = Math.abs(e.clientX - pointerStart.current.x);
      const dy = Math.abs(e.clientY - pointerStart.current.y);

      if (dx < 6 && dy < 6 && dom) {
        const rect = dom.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(scene.children, true);

        let hitAnyObject = false;
        for (const hit of intersects) {
          let currentObj: THREE.Object3D | null = hit.object;
          while (currentObj) {
            if (currentObj.userData && currentObj.userData.atomId) {
              const aId = currentObj.userData.atomId;
              if (e.shiftKey) {
                setSelectedAtomIds(prev => prev.includes(aId) ? prev.filter(x => x !== aId) : [...prev, aId]);
              } else {
                setSelectedAtomIds([aId]);
                setSelectedCompoundIds([]);
              }
              setSelectedAtomId(aId);
              hitAnyObject = true;
              return;
            }
            if (currentObj.userData && currentObj.userData.compoundId) {
              const cId = currentObj.userData.compoundId;
              if (e.shiftKey) {
                setSelectedCompoundIds(prev => prev.includes(cId) ? prev.filter(x => x !== cId) : [...prev, cId]);
              } else {
                setSelectedCompoundIds([cId]);
                setSelectedAtomIds([]);
              }
              hitAnyObject = true;
              return;
            }
            currentObj = currentObj.parent;
          }
        }

        // If user clicked empty space with no atom/compound hit, clear selection
        if (!hitAnyObject) {
          setSelectedAtomIds([]);
          setSelectedCompoundIds([]);
          setSelectedAtomId('');
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = e.deltaY * 0.03;
      const dir = camera.position.clone().sub(controlsTargetRef.current).normalize();
      const currentDist = camera.position.distanceTo(controlsTargetRef.current);
      const newDist = THREE.MathUtils.clamp(currentDist + zoomFactor, 6, 200);

      camera.position.copy(controlsTargetRef.current).add(dir.multiplyScalar(newDist));
      cameraDirty = true;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('wheel', onWheel, { passive: false });

    // Animation & Physics Loop
    let animId: number;
    let renderedOnce = false;
    let cameraDirty = true;
    let lastTime = performance.now();
    const tmpPos = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();

    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Do no work at all while the tab is in the background or off screen.
      if (!pageVisible.current || !inViewRef.current) return;
      // timing stored at end

      const now = performance.now();
      let dt = (now - lastTime) / 1000;
      lastTime = now;
      if (dt < 0) dt = 0;
      if (dt > 0.05) dt = 0.05;

      if (!liveRef.current.isPaused) {
        // Rotate nuclei & orbit electrons
        sceneAtoms.forEach(aObj => {
          aObj.nucleusGroup.rotation.y += 0.3 * dt * liveRef.current.animSpeed;
          aObj.nucleusGroup.rotation.x += 0.12 * dt * liveRef.current.animSpeed;

          if (atoms.length === 1) {
            aObj.localElectrons.forEach(eObj => {
              eObj.angle += eObj.speed * 60 * dt * liveRef.current.animSpeed;
              tmpPos.set(Math.cos(eObj.angle) * eObj.radius, 0, Math.sin(eObj.angle) * eObj.radius);
              tmpEuler.set(eObj.tiltX, 0, eObj.tiltZ);
              tmpPos.applyEuler(tmpEuler);
              eObj.mesh.position.copy(tmpPos);
            });
          }
        });

        // SLOW, DELIBERATE, CLEAR ELECTRON FLOW TIME SPEED
        const slowTime = Date.now() * 0.0004 * liveRef.current.animSpeed;

        if (atoms.length > 1) {
          // Update Bond Visualizations & Electron Flow between all pairs
          for (let i = 0; i < atoms.length; i++) {
            for (let j = i + 1; j < atoms.length; j++) {
              if (sceneAtoms[i] && sceneAtoms[j]) {
                const curP1 = sceneAtoms[i].atomGroup.position;
                const curP2 = sceneAtoms[j].atomGroup.position;
                const midX = (curP1.x + curP2.x) * 0.5;
                const midY = (curP1.y + curP2.y) * 0.5;
                const midZ = (curP1.z + curP2.z) * 0.5;

                const cached = bondPairs[i * atoms.length + j] ?? bondPairs.find(bp => bp.i === i && bp.j === j);
                // Animate Ionic Electron Transfer Flow
                const transferGroup = cached?.transfer ?? null;
                if (transferGroup) {
                  const q1 = atoms[i].protons - atoms[i].electrons;
                  const q2 = atoms[j].protons - atoms[j].electrons;
                  const donor = q1 < q2 ? curP1 : curP2;
                  const acceptor = q1 < q2 ? curP2 : curP1;

                  transferGroup.children.forEach((child, idx) => {
                    const progress = (slowTime * 0.4 + idx / transferGroup.children.length) % 1.0;
                    child.position.set(
                      donor.x + (acceptor.x - donor.x) * progress,
                      donor.y + (acceptor.y - donor.y) * progress,
                      donor.z + (acceptor.z - donor.z) * progress
                    );
                  });
                }

                // Animate Covalent Shared Electron Pair
                const covalentGroup = cached?.covalent ?? null;
                if (covalentGroup && covalentGroup.children.length >= 2) {
                  const orbitR = 1.3;
                  const angle = slowTime * 1.5;
                  covalentGroup.children[0].position.set(midX + Math.cos(angle) * orbitR, midY + Math.sin(angle) * orbitR, midZ);
                  covalentGroup.children[1].position.set(midX - Math.cos(angle) * orbitR, midY - Math.sin(angle) * orbitR, midZ);
                }

                // Update Dashed Bond Line
                const bondLine = cached?.line ?? null;
                if (bondLine && bondLine.geometry) {
                  const attr = bondLine.geometry.getAttribute('position') as THREE.BufferAttribute | null;
                  if (attr && attr.count >= 2) {
                    attr.setXYZ(0, curP1.x, curP1.y, curP1.z);
                    attr.setXYZ(1, curP2.x, curP2.y, curP2.z);
                    attr.needsUpdate = true;
                    if (!cached!.dists || Math.abs(cached!.dists[0]-curP1.x)>0.001 || Math.abs(cached!.dists[1]-curP1.y)>0.001 || Math.abs(cached!.dists[2]-curP1.z)>0.001 || Math.abs(cached!.dists[3]-curP2.x)>0.001 || Math.abs(cached!.dists[4]-curP2.y)>0.001 || Math.abs(cached!.dists[5]-curP2.z)>0.001) {
                      bondLine.computeLineDistances();
                      cached!.dists = [curP1.x,curP1.y,curP1.z,curP2.x,curP2.y,curP2.z];
                    }
                  }
                }
              }
            }
          }

          // Pair-wise N-Body Inter-Atomic Physics Simulation
          if (liveRef.current.isPhysicsSimulating) {
            for (let i = 0; i < atoms.length; i++) {
              for (let j = i + 1; j < atoms.length; j++) {
                if (sceneAtoms[i] && sceneAtoms[j]) {
                  const g1 = sceneAtoms[i].atomGroup;
                  const g2 = sceneAtoms[j].atomGroup;
                  let dx = g2.position.x - g1.position.x;
                  let dy = g2.position.y - g1.position.y;
                  let dz = g2.position.z - g1.position.z;
                  const curDist = Math.max(0.2, Math.sqrt(dx * dx + dy * dy + dz * dz));
                  dx /= curDist; dy /= curDist; dz /= curDist;

                  const q1 = atoms[i].protons - atoms[i].electrons;
                  const q2 = atoms[j].protons - atoms[j].electrons;
                  const fCoulomb = (q1 * q2 * 12.0) / (curDist * curDist);
                  
                  const r1 = 3.8 + (getFullElectronShells(atoms[i].electrons).length - 1) * 2.2;
                  const r2 = 3.8 + (getFullElectronShells(atoms[j].electrons).length - 1) * 2.2;
                  const targetR = (r1 + r2) * 0.75;

                  const fSpring = (curDist - targetR) * 0.2;
                  const netForceMag = fCoulomb - fSpring;
                  const shiftStep = THREE.MathUtils.clamp(netForceMag * 0.03 * 60 * dt * liveRef.current.animSpeed, -0.3, 0.3);

                  if (Math.abs(shiftStep) > 0.001) {
                    g2.position.x += dx * shiftStep;
                    g2.position.y += dy * shiftStep;
                    g2.position.z += dz * shiftStep;
                  }
                }
              }
            }
          }
        }
      }

      const live = liveRef.current;
      const mustRender = !live.isPaused || !renderedOnce || cameraDirty;
      if (mustRender) cameraDirty = false;
      if (mustRender) {
        renderedOnce = true;
        renderer.render(scene, camera);
      }
    };

    animate();

    const pinCanvasSize = () => {
      const el = renderer.domElement;
      el.style.width = '100%';
      el.style.height = '100%';
      el.style.display = 'block';
    };
    pinCanvasSize();
    const handleResize = () => {
      if (!mountRef.current) return;
      const nw = mountRef.current.clientWidth;
      const nh = mountRef.current.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 1024 ? 1 : 1.25));
      renderer.setSize(nw, nh);
      pinCanvasSize();
    };

    window.addEventListener('resize', handleResize);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : undefined;
    if (resizeObserver && mountRef.current) resizeObserver.observe(mountRef.current);
    const intersectionObserver = typeof IntersectionObserver !== 'undefined' && mountRef.current
      ? new IntersectionObserver((entries) => { inViewRef.current = entries.some((e) => e.isIntersecting); })
      : undefined;
    if (intersectionObserver && mountRef.current) intersectionObserver.observe(mountRef.current);

    return () => {
      cancelAnimationFrame(animId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleResize);
      if (typeof resizeObserver !== 'undefined') resizeObserver.disconnect();
      if (typeof intersectionObserver !== 'undefined') intersectionObserver.disconnect();
      // No context release here: this cleanup also runs when only the scene
      // content changes. The unmount-only effect above drops the context.
    };
  }, [
    atoms, compounds, selectedAtomId, selectedAtomIds, selectedCompoundIds, modelType, theme
  ]);

  // Filter elements for the modal picker
  const filteredElements = Object.values(ALL_ELEMENTS_118).filter(el => {
    const matchesQuery = 
      el.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      el.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      el.z.toString() === searchQuery.trim();

    const matchesCategory = selectedCategoryFilter === 'All' || el.category === selectedCategoryFilter;
    return matchesQuery && matchesCategory;
  });

  const categories = ['All', 'Reactive Nonmetal', 'Noble Gas', 'Alkali Metal', 'Alkaline Earth Metal', 'Metalloid', 'Transition Metal', 'Post-Transition Metal', 'Lanthanide', 'Actinide'];

  // Grid Coordinate Calculator for Authentic 18-Column Periodic Table
  const getGridPosition = (el: ElementData) => {
    const { z, period, group } = el;

    // Lanthanides (57 to 71)
    if (z >= 57 && z <= 71) {
      return { gridRow: 9, gridColumn: z - 57 + 3 };
    }
    // Actinides (89 to 103)
    if (z >= 89 && z <= 103) {
      return { gridRow: 10, gridColumn: z - 89 + 3 };
    }

    return { gridRow: period, gridColumn: group };
  };

  return (
    <div className="pg-root fixed inset-0 z-50 bg-[#030712] text-slate-100 flex flex-col lg:flex-row overflow-hidden font-sans select-none">
      {isBooting && (
        <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-slate-950/85 backdrop-blur-sm pg-boot">
          <div className="pg-spinner" aria-hidden="true" />
          <div className="text-cyan-200 text-sm font-semibold tracking-wide">Loading playground</div>
          <div className="text-slate-400 text-xs">Preparing 3D scene…</div>
        </div>
      )}
      
      {/* TOP-LEFT BRAND & APPS BAR */}
      <div className="absolute top-3 left-3 sm:top-5 sm:left-6 z-20 flex flex-wrap items-center gap-2 sm:gap-3 bg-slate-900/80 backdrop-blur-2xl border border-white/10 p-2 sm:p-2.5 sm:pr-5 rounded-2xl shadow-2xl max-w-[calc(100%-1.5rem)]">
        <button
          onClick={onClose}
          className="p-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 rounded-xl transition-all border border-cyan-500/40 hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-2 group"
          title="Return to Dashboard"
        >
          <ArrowLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-black text-white text-xs shadow-md shadow-cyan-500/30">
              IS
            </div>
            <span className="font-bold text-xs text-white hidden sm:inline">Exit Playground</span>
          </div>
        </button>

        <div className="h-6 w-px bg-white/10 hidden sm:block" />

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Atom className="w-6 h-6 text-cyan-400 animate-spin" style={{ animationDuration: '10s' }} />
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-white flex items-center gap-2">
              Atomic Playground 3D
              <span className="text-[10px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded-full uppercase">
                Z = 1 to 118
              </span>
            </h1>
            <p className="text-[11px] text-slate-400 hidden sm:block">Interactive 3D Subatomic Physics & Molecular Interactions</p>
          </div>
        </div>
      </div>

      {/* TOP-RIGHT CONTROLS FOR MULTI-ATOM & PERIODIC TABLE SEARCH */}
      <div className="absolute top-20 left-3 right-3 sm:top-5 sm:right-6 sm:left-[230px] z-20 flex items-center gap-2 bg-slate-900/80 backdrop-blur-2xl border border-white/10 p-2 rounded-2xl shadow-2xl overflow-x-auto atomic-topbar">
        {onSwitchPlayground && (
          <button
            type="button"
            onClick={() => onSwitchPlayground('physics')}
            className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs transition-all cursor-pointer"
          >
            Physics Lab
          </button>
        )}
        {/* Box Drag Select Toggle */}
        <button
          onClick={() => setIsBoxSelectMode(!isBoxSelectMode)}
          className={cn(
            "px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer border",
            isBoxSelectMode
              ? "bg-cyan-500 text-slate-950 border-cyan-400 font-black shadow-lg shadow-cyan-500/30"
              : "bg-slate-800/80 text-slate-200 hover:bg-slate-700/80 border-white/10"
          )}
          title="Click and Drag on 3D Space to Box Select Multiple Atoms"
        >
          <MousePointer className="w-4 h-4" />
          <span>{isBoxSelectMode ? 'Box Select [Active]' : 'Box Select Drag'}</span>
        </button>

        <button
          onClick={() => setIsPeriodicModalOpen(true)}
          className="px-3 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
        >
          <Grid className="w-4 h-4" />
          <span>Full Periodic Table (1-118)</span>
        </button>

        <button
          onClick={() => handleAddAtom(1)}
          className="px-3 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
          title="Add another atom to the space (Up to 15)"
        >
          <Plus className="w-4 h-4" />
          <span>Add Atom ({atoms.length}/15)</span>
        </button>

        {(selectedAtomIds.length + selectedCompoundIds.length >= 2) && (
          <button
            onClick={handleGroupSelected}
            className="px-3 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white rounded-xl font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
            title="Combine selected atoms/compounds into a single compound ball (e.g. 2H + O -> H2O)"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Group ({selectedAtomIds.length + selectedCompoundIds.length})</span>
          </button>
        )}

        {selectedCompoundIds.length > 0 && (
          <button
            onClick={handleUngroupSelected}
            className="px-3 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            title="Bifurcate selected compound back into constituent elements"
          >
            <ZapOff className="w-4 h-4" />
            <span>Ungroup ({selectedCompoundIds.length})</span>
          </button>
        )}

        {(selectedAtomIds.length > 0 || selectedCompoundIds.length > 0) && (
          <button
            onClick={handleCopySelected}
            className="pg-icon-btn p-2 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-300 rounded-xl transition-all cursor-pointer"
            title="Copy / Duplicate Selected Items Together"
          >
            <Copy className="w-4 h-4" />
          </button>
        )}

        {(selectedAtomIds.length > 0 || selectedCompoundIds.length > 0) && (
          <button
            onClick={handleDeleteSelected}
            className="pg-icon-btn p-2 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 rounded-xl transition-all cursor-pointer"
            title="Delete Selected Items"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={handleRecenterCamera}
          className="pg-icon-btn p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/10 transition-all cursor-pointer"
          title="Recenter & Auto-Fit Camera"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>

      {showHint && selectedAtomIds.length === 0 && selectedCompoundIds.length === 0 && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-20 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 z-40 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-white/15 bg-slate-950/90 backdrop-blur-2xl p-4 shadow-2xl pointer-events-none">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-white">How to use this playground</p>
            <button type="button" aria-label="Dismiss hint" onClick={dismissHint} className="pg-icon-btn shrink-0 rounded-lg bg-white/10 border border-white/15 text-white pointer-events-auto">
              <X className="w-5 h-5" />
            </button>
          </div>
          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
            <li><strong className="text-cyan-300">Drag</strong> with one finger to orbit. Tap an atom to select it.</li>
            <li><strong className="text-cyan-300">Pinch</strong> with two fingers to zoom.</li>
            <li>Tap <strong className="text-cyan-300">Controls</strong> (bottom right) for atoms, models and settings.</li>
          </ul>
          <button type="button" onClick={dismissHint} className="mt-3 w-full rounded-xl bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 pointer-events-auto">Got it</button>
        </div>
      )}

      {/* MAIN 3D VIEWPORT CANVAS */}
      <div className="pg-canvas-layer relative flex-1 h-full min-h-0 cursor-grab active:cursor-grabbing">
        <div ref={mountRef} className="w-full h-full touch-none" />

        {/* Drag Marquee Box Selection Overlay */}
        {isMarqueeDragging && marqueeStart && marqueeCurrent && (
          <div
            className="absolute border-2 border-cyan-400 bg-cyan-500/20 backdrop-blur-[1px] pointer-events-none z-30 rounded-lg shadow-lg"
            style={{
              left: Math.min(marqueeStart.x, marqueeCurrent.x),
              top: Math.min(marqueeStart.y, marqueeCurrent.y),
              width: Math.abs(marqueeCurrent.x - marqueeStart.x),
              height: Math.abs(marqueeCurrent.y - marqueeStart.y)
            }}
          >
            <div className="absolute -top-6 left-1 bg-cyan-500 text-slate-950 font-mono font-black text-[10px] px-2 py-0.5 rounded shadow">
              Drag Box Select Active
            </div>
          </div>
        )}

        {/* INTER-ATOMIC INTERACTION READOUT BANNER (WHEN 2+ ATOMS ACTIVE) */}
        {(atoms.length > 1 || compounds.length > 0) && (
          <div className="absolute top-28 sm:top-28 left-1/2 -translate-x-1/2 z-10 bg-slate-950/90 backdrop-blur-2xl border border-cyan-500/40 px-4 sm:px-6 py-3 rounded-2xl shadow-2xl flex flex-wrap items-center gap-4 sm:gap-6 text-xs font-mono max-w-[calc(100%-2rem)]">
            <div>
              <span className="block text-[10px] text-slate-400 uppercase">Active Playground State</span>
              <span className="text-sm font-bold text-cyan-300">{atoms.length} Atoms &bull; {compounds.length} Compounds</span>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div>
              <span className="block text-[10px] text-slate-400 uppercase">Bonding Mode</span>
              <span className="text-sm font-bold text-emerald-400">Simplified CPK Spheres & Electron Flow</span>
            </div>

            <div className="h-6 w-px bg-white/10" />

            {/* Physics Simulation Toggle */}
            <button
              onClick={() => setIsPhysicsSimulating(!isPhysicsSimulating)}
              className={cn(
                "px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border",
                isPhysicsSimulating
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                  : "bg-white/10 border-white/10 text-slate-300 hover:text-white"
              )}
            >
              <Zap className={cn("w-3.5 h-3.5", isPhysicsSimulating && "animate-bounce text-emerald-400")} />
              <span>{isPhysicsSimulating ? 'Forces Active' : 'Physics Frozen'}</span>
            </button>
          </div>
        )}

        {/* MULTI-ITEM SELECTION BAR */}
        {(selectedAtomIds.length > 0 || selectedCompoundIds.length > 0) && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 bg-slate-950/90 backdrop-blur-2xl border border-cyan-500/50 px-3 sm:px-5 py-2.5 rounded-2xl shadow-2xl flex flex-wrap items-center justify-center gap-2 sm:gap-3 max-w-[calc(100%-2rem)]">
            <div className="w-full text-center text-xs font-mono font-bold text-cyan-300">
              Selected: {selectedAtomIds.length} Atom(s), {selectedCompoundIds.length} Compound(s)
            </div>

            <div className="h-5 w-px bg-white/10" />

            {(selectedAtomIds.length + selectedCompoundIds.length >= 2) && (
              <button
                onClick={handleGroupSelected}
                className="px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Group into Compound Ball</span>
              </button>
            )}

            {selectedCompoundIds.length > 0 && (
              <button
                onClick={handleUngroupSelected}
                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <ZapOff className="w-4 h-4" />
                <span>Ungroup Compounds</span>
              </button>
            )}

            <button
              onClick={handleCopySelected}
              className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-300 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Copy className="w-4 h-4" />
              <span>Copy Selected</span>
            </button>

            <button
              onClick={handleDeselectAll}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
              title="Deselect All Items (Esc)"
            >
              <XCircle className="w-4 h-4" />
              <span>Deselect</span>
            </button>

            <button
              onClick={handleDeleteSelected}
              className="p-1.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 rounded-xl transition-all cursor-pointer"
              title="Delete Selected"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Floating Canvas Navigation Hints */}
        <div className="absolute bottom-4 left-3 right-3 lg:right-auto z-10 flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-slate-950/80 backdrop-blur-xl border border-white/10 px-4 py-2.5 rounded-2xl text-xs text-slate-300 shadow-xl lg:max-w-[620px] overflow-x-auto atomic-bottombar">
          <div className="flex items-center gap-1.5 text-cyan-400 font-mono font-bold">
            <MousePointer className="w-4 h-4" />
            <span>Click 3D Atom to Select</span>
          </div>
          <div className="h-4 w-px bg-white/10 mx-1" />
          <span className="text-amber-300 font-bold hidden sm:inline">• Space: Toggle Box Select</span>
          <span className="hidden md:inline">• Click Empty / Esc: Deselect</span>
          <span>• Drag: Orbit</span>
          <span className="hidden sm:inline">• Shift / Right-drag: Pan</span>
          <span>• Scroll: Zoom</span>
          
          <div className="h-4 w-px bg-white/10 mx-1" />

          <button
            onClick={() => setIsPaused(!isPaused)}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 cursor-pointer"
          >
            {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </div>

      {/* RIGHT SIDEBAR: INTERACTIVE CONTROLS & QUANTUM METRICS */}
      {/* Phone: bottom sheet that slides up with one tap. Desktop: static column. */}
      {isCompact && (
        <button
          type="button"
          aria-label={isPanelOpen ? 'Close controls panel' : 'Open controls panel'}
          onClick={() => setIsPanelOpen((v) => !v)}
          className="lg:hidden fixed z-50 flex items-center gap-2 px-4 py-3 rounded-full bg-cyan-500/90 text-slate-950 font-bold text-sm shadow-2xl border border-cyan-300/60"
          style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))', right: 'calc(0.75rem + env(safe-area-inset-right))' }}
        >
          <Sliders className="w-5 h-5" />
          <span>{isPanelOpen ? 'Close' : 'Controls'}</span>
        </button>
      )}
      <div
        className={cn(
          'atomic-sheet w-full lg:w-[440px] bg-slate-950/95 backdrop-blur-3xl border-l border-white/10 p-5 lg:p-6 lg:pt-28 overflow-y-auto space-y-6 shrink-0 shadow-2xl',
          isPanelOpen && 'atomic-sheet-open'
        )}
        aria-hidden={isCompact && !isPanelOpen}
      >
        <div className="lg:hidden flex items-center justify-between pb-2">
          <span className="flex items-center gap-2 text-sm font-bold text-white"><Sliders className="w-5 h-5 text-cyan-400" /> Controls</span>
          <button type="button" aria-label="Close controls panel" onClick={() => setIsPanelOpen(false)} className="pg-icon-btn rounded-xl bg-white/10 border border-white/15 text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        {/* ACTIVE SELECTION TABS FOR COMPOUNDS & ATOMS */}
        {(compounds.length > 0 || atoms.length > 1) && (
          <div className="space-y-3">
            {compounds.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-purple-400" />
                  Grouped Compounds ({compounds.length})
                </label>
                <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-900 border border-purple-500/30 rounded-2xl max-h-32 overflow-y-auto">
                  {compounds.map((c) => {
                    const isSel = selectedCompoundIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          setSelectedCompoundIds([c.id]);
                          setSelectedAtomIds([]);
                        }}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border",
                          isSel
                            ? "bg-purple-600 border-purple-400 text-white shadow-md shadow-purple-500/30"
                            : "bg-slate-950 border-white/5 text-slate-300 hover:text-white"
                        )}
                      >
                        <span>{c.formula || c.name}</span>
                        <span className="text-[10px] text-purple-300 font-mono">({c.atoms.length}a)</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {atoms.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Atom className="w-3 h-3 text-cyan-400" />
                  Free Individual Atoms ({atoms.length})
                </label>
                <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-900 border border-cyan-500/30 rounded-2xl max-h-32 overflow-y-auto">
                  {atoms.map((a, idx) => {
                    const el = ALL_ELEMENTS_118[a.protons] || { symbol: 'El', name: 'Element' };
                    const isSel = a.id === selectedAtomId && selectedCompoundIds.length === 0;

                    return (
                      <button
                        key={a.id}
                        onClick={() => {
                          setSelectedAtomId(a.id);
                          setSelectedAtomIds([a.id]);
                          setSelectedCompoundIds([]);
                        }}
                        className={cn(
                          "px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border",
                          isSel
                            ? "bg-cyan-500 border-cyan-400 text-slate-950 shadow-md shadow-cyan-500/30"
                            : "bg-slate-950 border-white/5 text-slate-300 hover:text-white"
                        )}
                      >
                        <span>#{idx + 1}: {el.symbol}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* IF A COMPOUND IS SELECTED, RENDER COMPOUND INFORMATION */}
        {selectedCompoundIds.length > 0 && activeCompound ? (
          <>
            {/* COMPOUND IDENTITY CARD */}
            <div className="relative p-5 rounded-3xl bg-gradient-to-br from-purple-950/80 via-slate-900 to-indigo-950/80 border border-purple-500/40 shadow-2xl overflow-hidden group">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono font-bold tracking-widest text-purple-300 uppercase bg-purple-500/20 border border-purple-500/40 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      COMPOUND MOLECULE &bull; {activeCompound.atoms.length} CONSTITUENT ATOMS
                    </span>
                  </div>
                  <h2 className="text-3xl font-black text-white tracking-tight flex items-baseline gap-2">
                    {activeCompoundMetrics?.name || activeCompound.name}
                    <span className="text-sm font-mono text-purple-300 font-normal">({activeCompoundMetrics?.formula || activeCompound.formula})</span>
                  </h2>
                  <p className="text-xs text-slate-400">Chemical Compound / Molecular Assembly</p>
                </div>

                {/* Compound Orb Badge */}
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 p-0.5 shadow-lg shadow-purple-500/30 shrink-0">
                  <div className="w-full h-full bg-slate-950 rounded-[14px] flex flex-col items-center justify-center p-1">
                    <span className="text-lg font-black text-amber-300 tracking-tighter leading-none">{activeCompoundMetrics?.formula || activeCompound.formula}</span>
                    <span className="text-[8px] text-purple-300 font-mono mt-1 text-center">{activeCompoundMetrics?.exactMolarMass} g/mol</span>
                  </div>
                </div>
              </div>

              {/* COMPOUND STATS GRID */}
              <div className="space-y-3 pt-3 border-t border-white/10">
                <div className="grid grid-cols-2 gap-2 text-center text-xs font-mono">
                  <div className="p-2.5 rounded-2xl bg-purple-950/40 border border-purple-500/30">
                    <span className="block text-[10px] text-purple-300 uppercase font-bold">Standard Molar Mass</span>
                    <span className="font-extrabold text-white text-base">{activeCompoundMetrics?.exactMolarMass} <span className="text-xs text-purple-300 font-normal">g/mol</span></span>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                    <span className="block text-[10px] text-slate-400 uppercase">Mass Number (Nucleons)</span>
                    <span className="font-bold text-white text-base">{activeCompoundMetrics?.massNumber} <span className="text-xs text-slate-400 font-normal">u</span></span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center text-xs font-mono">
                  <div className="p-2 rounded-xl bg-cyan-950/40 border border-cyan-500/30">
                    <span className="block text-[9px] text-cyan-300 uppercase font-bold">Protons (p⁺)</span>
                    <span className="font-bold text-cyan-200">{activeCompoundMetrics?.totalProtons}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 border border-white/10">
                    <span className="block text-[9px] text-slate-400 uppercase font-bold">Neutrons (n⁰)</span>
                    <span className="font-bold text-slate-200">{activeCompoundMetrics?.totalNeutrons}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-purple-950/40 border border-purple-500/30">
                    <span className="block text-[9px] text-purple-300 uppercase font-bold">Electrons (e⁻)</span>
                    <span className="font-bold text-purple-200">{activeCompoundMetrics?.totalElectrons}</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-900 border border-white/10">
                    <span className="block text-[9px] text-slate-400 uppercase font-bold">Net Charge</span>
                    <span className={cn("font-bold", (activeCompoundMetrics?.netCharge || 0) === 0 ? "text-emerald-400" : (activeCompoundMetrics?.netCharge || 0) > 0 ? "text-amber-400" : "text-cyan-400")}>
                      {(activeCompoundMetrics?.netCharge || 0) > 0 ? `+${activeCompoundMetrics?.netCharge}` : activeCompoundMetrics?.netCharge}
                    </span>
                  </div>
                </div>

                {/* Constituent Element Composition Breakdown */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <span className="text-[10px] font-mono font-bold text-purple-300 uppercase tracking-wider block">
                    Elemental Composition & Mass Fraction:
                  </span>
                  <div className="space-y-2">
                    {activeCompoundMetrics?.elements.map((el, idx) => (
                      <div key={idx} className="p-2.5 rounded-2xl bg-slate-900/80 border border-purple-500/20 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/40 text-purple-300 font-bold font-mono">
                              {el.count} × {el.symbol}
                            </span>
                            <span className="text-white font-bold">{el.name}</span>
                          </div>
                          <div className="text-right font-mono text-xs">
                            <span className="text-purple-300 font-bold">{el.massPercent}%</span>
                            <span className="text-slate-400 text-[10px] block">({el.elementTotalMass} g/mol)</span>
                          </div>
                        </div>

                        {/* Progress bar showing mass percentage */}
                        <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-white/5">
                          <div 
                            className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, el.massPercent))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* COMPOUND POSITION CONTROLS IN 3D SPACE */}
            <div className="p-5 rounded-3xl bg-slate-900/60 border border-white/10 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="text-xs font-mono font-bold text-purple-400 uppercase tracking-wider flex items-center gap-2">
                  <Move className="w-3.5 h-3.5" />
                  Compound Spatial Coordinates
                </h3>
                <button
                  onClick={() => {
                    setCompounds(prev => prev.map(c => c.id === activeCompound.id ? { ...c, posX: 0, posY: 0, posZ: 0 } : c));
                  }}
                  className="text-[11px] text-purple-400 hover:underline cursor-pointer"
                >
                  Reset Pos
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <span className="block text-[10px] text-slate-400 font-mono uppercase mb-1">X Axis</span>
                  <input
                    type="number"
                    step="0.5"
                    value={activeCompound.posX}
                    onChange={e => {
                      const val = parseFloat(e.target.value) || 0;
                      setCompounds(prev => prev.map(c => c.id === activeCompound.id ? { ...c, posX: val } : c));
                    }}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-center font-mono text-purple-300"
                  />
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400 font-mono uppercase mb-1">Y Axis</span>
                  <input
                    type="number"
                    step="0.5"
                    value={activeCompound.posY}
                    onChange={e => {
                      const val = parseFloat(e.target.value) || 0;
                      setCompounds(prev => prev.map(c => c.id === activeCompound.id ? { ...c, posY: val } : c));
                    }}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-center font-mono text-purple-300"
                  />
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400 font-mono uppercase mb-1">Z Axis</span>
                  <input
                    type="number"
                    step="0.5"
                    value={activeCompound.posZ}
                    onChange={e => {
                      const val = parseFloat(e.target.value) || 0;
                      setCompounds(prev => prev.map(c => c.id === activeCompound.id ? { ...c, posZ: val } : c));
                    }}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-center font-mono text-purple-300"
                  />
                </div>
              </div>
            </div>

            {/* COMPOUND QUICK ACTIONS */}
            <div className="p-5 rounded-3xl bg-slate-900/60 border border-white/10 space-y-3">
              <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
                Compound Management Actions
              </h3>

              <button
                onClick={handleUngroupSelected}
                className="w-full py-2.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold text-xs rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
              >
                <ZapOff className="w-4 h-4" />
                <span>Ungroup Compound Back Into Free Atoms</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleCopySelected}
                  className="py-2.5 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-300 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>Duplicate</span>
                </button>

                <button
                  onClick={handleDeleteSelected}
                  className="py-2.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* ELEMENT IDENTITY CARD */}
        <div className="relative p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 border border-cyan-500/30 shadow-xl overflow-hidden group">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono font-bold tracking-widest text-cyan-400 uppercase bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 rounded-md">
                  Z = {activeAtom.protons} &bull; Period {currentElement.period} &bull; Group {currentElement.group}
                </span>
              </div>
              <h2 className="text-3xl font-black text-white tracking-tight flex items-baseline gap-2">
                {currentElement.name}
                <span className="text-sm font-mono text-slate-400 font-normal">({currentElement.symbol})</span>
              </h2>
              <p className="text-xs text-slate-400">{currentElement.category}</p>
            </div>

            {/* Periodic Square Box */}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 p-0.5 shadow-lg shadow-cyan-500/30 shrink-0">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex flex-col items-center justify-center p-1">
                <span className="text-[10px] text-cyan-400 font-mono font-bold">{activeAtom.protons}</span>
                <span className="text-2xl font-black text-white tracking-tighter leading-none">{currentElement.symbol}</span>
                <span className="text-[8px] text-slate-400 font-mono">{massNumber}</span>
              </div>
            </div>
          </div>

          {/* ISOTOPE STABILITY BADGES */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn(
                "flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold tracking-wider border shadow-sm uppercase",
                isStable 
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/20 border-rose-500/40 text-rose-300 animate-pulse"
              )}>
                {isStable ? <ShieldCheck className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {stabilityText}
              </span>

              <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold bg-white/5 border border-white/10 text-cyan-300">
                {ionStatus}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono pt-2">
              <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="block text-[10px] text-slate-400 uppercase">Mass (A)</span>
                <span className="font-bold text-white text-sm">{massNumber} u</span>
              </div>
              <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="block text-[10px] text-slate-400 uppercase">Charge (q)</span>
                <span className={cn("font-bold text-sm", netCharge === 0 ? "text-emerald-400" : netCharge > 0 ? "text-amber-400" : "text-cyan-400")}>
                  {netCharge > 0 ? `+${netCharge}` : netCharge}
                </span>
              </div>
              <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                <span className="block text-[10px] text-slate-400 uppercase">N / Z Ratio</span>
                <span className="font-bold text-cyan-300 text-sm">{ratioNZ.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* INTERATOMIC INTERACTION PRESETS (WHEN 2+ ATOMS ACTIVE) */}
        {atoms.length > 1 && (
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-white/10 space-y-3">
            <h3 className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-3 h-3 text-cyan-400" />
              Intermolecular Physics Presets
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => applyInteractionPreset('H2')}
                className="p-2 bg-white/5 hover:bg-white/10 text-xs font-bold rounded-xl border border-white/10 text-slate-200 transition-all text-left cursor-pointer"
              >
                <span className="block text-cyan-300">H₂ Covalent Bond</span>
                <span className="text-[9px] text-slate-400 font-normal">2 Hydrogen sharing electrons</span>
              </button>

              <button
                onClick={() => applyInteractionPreset('NaCl')}
                className="p-2 bg-white/5 hover:bg-white/10 text-xs font-bold rounded-xl border border-white/10 text-slate-200 transition-all text-left cursor-pointer"
              >
                <span className="block text-emerald-300">NaCl Ionic Bond</span>
                <span className="text-[9px] text-slate-400 font-normal">Na⁺ and Cl⁻ electrostatic attraction</span>
              </button>

              <button
                onClick={() => applyInteractionPreset('H2O')}
                className="p-2 bg-white/5 hover:bg-white/10 text-xs font-bold rounded-xl border border-white/10 text-slate-200 transition-all text-left cursor-pointer"
              >
                <span className="block text-purple-300">H₂O Molecule</span>
                <span className="text-[9px] text-slate-400 font-normal">Oxygen & 2 Hydrogens</span>
              </button>

              <button
                onClick={() => applyInteractionPreset('O2')}
                className="p-2 bg-white/5 hover:bg-white/10 text-xs font-bold rounded-xl border border-white/10 text-slate-200 transition-all text-left cursor-pointer"
              >
                <span className="block text-red-300">O₂ Molecule</span>
                <span className="text-[9px] text-slate-400 font-normal">2 Oxygens double bond</span>
              </button>

              <button
                onClick={() => applyInteractionPreset('NH3')}
                className="p-2 bg-white/5 hover:bg-white/10 text-xs font-bold rounded-xl border border-white/10 text-slate-200 transition-all text-left cursor-pointer"
              >
                <span className="block text-blue-300">NH₃ Molecule</span>
                <span className="text-[9px] text-slate-400 font-normal">Nitrogen & 3 Hydrogens</span>
              </button>

              <button
                onClick={() => applyInteractionPreset('Benzene')}
                className="p-2 bg-white/5 hover:bg-white/10 text-xs font-bold rounded-xl border border-white/10 text-slate-200 transition-all text-left cursor-pointer"
              >
                <span className="block text-amber-300">Benzene Ring C₆H₆</span>
                <span className="text-[9px] text-slate-400 font-normal">12 atoms complex ring</span>
              </button>
            </div>
          </div>
        )}

        {/* ATOM POSITION CONTROLS IN 3D SPACE */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-white/10 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h3 className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
              <Move className="w-3.5 h-3.5" />
              {selectedAtomId === 'atom1' ? 'Atom 1' : 'Atom 2'} Spatial Coordinates
            </h3>
            <button
              onClick={() => setActiveAtom(prev => ({ ...prev, posX: 0, posY: 0, posZ: 0 }))}
              className="text-[11px] text-cyan-400 hover:underline cursor-pointer"
            >
              Reset Pos
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <span className="block text-[10px] text-slate-400 font-mono uppercase mb-1">X Axis</span>
              <input
                type="number"
                step="0.5"
                value={activeAtom.posX}
                onChange={e => setActiveAtom(prev => ({ ...prev, posX: parseFloat(e.target.value) || 0 }))}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-center font-mono text-cyan-300"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400 font-mono uppercase mb-1">Y Axis</span>
              <input
                type="number"
                step="0.5"
                value={activeAtom.posY}
                onChange={e => setActiveAtom(prev => ({ ...prev, posY: parseFloat(e.target.value) || 0 }))}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-center font-mono text-cyan-300"
              />
            </div>
            <div>
              <span className="block text-[10px] text-slate-400 font-mono uppercase mb-1">Z Axis</span>
              <input
                type="number"
                step="0.5"
                value={activeAtom.posZ}
                onChange={e => setActiveAtom(prev => ({ ...prev, posZ: parseFloat(e.target.value) || 0 }))}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-center font-mono text-cyan-300"
              />
            </div>
          </div>
        </div>

        {/* SUBATOMIC PARTICLES CONTROLS */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-white/10 space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              Subatomic Particle Control
            </h3>
          </div>

          {/* Protons Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-rose-400 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block shadow-sm shadow-rose-500/50" />
                Protons (p⁺ / Z):
              </span>
              <span className="font-mono font-bold text-white text-sm">{activeAtom.protons}</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleSelectElement(Math.max(1, activeAtom.protons - 1))}
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              >
                -
              </button>
              <input
                type="range"
                min="1"
                max="118"
                value={activeAtom.protons}
                onChange={e => handleSelectElement(parseInt(e.target.value))}
                style={{ '--pg-range-ratio': Math.min(1, Math.max(0, (activeAtom.protons - 1) / 117)) } as React.CSSProperties}
                className="flex-1 accent-rose-500 h-2 bg-slate-800 rounded-lg cursor-pointer"
              />
              <button
                onClick={() => handleSelectElement(Math.min(118, activeAtom.protons + 1))}
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              >
                +
              </button>
            </div>
          </div>

          {/* Neutrons Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-sky-400 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block shadow-sm shadow-sky-400/50" />
                Neutrons (n⁰):
              </span>
              <span className="font-mono font-bold text-white text-sm">{activeAtom.neutrons}</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveAtom(prev => ({ ...prev, neutrons: Math.max(0, prev.neutrons - 1) }))}
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              >
                -
              </button>
              <input
                type="range"
                min="0"
                max="180"
                value={activeAtom.neutrons}
                onChange={e => setActiveAtom(prev => ({ ...prev, neutrons: parseInt(e.target.value) }))}
                style={{ '--pg-range-ratio': Math.min(1, Math.max(0, activeAtom.neutrons / 180)) } as React.CSSProperties}
                className="flex-1 accent-sky-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
              />
              <button
                onClick={() => setActiveAtom(prev => ({ ...prev, neutrons: Math.min(180, prev.neutrons + 1) }))}
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              >
                +
              </button>
            </div>
          </div>

          {/* Electrons Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-cyan-400 flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block shadow-sm shadow-cyan-400/50 animate-pulse" />
                Electrons (e⁻):
              </span>
              <span className="font-mono font-bold text-white text-sm">{activeAtom.electrons}</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveAtom(prev => ({ ...prev, electrons: Math.max(0, prev.electrons - 1) }))}
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              >
                -
              </button>
              <input
                type="range"
                min="0"
                max="118"
                value={activeAtom.electrons}
                onChange={e => setActiveAtom(prev => ({ ...prev, electrons: parseInt(e.target.value) }))}
                style={{ '--pg-range-ratio': Math.min(1, Math.max(0, activeAtom.electrons / 118)) } as React.CSSProperties}
                className="flex-1 accent-cyan-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
              />
              <button
                onClick={() => setActiveAtom(prev => ({ ...prev, electrons: Math.min(118, prev.electrons + 1) }))}
                className="w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-all border border-white/10 flex items-center justify-center cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* QUANTUM MODEL SELECTION */}
        <div className="space-y-3">
          <label className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-3.5 h-3.5" />
            Atomic Physical Model Framework
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900 border border-white/10 rounded-2xl">
            <button
              onClick={() => setModelType('deBroglie')}
              className={cn(
                "px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-1 text-center",
                modelType === 'deBroglie'
                  ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              <span>De Broglie / Bohr</span>
              <span className="text-[9px] font-normal opacity-80">Standing Wave Orbit Rings</span>
            </button>

            <button
              onClick={() => setModelType('quantumCloud')}
              className={cn(
                "px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-1 text-center",
                modelType === 'quantumCloud'
                  ? "bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg shadow-purple-500/30"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              )}
            >
              <span>Quantum Cloud</span>
              <span className="text-[9px] font-normal opacity-80">Hydrogenic |ψ|² Probability</span>
            </button>
          </div>
        </div>

        {/* VISUALIZATION SPEED */}
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-300">Orbital Velocity Speed</span>
            <span className="font-mono text-cyan-400">{animSpeed.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min="0"
            max="3"
            step="0.1"
            value={animSpeed}
            onChange={e => setAnimSpeed(parseFloat(e.target.value))}
            style={{ '--pg-range-ratio': Math.min(1, Math.max(0, animSpeed / 3)) } as React.CSSProperties}
            className="w-full accent-cyan-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
          />
        </div>

        {/* QUANTUM PHYSICS FORMULAS */}
        <div className="p-5 rounded-3xl bg-indigo-950/40 border border-indigo-500/30 space-y-3 text-xs text-indigo-200">
          <div className="flex items-center gap-2 font-bold text-cyan-300 border-b border-indigo-500/20 pb-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>Quantum Physics Formalisms</span>
          </div>
          
          <div className="space-y-3 font-mono text-[11px] leading-relaxed">
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5">
              <span className="text-white font-bold block mb-1">De Broglie Wavelength:</span>
              <code className="text-cyan-300">λ = h / p = h / (m_e · v)</code>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5">
              <span className="text-white font-bold block mb-1">Bohr Orbit Radius (r_n):</span>
              <code className="text-cyan-300">r_n = (n² h² ε₀) / (π m_e e² Z) ≈ 0.529 · (n²/Z) Å</code>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/5">
              <span className="text-white font-bold block mb-1">Coulomb Interaction:</span>
              <code className="text-cyan-300">V(r) = (k · q₁ · q₂) / r</code>
            </div>
          </div>
        </div>
          </>
        )}

      </div>

      {/* FULL PERIODIC TABLE MODAL (1 to 118) */}
      <AnimatePresence>
        {isPeriodicModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-2xl flex items-center justify-center p-2 md:p-6"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="w-full max-w-[1400px] h-[92vh] bg-slate-900 border border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-4 bg-slate-950/60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-black text-white text-lg shadow-md shadow-cyan-500/30">
                    <Grid className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
                      Periodic Table of Elements
                      <span className="text-xs font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2 py-0.5 rounded-full uppercase">
                        Z = 1 to 118
                      </span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      Standard 18-Column Grid Layout • Loading into <strong className="text-cyan-300">{selectedAtomId === 'atom1' ? 'Atom #1' : 'Atom #2'}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* View Mode Toggle */}
                  <div className="flex items-center p-1 bg-slate-950 border border-white/10 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setModalViewMode('table18')}
                      className={cn(
                        "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                        modalViewMode === 'table18' ? "bg-cyan-500 text-slate-950 shadow-md" : "text-slate-400 hover:text-white"
                      )}
                    >
                      18-Column Grid
                    </button>
                    <button
                      onClick={() => setModalViewMode('gridList')}
                      className={cn(
                        "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                        modalViewMode === 'gridList' ? "bg-cyan-500 text-slate-950 shadow-md" : "text-slate-400 hover:text-white"
                      )}
                    >
                      Search List
                    </button>
                  </div>

                  <button
                    onClick={() => setIsPeriodicModalOpen(false)}
                    className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all cursor-pointer"
                  >
                    Close (Esc)
                  </button>
                </div>
              </div>

              {/* Search & Category Filter Bar */}
              <div className="p-4 border-b border-white/10 bg-slate-950/30 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search element by name, symbol, or atomic number Z..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                  {categories.map(cat => {
                    const style = CATEGORY_COLORS[cat] || CATEGORY_COLORS['Unknown Category'];
                    return (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategoryFilter(cat)}
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer border",
                          selectedCategoryFilter === cat
                            ? "bg-cyan-500 border-cyan-400 text-slate-950 shadow-md shadow-cyan-500/20"
                            : `${style.bg} ${style.border} ${style.text} hover:opacity-100 opacity-80`
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* MAIN CONTENT AREA */}
              <div className="flex-1 p-4 md:p-6 overflow-auto">
                {modalViewMode === 'table18' ? (
                  /* AUTHENTIC 18-COLUMN PERIODIC TABLE GRID */
                  <div className="min-w-[1000px] flex flex-col gap-3">
                    {/* Column Group Header Numbers 1-18 */}
                    <div className="grid grid-cols-18 text-center text-[10px] font-mono font-bold text-slate-500 pb-1 border-b border-white/5">
                      {Array.from({ length: 18 }, (_, i) => (
                        <div key={i + 1}>G{i + 1}</div>
                      ))}
                    </div>

                    {/* Main Grid (7 Periods x 18 Groups) */}
                    <div 
                      className="grid grid-cols-18 gap-1.5"
                      style={{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))' }}
                    >
                      {Object.values(ALL_ELEMENTS_118)
                        .filter(el => {
                          const matchesQuery = searchQuery === '' || 
                            el.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            el.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            el.z.toString() === searchQuery.trim();
                          const matchesCat = selectedCategoryFilter === 'All' || el.category === selectedCategoryFilter;
                          return matchesQuery && matchesCat;
                        })
                        .map(el => {
                          const pos = getGridPosition(el);
                          const catStyle = CATEGORY_COLORS[el.category] || CATEGORY_COLORS['Unknown Category'];
                          const isSelected = activeAtom.protons === el.z;

                          return (
                            <button
                              key={el.z}
                              onClick={() => {
                                handleSelectElement(el.z);
                                setIsPeriodicModalOpen(false);
                              }}
                              onMouseEnter={() => setHoveredElement(el)}
                              style={{ gridRow: pos.gridRow, gridColumn: pos.gridColumn }}
                              className={cn(
                                "aspect-square rounded-xl border p-1 transition-all flex flex-col justify-between text-left hover:scale-110 hover:z-20 cursor-pointer relative group shadow-sm",
                                isSelected
                                  ? "bg-gradient-to-br from-cyan-400 to-blue-600 border-white text-slate-950 font-extrabold ring-2 ring-cyan-400 shadow-lg shadow-cyan-500/40"
                                  : `${catStyle.bg} ${catStyle.border} ${catStyle.text} hover:border-white hover:shadow-md`
                              )}
                            >
                              <div className="flex items-center justify-between w-full text-[8px] font-mono leading-none opacity-80">
                                <span>{el.z}</span>
                              </div>

                              <div className="text-center my-0.5">
                                <span className="text-base font-black block leading-none tracking-tight">{el.symbol}</span>
                              </div>

                              <div className="text-[7px] font-mono truncate text-center opacity-80">
                                {el.name}
                              </div>
                            </button>
                          );
                        })}

                      {/* Placeholder box for Lanthanides (57-71) in Group 3 Period 6 */}
                      <div 
                        style={{ gridRow: 6, gridColumn: 3 }}
                        className="aspect-square rounded-xl border border-dashed border-pink-500/40 bg-pink-950/20 text-pink-300 p-1 flex flex-col items-center justify-center text-[8px] font-mono text-center"
                      >
                        <span className="font-bold">57-71</span>
                        <span>La-Lu</span>
                      </div>

                      {/* Placeholder box for Actinides (89-103) in Group 3 Period 7 */}
                      <div 
                        style={{ gridRow: 7, gridColumn: 3 }}
                        className="aspect-square rounded-xl border border-dashed border-fuchsia-500/40 bg-fuchsia-950/20 text-fuchsia-300 p-1 flex flex-col items-center justify-center text-[8px] font-mono text-center"
                      >
                        <span className="font-bold">89-103</span>
                        <span>Ac-Lr</span>
                      </div>
                    </div>

                    {/* Separate Sub-Block for Lanthanides & Actinides */}
                    <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold text-pink-300">
                        <span>f-Block Elements (Lanthanides & Actinides Series)</span>
                      </div>

                      <div className="grid grid-cols-18 gap-1.5">
                        {/* Lanthanides Label */}
                        <div className="col-span-2 flex items-center justify-end pr-2 text-[10px] font-mono text-pink-300 font-bold">
                          Lanthanides (57-71):
                        </div>
                        {Object.values(ALL_ELEMENTS_118)
                          .filter(el => el.z >= 57 && el.z <= 71)
                          .map(el => {
                            const catStyle = CATEGORY_COLORS[el.category] || CATEGORY_COLORS['Unknown Category'];
                            const isSelected = activeAtom.protons === el.z;
                            return (
                              <button
                                key={el.z}
                                onClick={() => {
                                  handleSelectElement(el.z);
                                  setIsPeriodicModalOpen(false);
                                }}
                                onMouseEnter={() => setHoveredElement(el)}
                                className={cn(
                                  "aspect-square rounded-xl border p-1 transition-all flex flex-col justify-between text-left hover:scale-110 hover:z-20 cursor-pointer relative shadow-sm",
                                  isSelected
                                    ? "bg-gradient-to-br from-cyan-400 to-blue-600 border-white text-slate-950 font-extrabold ring-2 ring-cyan-400"
                                    : `${catStyle.bg} ${catStyle.border} ${catStyle.text} hover:border-white`
                                )}
                              >
                                <span className="text-[8px] font-mono opacity-80">{el.z}</span>
                                <span className="text-sm font-black text-center leading-none">{el.symbol}</span>
                                <span className="text-[7px] font-mono truncate text-center opacity-80">{el.name}</span>
                              </button>
                            );
                          })}

                        {/* Actinides Label */}
                        <div className="col-span-2 flex items-center justify-end pr-2 text-[10px] font-mono text-fuchsia-300 font-bold">
                          Actinides (89-103):
                        </div>
                        {Object.values(ALL_ELEMENTS_118)
                          .filter(el => el.z >= 89 && el.z <= 103)
                          .map(el => {
                            const catStyle = CATEGORY_COLORS[el.category] || CATEGORY_COLORS['Unknown Category'];
                            const isSelected = activeAtom.protons === el.z;
                            return (
                              <button
                                key={el.z}
                                onClick={() => {
                                  handleSelectElement(el.z);
                                  setIsPeriodicModalOpen(false);
                                }}
                                onMouseEnter={() => setHoveredElement(el)}
                                className={cn(
                                  "aspect-square rounded-xl border p-1 transition-all flex flex-col justify-between text-left hover:scale-110 hover:z-20 cursor-pointer relative shadow-sm",
                                  isSelected
                                    ? "bg-gradient-to-br from-cyan-400 to-blue-600 border-white text-slate-950 font-extrabold ring-2 ring-cyan-400"
                                    : `${catStyle.bg} ${catStyle.border} ${catStyle.text} hover:border-white`
                                )}
                              >
                                <span className="text-[8px] font-mono opacity-80">{el.z}</span>
                                <span className="text-sm font-black text-center leading-none">{el.symbol}</span>
                                <span className="text-[7px] font-mono truncate text-center opacity-80">{el.name}</span>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* SEARCHABLE GRID LIST VIEW */
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
                    {filteredElements.map(el => {
                      const catStyle = CATEGORY_COLORS[el.category] || CATEGORY_COLORS['Unknown Category'];
                      const isSelected = activeAtom.protons === el.z;

                      return (
                        <button
                          key={el.z}
                          onClick={() => {
                            handleSelectElement(el.z);
                            setIsPeriodicModalOpen(false);
                          }}
                          onMouseEnter={() => setHoveredElement(el)}
                          className={cn(
                            "p-3 rounded-2xl border transition-all text-left flex flex-col justify-between h-24 hover:scale-105 active:scale-95 cursor-pointer relative group",
                            isSelected
                              ? "bg-gradient-to-br from-cyan-500 to-blue-600 border-cyan-300 text-white shadow-lg shadow-cyan-500/30"
                              : `${catStyle.bg} ${catStyle.border} ${catStyle.text} hover:border-white`
                          )}
                        >
                          <div className="flex items-center justify-between w-full text-[10px] font-mono">
                            <span className="opacity-80">Z={el.z}</span>
                            <span className="text-[8px] opacity-60">P{el.period}</span>
                          </div>

                          <div className="text-center my-1">
                            <span className="text-xl font-black block leading-none tracking-tight">{el.symbol}</span>
                            <span className="text-[10px] font-medium truncate block opacity-90 mt-1">{el.name}</span>
                          </div>

                          <div className="text-[8px] font-mono opacity-70 text-right">
                            {el.mass.toFixed(2)} u
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* MODAL FOOTER HOVER INSPECTOR BAR */}
              <div className="p-4 border-t border-white/10 bg-slate-950/80 flex items-center justify-between text-xs font-mono">
                {hoveredElement ? (
                  <div className="flex items-center gap-4 text-slate-300">
                    <span className="text-cyan-400 font-bold">
                      [{hoveredElement.z}] {hoveredElement.name} ({hoveredElement.symbol})
                    </span>
                    <span>Category: {hoveredElement.category}</span>
                    <span>Mass: {hoveredElement.mass} u</span>
                    <span>Period {hoveredElement.period}, Group {hoveredElement.group}</span>
                  </div>
                ) : (
                  <span className="text-slate-500">Hover over any element cell to inspect properties, click to select into 3D Playground.</span>
                )}

                <span className="text-slate-400 hidden md:inline">
                  Showing 118 Elements
                </span>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
