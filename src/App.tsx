/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  BookOpen, 
  Trophy, 
  History, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  FileText, 
  Zap, 
  Calculator as CalcIcon, 
  Video, 
  HelpCircle, 
  LayoutDashboard, 
  Menu, 
  X,
  Plus,
  Send,
  Download,
  Share2,
  Clock,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  BrainCircuit,
  GraduationCap,
  Sparkles,
  Youtube,
  Image as ImageIcon,
  FileUp,
  ArrowRight,
  Timer,
  ListChecks,
  RefreshCcw,
  Award,
  Sun,
  Moon,
  Dice5,
  AlertTriangle,
  Copy,
  Check,
  Atom
} from 'lucide-react';
import { AtomicPlayground } from './components/AtomicPlayground';
import { PhysicsPlayground } from './components/PhysicsPlayground';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { marked } from 'marked';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { evaluate } from 'mathjs';
import confetti from 'canvas-confetti';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import appLogo from './assets/images/cosmic_astral_flame_1785581022631.jpg';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
type Module = 
  | 'dashboard' 
  | 'academic-notes' 
  | 'competitive-notes' 
  | 'formula-sheet' 
  | 'test-generator' 
  | 'practice' 
  | 'video-finder' 
  | 'flashcards'
  | 'solutions' 
  | 'summarizer' 
  | 'calculator'
  | 'researcher'
  | 'atomic-playground'
  | 'physics-playground'
  | 'history'
  | 'profile'
  | 'setup';

interface UserPreferences {
  type: 'academic' | 'competitive';
  country: string;
  board: string;
  grade: string;
  subjects: string[];
  avatarStyle?: string;
  avatarSeed?: string;
  customAvatar?: string;
  username?: string;
  competitiveTarget?: string;
}

interface HistoryItem {
  id: string;
  module: Module;
  title: string;
  timestamp: number;
  data: any;
}

interface UserStats {
  xp: number;
  level: number;
  badges: string[];
}

// --- AI Service ---

const cleanAndRepairJSON = (input: string): string => {
  if (!input) return "";

  // 1. Remove markdown code fences (e.g. ```json ... ```)
  let cleaned = input.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');

  // 2. Extract JSON array or object
  const firstBracket = cleaned.indexOf('[');
  const firstBrace = cleaned.indexOf('{');

  let startIdx = -1;
  let endIdx = -1;

  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    startIdx = firstBracket;
    endIdx = cleaned.lastIndexOf(']');
  } else if (firstBrace !== -1) {
    startIdx = firstBrace;
    endIdx = cleaned.lastIndexOf('}');
  }

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    cleaned = cleaned.substring(startIdx, endIdx + 1);
  }

  // 3. Process string literals to escape unescaped backslashes and fix LaTeX commands
  let result = '';
  let inString = false;
  let isEscaped = false;

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];

    if (inString) {
      if (isEscaped) {
        isEscaped = false;
        const remainingStr = cleaned.slice(i);
        const isLatexCommand = /^(frac|theta|text|times|tan|tau|beta|begin|bar|binom|rho|right|real|upsilon|underbrace|alpha|gamma|delta|epsilon|zeta|eta|iota|kappa|lambda|mu|nu|xi|pi|sigma|phi|chi|psi|omega|sqrt|int|sum|lim|to|vec|hat|dot|ddot|cdot|quad|qquad|prod|approx|le|ge|neq|in|notin|Delta|Omega|Theta|Lambda|Sigma|Phi|Psi|cos|sin|csc|sec|cot|ln|log|infty|pm|mp|partial)/i.test(remainingStr);

        if (isLatexCommand || !'\"\\/bfnrtu'.includes(char)) {
          result += '\\\\' + char;
        } else if (char === 'u' && !/^[0-9a-fA-F]{4}/.test(cleaned.slice(i + 1, i + 5))) {
          result += '\\\\' + char;
        } else {
          result += '\\' + char;
        }
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
        result += '"';
      } else if (char === '\n') {
        result += '\\n';
      } else if (char === '\r') {
        result += '\\r';
      } else if (char === '\t') {
        result += '\\t';
      } else {
        result += char;
      }
    } else {
      if (char === '"') {
        inString = true;
      }
      result += char;
    }
  }

  if (inString && isEscaped) {
    result += '\\\\';
  }

  // 4. Remove trailing commas before closing braces/brackets
  result = result.replace(/,\s*([\]\}])/g, '$1');

  return result;
};

const extractJSON = (text: string) => {
  try {
    const cleaned = cleanAndRepairJSON(text);
    return JSON.parse(cleaned);
  } catch (err1) {
    console.warn("Primary JSON parse failed, attempting aggressive backslash fix...", err1);
    try {
      let aggressive = text.replace(/\\/g, '\\\\');
      const match = aggressive.match(/\[[\s\S]*\]/) || aggressive.match(/\{[\s\S]*\}/);
      const target = match ? match[0] : aggressive;
      const fixedCommas = target.replace(/,\s*([\]\}])/g, '$1');
      return JSON.parse(fixedCommas);
    } catch (err2) {
      console.error("All JSON extraction attempts failed on AI input:", text?.slice(0, 200));
      throw err2;
    }
  }
};

const generateFallbackContent = (prompt: string, systemInstruction?: string): string => {
  const isJSON = (systemInstruction && systemInstruction.includes('JSON')) || prompt.toLowerCase().includes('json');

  const chapterMatch = prompt.match(/Chapters?:\s*([^\n]+)/i) || prompt.match(/topic[s]?:\s*([^\n]+)/i) || prompt.match(/about:\s*([^\n]+)/i);
  const topicName = chapterMatch ? chapterMatch[1].trim() : "Study Module";

  if (isJSON) {
    if (prompt.toLowerCase().includes('flashcard')) {
      return JSON.stringify([
        { front: `What is the core definition or theorem of ${topicName}?`, back: `**${topicName}** establishes fundamental relationships between core variables and principles in this syllabus.` },
        { front: `What are the key governing formulas in ${topicName}?`, back: `Standard equations:\n$$f(x) = \\int_{a}^{b} g(x) dx \\quad \\text{and} \\quad E = mc^2$$` },
        { front: `What is a common pitfall or misconception in ${topicName}?`, back: `Failing to check domain restrictions, boundary conditions, or unit conversions.` },
        { front: `How do you apply ${topicName} in competitive problem solving?`, back: `Identify given parameters, apply conservation laws or formulas, and verify dimensional consistency.` },
        { front: `What is the derivative or rate-of-change relationship in ${topicName}?`, back: `$$\\frac{df}{dx} = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$` }
      ]);
    }

    if (prompt.toLowerCase().includes('video') || prompt.toLowerCase().includes('youtube')) {
      return JSON.stringify([
        { title: `Complete Masterclass: ${topicName}`, channel: "Academic AI Masterclass", thumbnail: "https://picsum.photos/seed/edu1/320/180", link: `https://www.youtube.com/results?search_query=${encodeURIComponent(topicName + ' masterclass')}`, duration: "28:40" },
        { title: `Top Exam Problems & Short Tricks: ${topicName}`, channel: "JEE & Academic Prep", thumbnail: "https://picsum.photos/seed/edu2/320/180", link: `https://www.youtube.com/results?search_query=${encodeURIComponent(topicName + ' problem solving')}`, duration: "22:15" },
        { title: `Visualizing Concepts in ${topicName}`, channel: "Visual Science & Math", thumbnail: "https://picsum.photos/seed/edu3/320/180", link: `https://www.youtube.com/results?search_query=${encodeURIComponent(topicName + ' visualization')}`, duration: "16:10" }
      ]);
    }

    return JSON.stringify([
      {
        id: 1,
        question: `In **${topicName}**, what is the primary condition required for mathematical stability or physical equilibrium?`,
        options: [
          "The governing differential operator must have real non-zero eigenvalues",
          "Boundary conditions must satisfy fundamental conservation principles",
          "The first derivative must be strictly monotonic across all limits",
          "All system coefficients must be integers"
        ],
        correctAnswer: "Boundary conditions must satisfy fundamental conservation principles",
        explanation: "In classical and modern physical formulations, conservation principles dictate equilibrium and boundary stability."
      },
      {
        id: 2,
        question: `Evaluating the integral $I = \\int_{0}^{\\pi/2} \\frac{\\sin(x)}{\\sin(x) + \\cos(x)} dx$ related to **${topicName}** yields:`,
        options: ["\\pi / 4", "\\pi / 2", "1", "0"],
        correctAnswer: "\\pi / 4",
        explanation: "Applying the symmetry identity $\\int_{a}^{b} f(x)dx = \\int_{a}^{b} f(a+b-x)dx$, $2I = \\int_{0}^{\\pi/2} 1 dx = \\pi/2 \\implies I = \\pi/4$."
      },
      {
        id: 3,
        question: `Which of the following is a critical pitfall when solving advanced problems in **${topicName}**?`,
        options: [
          "Ignoring domain restrictions and singular points",
          "Using integration by parts",
          "Checking unit dimensions",
          "Applying substitution"
        ],
        correctAnswer: "Ignoring domain restrictions and singular points",
        explanation: "Ignoring singularities or domain boundaries leads to undefined expressions or incorrect sign changes."
      }
    ]);
  }

  return `# ${topicName}: Master Study Notes

*(Generated via Offline Backup Engine due to temporary AI API rate limits)*

---

## 1. Core Concepts & Theoretical Foundation

**${topicName}** forms a cornerstone of competitive and academic curricula. Mastering this chapter requires a solid grasp of fundamental definitions and analytical techniques.

### Fundamental Identities & Equations
- **Binomial / General Term Expansion:**
  $$(a + b)^n = \\sum_{k=0}^{n} \\binom{n}{k} a^{n-k} b^k$$

- **Fundamental Theorem of Calculus (Leibniz Rule):**
  $$\\frac{d}{dx}\\left( \\int_{g(x)}^{h(x)} f(t) dt \\right) = f(h(x))\\cdot h'(x) - f(g(x))\\cdot g'(x)$$

- **Symmetric Definite Integral Property:**
  $$\\int_{a}^{b} f(x) dx = \\int_{a}^{b} f(a+b-x) dx$$

---

## 2. Common Pitfalls & Traps in Exams
1. **Domain Violations:** Always check singular points before substituting or dividing equations.
2. **Dimensional Consistency:** Verify unit dimensions across both sides of formulas.
3. **Sign Convention Errors:** Watch for direction signs in vector calculus and definite integrals.

---

## 3. High-Yield Practice Problem

**Problem:** Evaluate the integral $I = \\int_{0}^{1} \\frac{\\ln(1+x)}{1+x^2} dx$.

**Solution:**
Substitute $x = \\tan\\theta \\implies dx = \\sec^2\\theta d\\theta$. The limits change from $0 \\to 1$ to $0 \\to \\pi/4$.
$$I = \\int_{0}^{\\pi/4} \\ln(1+\\tan\\theta) d\\theta$$
Using $\\tan(\\pi/4 - \\theta) = \\frac{1-\\tan\\theta}{1+\\tan\\theta}$, applying the King's property yields:
$$I = \\int_{0}^{\\pi/4} \\ln\\left(1 + \\frac{1-\\tan\\theta}{1+\\tan\\theta}\\right) d\\theta = \\int_{0}^{\\pi/4} \\ln\\left(\\frac{2}{1+\\tan\\theta}\\right) d\\theta$$
$$I = \\int_{0}^{\\pi/4} \\ln(2) d\\theta - I \\implies 2I = \\frac{\\pi}{4} \\ln(2) \\implies I = \\frac{\\pi}{8} \\ln(2)$$
`;
};

const generateAIContent = async (prompt: string, systemInstruction?: string, useSearch: boolean = false) => {
  try {
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, systemInstruction, useSearch }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: `HTTP Error ${response.status}` }));
      console.warn("AI Generation Endpoint Warning:", response.status, errorData);

      if (response.status === 429 || errorData.isQuotaExceeded) {
        console.warn("Gemini API rate limit / quota exceeded (429). Falling back to offline masterclass content.");
        return generateFallbackContent(prompt, systemInstruction);
      }
      throw new Error(errorData.error || `HTTP Error ${response.status}`);
    }

    const data = await response.json();
    if (!data.text) {
      throw new Error("No output generated");
    }
    return data.text;
  } catch (error: any) {
    console.error("AI Generation Error:", error);
    if (error.message?.includes("429") || error.message?.includes("quota") || error.message?.includes("RESOURCE_EXHAUSTED") || error.message?.includes("HTTP Error")) {
      console.warn("Falling back to offline masterclass content due to API error.");
      return generateFallbackContent(prompt, systemInstruction);
    }
    throw error;
  }
};

// --- Context ---
const ThemeContext = React.createContext<{ theme: 'dark' | 'light', toggleTheme: () => void }>({
  theme: 'dark',
  toggleTheme: () => {},
});

const useTheme = () => React.useContext(ThemeContext);

// --- Constants & Data ---

const KNOWLEDGE_BASE: any = {
  academic: {
    India: {
      CBSE: {
        "Grade 10": [
          { name: 'Mathematics', chapters: ['Real Numbers', 'Polynomials', 'Linear Equations', 'Quadratic Equations', 'Arithmetic Progressions', 'Coordinate Geometry', 'Trigonometry', 'Heights & Distances', 'Circles', 'Areas Related to Circles', 'Surface Areas & Volumes', 'Statistics', 'Probability'] },
          { name: 'Science', chapters: ['Chemical Reactions', 'Acids, Bases & Salts', 'Metals & Non-metals', 'Carbon & its Compounds', 'Life Processes', 'Control & Coordination', 'How do Organisms Reproduce?', 'Heredity', 'Light - Reflection & Refraction', 'Human Eye', 'Electricity', 'Magnetic Effects', 'Our Environment'] },
          { name: 'Social Science', chapters: ['Rise of Nationalism in Europe', 'Nationalism in India', 'Making of a Global World', 'Age of Industrialisation', 'Resources & Development', 'Forest & Wildlife', 'Water Resources', 'Agriculture', 'Minerals & Energy', 'Manufacturing Industries', 'Power Sharing', 'Federalism', 'Gender, Religion & Caste', 'Political Parties', 'Outcomes of Democracy', 'Development', 'Sectors of Economy', 'Money & Credit', 'Globalisation'] }
        ],
        "Grade 12": [
          { name: 'Mathematics', chapters: ['Relations & Functions', 'Inverse Trig', 'Matrices', 'Determinants', 'Continuity & Differentiability', 'Application of Derivatives', 'Integrals', 'Application of Integrals', 'Differential Equations', 'Vector Algebra', '3D Geometry', 'Linear Programming', 'Probability'] },
          { name: 'Physics', chapters: ['Electric Charges', 'Electrostatic Potential', 'Current Electricity', 'Moving Charges', 'Magnetism & Matter', 'EMI', 'Alternating Current', 'EM Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature', 'Atoms', 'Nuclei', 'Semiconductors'] },
          { name: 'Chemistry', chapters: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'd & f Block', 'Coordination Compounds', 'Haloalkanes', 'Alcohols & Phenols', 'Aldehydes & Ketones', 'Amines', 'Biomolecules'] }
        ],
        "Grade 6": [{ name: 'Mathematics', chapters: ['Knowing Our Numbers', 'Whole Numbers', 'Playing with Numbers', 'Basic Geometrical Ideas', 'Understanding Elementary Shapes', 'Integers', 'Fractions', 'Decimals', 'Data Handling', 'Mensuration', 'Algebra', 'Ratio and Proportion'] }],
        "Grade 7": [{ name: 'Mathematics', chapters: ['Integers', 'Fractions and Decimals', 'Data Handling', 'Simple Equations', 'Lines and Angles', 'The Triangle and its Properties', 'Congruence of Triangles', 'Comparing Quantities', 'Rational Numbers', 'Practical Geometry', 'Perimeter and Area', 'Algebraic Expressions', 'Exponents and Powers', 'Symmetry', 'Visualising Solid Shapes'] }],
        "Grade 8": [{ name: 'Mathematics', chapters: ['Rational Numbers', 'Linear Equations in One Variable', 'Understanding Quadrilaterals', 'Practical Geometry', 'Data Handling', 'Squares and Square Roots', 'Cubes and Cube Roots', 'Comparing Quantities', 'Algebraic Expressions and Identities', 'Visualising Solid Shapes', 'Mensuration', 'Exponents and Powers', 'Direct and Inverse Proportions', 'Factorisation', 'Introduction to Graphs', 'Playing with Numbers'] }],
        "Grade 9": [{ name: 'Mathematics', chapters: ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Introduction to Euclid\'s Geometry', 'Lines and Angles', 'Triangles', 'Quadrilaterals', 'Areas of Parallelograms and Triangles', 'Circles', 'Constructions', 'Heron\'s Formula', 'Surface Areas and Volumes', 'Statistics', 'Probability'] }],
        "Grade 11": [
          { name: 'Mathematics', chapters: ['Sets', 'Relations & Functions', 'Trigonometric Functions', 'Complex Numbers', 'Linear Inequalities', 'Permutations & Combinations', 'Binomial Theorem', 'Sequences & Series', 'Straight Lines', 'Conic Sections', '3D Geometry', 'Limits & Derivatives', 'Statistics', 'Probability'] },
          { name: 'Physics', chapters: ['Units & Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy & Power', 'System of Particles', 'Gravitation', 'Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermal Properties', 'Thermodynamics', 'Kinetic Theory', 'Oscillations', 'Waves'] }
        ]
      }
    }
  },
  competitive: {
    India: {
      JEE: [
        { name: 'Mathematics', chapters: ['Sets & Relations', 'Complex Numbers', 'Quadratic Equations', 'Matrices & Determinants', 'Permutations & Combinations', 'Mathematical Induction', 'Binomial Theorem', 'Sequences & Series', 'Limit, Continuity & Differentiability', 'Integral Calculus', 'Differential Equations', 'Coordinate Geometry', 'Three Dimensional Geometry', 'Vector Algebra', 'Statistics & Probability', 'Trigonometry', 'Mathematical Reasoning'] },
        { name: 'Physics', chapters: ['Physics & Measurement', 'Kinematics', 'Laws of Motion', 'Work, Energy & Power', 'Rotational Motion', 'Gravitation', 'Properties of Solids & Liquids', 'Thermodynamics', 'Kinetic Theory of Gases', 'Oscillations & Waves', 'Electrostatics', 'Current Electricity', 'Magnetic Effects of Current & Magnetism', 'EMI & AC', 'Electromagnetic Waves', 'Optics', 'Dual Nature of Matter & Radiation', 'Atoms & Nuclei', 'Electronic Devices', 'Communication Systems'] },
        { name: 'Chemistry', chapters: ['Some Basic Concepts', 'States of Matter', 'Atomic Structure', 'Chemical Bonding', 'Chemical Thermodynamics', 'Solutions', 'Equilibrium', 'Redox Reactions & Electrochemistry', 'Chemical Kinetics', 'Surface Chemistry', 'Classification of Elements', 'General Principles of Isolation of Metals', 'Hydrogen', 's-Block Elements', 'p-Block Elements', 'd & f Block Elements', 'Coordination Compounds', 'Environmental Chemistry', 'Purification & Characterisation of Organic Compounds', 'Hydrocarbons', 'Organic Compounds Containing Halogens', 'Organic Compounds Containing Oxygen', 'Organic Compounds Containing Nitrogen', 'Polymers', 'Biomolecules', 'Chemistry in Everyday Life', 'Principles Related to Practical Chemistry'] }
      ],
      NEET: [
        { name: 'Biology', chapters: ['Diversity in Living World', 'Structural Organisation in Animals & Plants', 'Cell Structure & Function', 'Plant Physiology', 'Human Physiology', 'Reproduction', 'Genetics & Evolution', 'Biology & Human Welfare', 'Biotechnology & Its Applications', 'Ecology & Environment'] },
        { name: 'Physics', chapters: ['Physical World & Measurement', 'Kinematics', 'Laws of Motion', 'Work, Energy & Power', 'Motion of System of Particles & Rigid Body', 'Gravitation', 'Properties of Bulk Matter', 'Thermodynamics', 'Behaviour of Perfect Gas & Kinetic Theory', 'Oscillations & Waves', 'Electrostatics', 'Current Electricity', 'Magnetic Effects of Current & Magnetism', 'EMI & AC', 'Electromagnetic Waves', 'Optics', 'Dual Nature of Matter & Radiation', 'Atoms & Nuclei', 'Electronic Devices'] },
        { name: 'Chemistry', chapters: ['Some Basic Concepts', 'Structure of Atom', 'Classification of Elements', 'Chemical Bonding', 'States of Matter', 'Thermodynamics', 'Equilibrium', 'Redox Reactions', 'Hydrogen', 's-Block Elements', 'p-Block Elements', 'Organic Chemistry', 'Hydrocarbons', 'Environmental Chemistry', 'Solid State', 'Solutions', 'Electrochemistry', 'Chemical Kinetics', 'Surface Chemistry', 'General Principles of Isolation of Elements', 'd & f Block Elements', 'Coordination Compounds', 'Haloalkanes & Haloarenes', 'Alcohols, Phenols & Ethers', 'Aldehydes, Ketones & Carboxylic Acids', 'Organic Compounds Containing Nitrogen', 'Biomolecules', 'Polymers', 'Chemistry in Everyday Life'] }
      ]
    }
  }
};

const UNDERGRADUATE_COURSES: any = {
  "CSE": [
    { name: 'Data Structures & Algorithms', chapters: ['Complexity Analysis', 'Arrays & Linked Lists', 'Stacks & Queues', 'Trees & Graphs', 'Hashing', 'Sorting & Searching', 'Dynamic Programming'] },
    { name: 'Operating Systems', chapters: ['Processes & Threads', 'CPU Scheduling', 'Process Synchronization', 'Deadlocks', 'Memory Management', 'Virtual Memory', 'File Systems'] },
    { name: 'Computer Networks', chapters: ['TCP/IP Protocol Suite', 'Physical Layer', 'Data Link Layer & MAC', 'Network Layer & Routing', 'Transport Layer (TCP/UDP)', 'Application Layer Protocols', 'Network Security'] }
  ],
  "CSE AIML": [
    { name: 'Machine Learning Foundation', chapters: ['Linear & Logistic Regression', 'Decision Trees & Random Forests', 'Support Vector Machines', 'Clustering (K-Means/Hierarchical)', 'Dimensionality Reduction (PCA)', 'Neural Networks Fundamentals', 'Evaluation Metrics'] },
    { name: 'Artificial Intelligence', chapters: ['Uninformed Search', 'Informed (Heuristic) Search', 'Adversarial Search (Minimax)', 'Constraint Satisfaction Problems', 'Knowledge Representation', 'Probabilistic Reasoning', 'Natural Language Processing'] },
    { name: 'Deep Learning', chapters: ['Convolutional Neural Networks (CNN)', 'Recurrent Neural Networks (RNN)', 'Long Short-Term Memory (LSTM)', 'Transformers & Attention Mechanisms', 'Generative Adversarial Networks (GANs)', 'Optimization and Regularization'] }
  ],
  "MBA": [
    { name: 'Marketing Management', chapters: ['Marketing Mix (4Ps)', 'Consumer Behavior', 'Market Segmentation & Targeting', 'Brand Positioning', 'Digital Marketing Strategy', 'Product Life Cycle', 'Pricing Strategies'] },
    { name: 'Financial Management', chapters: ['Time Value of Money', 'Cost of Capital', 'Capital Budgeting Decisions', 'Working Capital Management', 'Financial Statement Analysis', 'Leverages & Capital Structure', 'Dividend Decisions'] },
    { name: 'Strategic Management', chapters: ['SWOT & PESTEL Analysis', 'Porter\'s Five Forces', 'Blue Ocean Strategy', 'Corporate Governance', 'Mergers & Acquisitions', 'Vertical Integration', 'Global Strategy'] }
  ],
  "BBA": [
    { name: 'Principles of Management', chapters: ['Planning & Decision Making', 'Organizing & Departmentation', 'Staffing & Human Resource Basics', 'Leading & Motivation Theories', 'Controlling Techniques', 'Organizational Culture', 'Ethics & Corporate Responsibility'] },
    { name: 'Organizational Behavior', chapters: ['Individual Behavior & Personality', 'Perception & Attribution', 'Group Dynamics & Teamwork', 'Leadership Styles', 'Conflict & Negotiation', 'Power & Politics', 'Organizational Change & Stress'] }
  ],
  "B.Tech": [
    { name: 'Engineering Mathematics', chapters: ['Linear Algebra', 'Calculus & Limits', 'Differential Equations', 'Complex Variables', 'Probability & Statistics', 'Numerical Methods', 'Fourier & Laplace Transforms'] },
    { name: 'Engineering Physics', chapters: ['Quantum Mechanics', 'Wave Optics & Interference', 'Lasers & Fiber Optics', 'Electromagnetic Theory', 'Solid State Physics & Semiconductors', 'Superconductivity', 'Nanotechnology Basics'] }
  ],
  "B.Sc": [
    { name: 'General Chemistry', chapters: ['Atomic Structure & Periodic Table', 'Chemical Bonding', 'Thermodynamics & Kinetics', 'Organic Reaction Mechanisms', 'Coordination Chemistry', 'Spectroscopy Basics', 'Solutions & Electrochemistry'] },
    { name: 'Calculus & Real Analysis', chapters: ['Limits, Continuity & Differentiability', 'Mean Value Theorems', 'Sequences & Series', 'Integration Techniques', 'Multivariable Calculus', 'Metric Spaces', 'Fourier Analysis'] }
  ],
  "B.Com": [
    { name: 'Financial Accounting', chapters: ['Accounting Principles & Standards', 'Journal, Ledger & Trial Balance', 'Depreciation & Reserves', 'Final Accounts of Sole Proprietors', 'Partnership Accounts', 'Company Accounts Basics', 'Accounting Software & ERP'] },
    { name: 'Business Law', chapters: ['Indian Contract Act 1872', 'Sale of Goods Act 1930', 'Negotiable Instruments Act', 'Consumer Protection Act', 'Company Act 2013 Overview', 'Intellectual Property Rights', 'Partnership Act'] }
  ]
};

const getAcademicSubjects = (country: string, board: string, grade: string) => {
  if (grade === 'Undergraduate') {
    return UNDERGRADUATE_COURSES[board] || UNDERGRADUATE_COURSES["CSE"];
  }
  const countryData = KNOWLEDGE_BASE.academic[country] || KNOWLEDGE_BASE.academic["India"];
  const boardData = countryData[board] || countryData["CBSE"] || countryData["State Board"] || Object.values(countryData)[0];
  if (!boardData) return KNOWLEDGE_BASE.academic.India.CBSE["Grade 10"];
  
  let gradeData = boardData[grade];
  if (!gradeData) {
    const fallbackGrade = ["Grade 11", "Grade 12"].includes(grade) ? "Grade 12" : "Grade 10";
    gradeData = boardData[fallbackGrade] || Object.values(boardData)[0] || KNOWLEDGE_BASE.academic.India.CBSE["Grade 10"];
  }
  return gradeData;
};

const getCompetitiveSubjects = (country: string, exam: string) => {
  const countryData = KNOWLEDGE_BASE.competitive[country] || KNOWLEDGE_BASE.competitive["India"];
  return countryData[exam] || countryData["JEE"] || Object.values(countryData)[0];
};

const COUNTRY_OPTIONS = ["India", "USA", "UK", "Canada", "Australia", "Singapore", "UAE"];
const GRADE_OPTIONS = ["Grade 6", "Grade 7", "Grade 8", "Grade 9", "Grade 10", "Grade 11", "Grade 12", "Undergraduate"];
const ACADEMIC_BOARD_OPTIONS = ["CBSE", "ICSE", "State Board", "IB"];
const UNDERGRAD_BOARD_OPTIONS = [
  { value: "CSE", label: "Computer Science & Eng (CSE)" },
  { value: "CSE AIML", label: "CSE - Artificial Intelligence & ML" },
  { value: "MBA", label: "Master of Business Admin (MBA)" },
  { value: "BBA", label: "Bachelor of Business Admin (BBA)" },
  { value: "B.Tech", label: "B.Tech Engineering" },
  { value: "B.Sc", label: "Bachelor of Science (B.Sc)" },
  { value: "B.Com", label: "Bachelor of Commerce (B.Com)" },
];
const COMPETITIVE_EXAM_OPTIONS = ["JEE", "NEET", "UPSC", "SAT", "CAT"];

const isAcademicFallback = (country: string, board: string, grade: string) => {
  if (grade === 'Undergraduate') return !UNDERGRADUATE_COURSES[board as keyof typeof UNDERGRADUATE_COURSES];
  const cData = KNOWLEDGE_BASE.academic[country as keyof typeof KNOWLEDGE_BASE.academic];
  if (!cData) return true;
  const bData = (cData as any)[board];
  if (!bData) return true;
  if (!bData[grade]) return true;
  return false;
};

const isCompetitiveFallback = (country: string, exam: string) => {
  const cData = KNOWLEDGE_BASE.competitive[country as keyof typeof KNOWLEDGE_BASE.competitive];
  if (!cData) return true;
  if (!(cData as any)[exam]) return true;
  return false;
};

const FallbackNotice = ({ isFallback, message }: { isFallback: boolean, message?: string }) => {
  if (!isFallback) return null;
  return (
    <div className="bg-orange-500/10 border border-orange-500/20 text-orange-400 p-3 rounded-xl text-xs font-medium flex items-center gap-2 mb-4">
      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
      {message || "Showing CBSE-equivalent topics — full curriculum mapping coming soon"}
    </div>
  );
};

// --- Components ---

const GlassCard = ({ children, className, ...props }: any) => {
  const { theme } = React.useContext(ThemeContext);
  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={cn(
        "ghostly-tint rounded-2xl relative group",
        className
      )}
      {...props}
    >
      <div className="relative z-10">
        {children}
      </div>
    </motion.div>
  );
};

const NeonButton = ({ children, className, variant = 'primary', ...props }: any) => {
  const { theme } = React.useContext(ThemeContext);
  const variants = {
    primary: theme === 'dark' 
      ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30 hover:bg-cyan-500/20 hover:border-cyan-500/50 shadow-[0_0_20px_rgba(6,182,212,0.15)] hover:shadow-[0_0_30px_rgba(6,182,212,0.3)]"
      : "bg-cyan-600 text-white border-cyan-600 hover:bg-cyan-700 shadow-md shadow-cyan-600/20 hover:shadow-lg hover:shadow-cyan-600/30",
    secondary: theme === 'dark'
      ? "bg-zinc-800/60 text-zinc-200 border-zinc-700/60 hover:bg-zinc-700/60 hover:text-white"
      : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/80 hover:text-slate-900",
    accent: theme === 'dark'
      ? "bg-purple-500/10 text-purple-400 border-purple-500/30 hover:bg-purple-500/20 hover:border-purple-500/50 shadow-[0_0_20px_rgba(168,85,247,0.15)] hover:shadow-[0_0_30px_rgba(168,85,247,0.3)]"
      : "bg-purple-600 text-white border-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/20 hover:shadow-lg hover:shadow-purple-600/30",
    ghost: theme === 'dark'
      ? "bg-transparent text-zinc-400 hover:text-white hover:bg-white/5 border-transparent"
      : "bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-transparent",
  };

  return (
    <motion.button 
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "px-6 py-3 rounded-2xl border transition-all duration-300 flex items-center justify-center gap-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed",
        variants[variant as keyof typeof variants],
        className
      )}
      {...props}
    >
      {children}
    </motion.button>
  );
};

const CosmicBackground = ({ theme }: { theme: 'dark' | 'light' }) => {
  const [mousePos, setMousePos] = useState({ x: -500, y: -500 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div className={cn(
      "fixed inset-0 -z-10 overflow-hidden pointer-events-none transition-colors duration-1000",
      theme === 'dark' ? "bg-[#080c14]" : "bg-[#eef2f7]"
    )}>
      {/* Subtle Micro-Dot Mesh Grid */}
      <div 
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          backgroundImage: theme === 'dark' 
            ? `radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)` 
            : `radial-gradient(rgba(100, 116, 139, 0.15) 1px, transparent 1px)`,
          backgroundSize: '32px 32px',
          opacity: theme === 'dark' ? 0.35 : 0.5
        }}
      />

      {/* Soothing Ambient Floating Orbs */}
      <motion.div
        className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full blur-[130px]"
        style={{
          background: theme === 'dark' 
            ? 'radial-gradient(circle, rgba(14, 165, 233, 0.12) 0%, transparent 70%)' 
            : 'radial-gradient(circle, rgba(186, 230, 253, 0.45) 0%, transparent 70%)'
        }}
        animate={{
          x: [0, 40, -20, 0],
          y: [0, -30, 30, 0],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />

      <motion.div
        className="absolute top-1/3 -right-40 w-[650px] h-[650px] rounded-full blur-[140px]"
        style={{
          background: theme === 'dark' 
            ? 'radial-gradient(circle, rgba(99, 102, 241, 0.1) 0%, transparent 70%)' 
            : 'radial-gradient(circle, rgba(224, 231, 255, 0.55) 0%, transparent 70%)'
        }}
        animate={{
          x: [0, -50, 20, 0],
          y: [0, 40, -40, 0],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />

      <motion.div
        className="absolute -bottom-40 left-1/3 w-[700px] h-[700px] rounded-full blur-[150px]"
        style={{
          background: theme === 'dark' 
            ? 'radial-gradient(circle, rgba(168, 85, 247, 0.07) 0%, transparent 70%)' 
            : 'radial-gradient(circle, rgba(238, 242, 255, 0.45) 0%, transparent 70%)'
        }}
        animate={{
          x: [0, 30, -30, 0],
          y: [0, -25, 25, 0],
        }}
        transition={{
          duration: 28,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />

      {/* Gentle Soft Mouse Highlight */}
      <motion.div
        className="absolute w-[450px] h-[450px] rounded-full blur-[110px] pointer-events-none"
        style={{
          left: mousePos.x - 225,
          top: mousePos.y - 225,
          background: theme === 'dark'
            ? 'radial-gradient(circle, rgba(56, 189, 248, 0.05) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(186, 230, 253, 0.25) 0%, transparent 70%)'
        }}
        transition={{ type: 'spring', damping: 40, stiffness: 90, mass: 0.6 }}
      />
    </div>
  );
};

const IntroAnimation = ({ onComplete }: { onComplete: () => void }) => {
  const { theme } = React.useContext(ThemeContext);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Smooth microchip progress counter
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 3;
      });
    }, 20);

    const finishTimer = setTimeout(() => {
      onComplete();
    }, 1800);

    return () => {
      clearInterval(interval);
      clearTimeout(finishTimer);
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, filter: "blur(12px)", scale: 0.98 }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden transition-colors duration-500 select-none",
        theme === 'dark' ? "bg-[#060911]" : "bg-[#f8fafc]"
      )}
    >
      {/* Background ambient micro-circuit glow */}
      <div className="absolute inset-0 pointer-events-none opacity-30">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-cyan-500/20 rounded-full blur-[140px] animate-pulse" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-purple-500/20 rounded-full blur-[120px]" />
      </div>

      <div className="relative flex flex-col items-center justify-center text-center p-6 z-10 max-w-md w-full">
        {/* Tech Badge */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-mono tracking-widest uppercase mb-6"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
          INTELLISHEET AI OS v2.5
        </motion.div>

        {/* Glowing Icon Frame */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, type: "spring", stiffness: 120 }}
          className="relative group mb-6"
        >
          <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500 to-purple-600 rounded-3xl blur-md opacity-70 group-hover:opacity-100 transition duration-500 animate-pulse" />
          <div className="relative w-28 h-28 md:w-36 md:h-36 rounded-3xl bg-zinc-950 border border-cyan-500/40 overflow-hidden shadow-2xl flex items-center justify-center">
            <img 
              src={appLogo} 
              alt="IntelliSheet AI Logo" 
              className="w-full h-full object-cover transform scale-105"
            />
          </div>
        </motion.div>

        {/* App Title */}
        <motion.h1 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={cn(
            "text-3xl md:text-5xl font-black tracking-wider bg-clip-text text-transparent bg-gradient-to-r",
            theme === 'dark' 
              ? "from-cyan-300 via-white to-purple-400" 
              : "from-slate-900 via-cyan-800 to-indigo-950"
          )}
        >
          INTELLISHEET
        </motion.h1>

        <p className={cn("text-xs mt-2 font-medium tracking-wide", theme === 'dark' ? "text-zinc-400" : "text-slate-600")}>
          Next-Gen Academic & Competitive Study Engine
        </p>

        {/* Microchip Progress Bar */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="w-full mt-8 space-y-2"
        >
          <div className="flex justify-between items-center text-[10px] font-mono text-cyan-500 dark:text-cyan-400">
            <span>{progress < 40 ? "BOOTING NEURAL CORE..." : progress < 85 ? "LOADING KNOWLEDGE MODELS..." : "SYSTEM READY"}</span>
            <span className="font-bold">{progress}%</span>
          </div>
          <div className={cn(
            "w-full h-1.5 rounded-full overflow-hidden border",
            theme === 'dark' ? "bg-zinc-900/80 border-white/10" : "bg-slate-200 border-slate-300"
          )}>
            <motion.div 
              className="h-full bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 rounded-full"
              style={{ width: `${progress}%` }}
              transition={{ ease: "easeOut" }}
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export const downloadAsHTML = (title: string, markdownContent: string) => {
  // Extract display math $$ ... $$ and \[ ... \]
  const displayMaths: string[] = [];
  let placeholderMd = markdownContent.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    displayMaths.push(math);
    return `@@MATH_DISPLAY_${displayMaths.length - 1}@@`;
  });
  placeholderMd = placeholderMd.replace(/\\\[([\s\S]+?)\\\]/g, (_, math) => {
    displayMaths.push(math);
    return `@@MATH_DISPLAY_${displayMaths.length - 1}@@`;
  });

  // Extract inline math $ ... $ and \( ... \)
  const inlineMaths: string[] = [];
  placeholderMd = placeholderMd.replace(/\$([^\$\n]+?)\$/g, (_, math) => {
    inlineMaths.push(math);
    return `@@MATH_INLINE_${inlineMaths.length - 1}@@`;
  });
  placeholderMd = placeholderMd.replace(/\\\(([\s\S]+?)\\\)/g, (_, math) => {
    inlineMaths.push(math);
    return `@@MATH_INLINE_${inlineMaths.length - 1}@@`;
  });

  let parsedBody = '';
  try {
    parsedBody = marked.parse(placeholderMd) as string;
  } catch (e) {
    parsedBody = placeholderMd.replace(/\n/g, '<br/>');
  }

  // Restore & pre-render display math with KaTeX
  displayMaths.forEach((math, idx) => {
    try {
      const rendered = katex.renderToString(math.trim(), { displayMode: true, throwOnError: false });
      const placeholder = `@@MATH_DISPLAY_${idx}@@`;
      const pRegex = new RegExp(`<p>\\s*${placeholder}\\s*<\\/p>`, 'g');
      if (pRegex.test(parsedBody)) {
        parsedBody = parsedBody.replace(pRegex, `<div class="math-display-wrapper">${rendered}</div>`);
      } else {
        parsedBody = parsedBody.split(placeholder).join(rendered);
      }
    } catch (err) {
      parsedBody = parsedBody.split(`@@MATH_DISPLAY_${idx}@@`).join(`$$${math}$$`);
    }
  });

  // Restore & pre-render inline math with KaTeX
  inlineMaths.forEach((math, idx) => {
    try {
      const rendered = katex.renderToString(math.trim(), { displayMode: false, throwOnError: false });
      parsedBody = parsedBody.split(`@@MATH_INLINE_${idx}@@`).join(rendered);
    } catch (err) {
      parsedBody = parsedBody.split(`@@MATH_INLINE_${idx}@@`).join(`$${math}$`);
    }
  });

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - IntelliSheet AI</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap');
    
    *, *::before, *::after { box-sizing: border-box; }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #f1f5f9;
      color: #0f172a;
      line-height: 1.7;
      margin: 0;
      padding: 40px 20px;
    }

    .container {
      max-width: 920px;
      margin: 0 auto;
      background: #ffffff;
      padding: 48px 56px;
      border-radius: 24px;
      box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
      border: 1px solid #cbd5e1;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 20px;
      margin-bottom: 36px;
    }

    .header-brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .header-title {
      font-size: 24px;
      font-weight: 900;
      letter-spacing: -0.02em;
      color: #0f172a;
      margin: 0;
    }

    .header-badge {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      background: #e0f2fe;
      color: #0369a1;
      padding: 6px 14px;
      border-radius: 9999px;
      border: 1px solid #bae6fd;
    }

    h1 { font-size: 28px; font-weight: 800; color: #0f172a; margin-top: 32px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; }
    h2 { font-size: 22px; font-weight: 700; color: #0369a1; margin-top: 28px; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px; }
    h3 { font-size: 18px; font-weight: 600; color: #334155; margin-top: 24px; }
    h4 { font-size: 16px; font-weight: 600; color: #475569; margin-top: 20px; }
    p { margin-bottom: 16px; font-size: 15px; color: #334155; }
    ul, ol { padding-left: 24px; margin-bottom: 20px; color: #334155; }
    li { margin-bottom: 8px; font-size: 15px; }

    code {
      font-family: 'JetBrains Mono', monospace;
      background: #f1f5f9;
      color: #0284c7;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 13.5px;
      border: 1px solid #e2e8f0;
    }

    pre {
      background: #0f172a;
      color: #f8fafc;
      padding: 20px 24px;
      border-radius: 14px;
      overflow-x: auto;
      font-family: 'JetBrains Mono', monospace;
      font-size: 14px;
      line-height: 1.6;
      margin: 20px 0;
      border: 1px solid #1e293b;
    }

    pre code {
      background: transparent;
      color: inherit;
      padding: 0;
      border: none;
    }

    blockquote {
      border-left: 4px solid #0284c7;
      background: #f0f9ff;
      padding: 14px 20px;
      margin: 24px 0;
      border-radius: 0 12px 12px 0;
      font-style: italic;
      color: #0369a1;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 24px 0;
      font-size: 14px;
    }

    th, td {
      border: 1px solid #cbd5e1;
      padding: 12px 16px;
      text-align: left;
    }

    th {
      background-color: #f8fafc;
      font-weight: 700;
      color: #0f172a;
    }

    tr:nth-child(even) {
      background-color: #f8fafc;
    }

    hr {
      border: 0;
      height: 1px;
      background: #e2e8f0;
      margin: 32px 0;
    }

    .footer {
      margin-top: 48px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 12px;
      color: #94a3b8;
    }

    .math-display-wrapper {
      margin: 20px 0;
      overflow-x: auto;
      overflow-y: hidden;
      padding: 14px;
      background: #f8fafc;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      text-align: center;
    }

    .katex-display {
      margin: 0 !important;
    }

    @media print {
      body { background: white; padding: 0; }
      .container { border: none; box-shadow: none; padding: 0; max-width: 100%; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-brand">
        <h1 class="header-title" style="margin:0; border:none; padding:0;">${title}</h1>
      </div>
      <span class="header-badge">IntelliSheet AI</span>
    </div>
    
    <div class="content">
      ${parsedBody}
    </div>

    <div class="footer">
      Generated with IntelliSheet AI OS &bull; Next-Gen Academic & Competitive Study Engine
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeFilename = title.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'intellisheet_notes';
  link.download = `${safeFilename}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const MarkdownRenderer = ({ content, title }: { content: string; title?: string }) => {
  const { theme } = React.useContext(ThemeContext);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    downloadAsHTML(title || "IntelliSheet_Notes", content);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className={cn(
        "flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all no-print",
        theme === 'dark' ? "bg-zinc-950/80 border-white/10" : "bg-slate-100/90 border-slate-300/80 shadow-sm"
      )}>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
          <span className={cn("text-xs font-mono font-bold tracking-wider uppercase", theme === 'dark' ? "text-cyan-400" : "text-cyan-800")}>
            {title || "Study Material"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer",
              copied 
                ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400"
                : (theme === 'dark' ? "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50")
            )}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className={cn(
              "flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer shadow-sm",
              theme === 'dark' 
                ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/30" 
                : "bg-cyan-600 border-cyan-600 text-white hover:bg-cyan-700"
            )}
            title="Download formatted HTML file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download HTML</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer",
              theme === 'dark' ? "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
            )}
            title="Print or Save as PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      <div 
        className={cn(
          "prose max-w-none transition-colors duration-300",
          theme === 'dark'
            ? "prose-invert prose-p:text-zinc-300 prose-headings:text-cyan-400 prose-a:text-cyan-400 prose-strong:text-white prose-code:text-cyan-300 prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-white/10 prose-td:border-white/10 prose-th:border-white/10 prose-table:border-white/10 prose-table:border"
            : "prose-slate prose-p:text-slate-800 prose-headings:text-cyan-800 prose-a:text-cyan-700 prose-strong:text-slate-900 prose-code:text-cyan-800 prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:border prose-pre:border-slate-800 prose-td:border-slate-300 prose-th:border-slate-300 prose-table:border-slate-300 prose-table:border"
        )}
      >
        <ReactMarkdown
          remarkPlugins={[remarkMath, remarkGfm]}
          rehypePlugins={[rehypeKatex]}
        >
          {content}
        </ReactMarkdown>
      </div>
    </div>
  );
};

const AvatarImage = ({ prefs, className }: { prefs: UserPreferences; className?: string }) => {
  if (prefs.customAvatar) {
    return <img src={prefs.customAvatar} alt="Custom Avatar" className={cn("object-cover", className)} />;
  }
  return (
    <img 
      src={`https://api.dicebear.com/7.x/${prefs.avatarStyle || 'avataaars'}/svg?seed=${prefs.avatarSeed || 'Felix'}`} 
      alt="Avatar" 
      className={className} 
    />
  );
};

const LoginModal = ({ isOpen, onClose, userPrefs, onUpdatePrefs }: { isOpen: boolean, onClose: () => void, userPrefs: UserPreferences, onUpdatePrefs: (prefs: UserPreferences) => void }) => {
  const [localPrefs, setLocalPrefs] = useState(userPrefs);

  if (!isOpen) return null;

  const handleSave = () => {
    onUpdatePrefs(localPrefs);
    onClose();
  };

  const handleRandomSeed = () => {
    const randomSeeds = ['Aiden', 'Mia', 'Felix', 'Max', 'Luna', 'Oliver', 'Bella', 'Leo', 'Zoe', 'Simba', 'Loki', 'Milo', 'Cleo'];
    const idx = Math.floor(Math.random() * randomSeeds.length);
    setLocalPrefs({ ...localPrefs, customAvatar: undefined, avatarSeed: randomSeeds[idx] + Math.floor(Math.random() * 100) });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalPrefs({ ...localPrefs, customAvatar: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-md glass-card p-8 space-y-8"
      >
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-purple-500/20 rounded-2xl flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-purple-400" />
          </div>
        </div>

        <div className="text-center space-y-2">
          <h2 className="text-3xl font-black text-white">Your Profile</h2>
          <p className="text-zinc-500 text-sm font-medium">Customize your avatar for IntelliSheet</p>
        </div>

        <div className="space-y-6">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-20 h-20 bg-zinc-900 rounded-2xl flex items-center justify-center overflow-hidden border border-white/10 relative group">
                  <AvatarImage prefs={localPrefs} className="w-full h-full" />
                  <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                    <FileUp className="w-6 h-6 text-white" />
                    <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>
                <div className="w-full grid grid-cols-2 gap-2">
                  <select
                    value={localPrefs.avatarStyle || 'avataaars'}
                    onChange={e => setLocalPrefs({ ...localPrefs, customAvatar: undefined, avatarStyle: e.target.value })}
                    className="bg-zinc-950 border border-white/5 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    <option value="avataaars">Avataaars</option>
                    <option value="bottts">Robots</option>
                    <option value="pixel-art">Pixel Art</option>
                    <option value="adventurer">Adventurer</option>
                    <option value="lorelei">Anime</option>
                    <option value="fun-emoji">Fun Emoji</option>
                    <option value="notionists">Notionists</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleRandomSeed}
                    className="flex items-center justify-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-zinc-300 hover:text-white rounded-xl px-3 py-2 text-xs font-bold transition-all"
                  >
                    <Dice5 className="w-4 h-4" /> Random PFP
                  </button>
                </div>
              </div>

              <div className="space-y-2 mt-6">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Username</label>
                <input 
                  type="text" 
                  value={localPrefs.username || 'Guest User'} 
                  onChange={e => setLocalPrefs({ ...localPrefs, username: e.target.value })}
                  placeholder="Enter your username" 
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50" 
                />
              </div>

              <NeonButton variant="accent" className="w-full py-4 mt-6" onClick={handleSave}>
                Save Changes
              </NeonButton>
        </div>
      </motion.div>
    </div>
  );
};

const SetupModal = ({ onComplete }: { onComplete: (prefs: UserPreferences) => void }) => {
  const { theme } = React.useContext(ThemeContext);
  const [prefs, setPrefs] = useState<UserPreferences>({
    type: 'academic',
    country: 'India',
    board: 'CBSE',
    grade: 'Grade 10',
    subjects: [],
    avatarStyle: 'avataaars',
    avatarSeed: 'Felix',
    username: 'Guest Scholar',
    competitiveTarget: 'None'
  });

  const handleGradeChange = (newGrade: string) => {
    let newBoard = prefs.board;
    if (newGrade === 'Undergraduate') {
      newBoard = 'CSE';
    } else {
      newBoard = 'CBSE';
    }
    setPrefs({ ...prefs, grade: newGrade, board: newBoard });
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/80 backdrop-blur-xl">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-2xl glass-card p-10 space-y-10 border border-white/10"
      >
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-cyan-500/20 rounded-3xl flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(34,211,238,0.2)]">
            <GraduationCap className="w-10 h-10 text-cyan-400" />
          </div>
          <h2 className="text-4xl font-black text-white tracking-tight">Personalize Your Journey</h2>
          <p className="text-zinc-400 text-sm font-medium">Select your grade and curriculum to unlock personalized notes, tests, and learning stats.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-3">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Account Type</label>
            <select 
              value={prefs.type}
              onChange={(e) => setPrefs({...prefs, type: e.target.value as any})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
            >
              <option value="academic">Academic</option>
              <option value="competitive">Competitive</option>
            </select>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Country</label>
            <select 
              value={prefs.country}
              onChange={(e) => setPrefs({...prefs, country: e.target.value})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
            >
              {COUNTRY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Grade / Level</label>
            <select 
              value={prefs.grade}
              onChange={(e) => handleGradeChange(e.target.value)}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
            >
              {GRADE_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
              {prefs.grade === 'Undergraduate' ? 'Undergraduate Course' : 'School Board'}
            </label>
            <select 
              value={prefs.board}
              onChange={(e) => setPrefs({...prefs, board: e.target.value})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
            >
              {prefs.grade === 'Undergraduate' ? (
                UNDERGRAD_BOARD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)
              ) : (
                ACADEMIC_BOARD_OPTIONS.map(b => <option key={b} value={b}>{b}</option>)
              )}
            </select>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Target Competitive Exam (Optional)</label>
            <select 
              value={prefs.competitiveTarget || 'None'}
              onChange={(e) => setPrefs({...prefs, competitiveTarget: e.target.value})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
            >
              <option value="None">None</option>
              {COMPETITIVE_EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </div>
        </div>

        <NeonButton onClick={() => onComplete(prefs)} className="w-full py-5 text-lg">
          Start Learning <ArrowRight className="w-5 h-5" />
        </NeonButton>
      </motion.div>
    </div>
  );
};

const Profile = ({ stats, userPrefs, onUpdatePrefs }: { stats: UserStats, userPrefs: UserPreferences, onUpdatePrefs: (prefs: UserPreferences) => void }) => {
  const [localPrefs, setLocalPrefs] = useState(userPrefs);

  const handleGradeChange = (newGrade: string) => {
    let newBoard = localPrefs.board;
    if (newGrade === 'Undergraduate') {
      newBoard = 'CSE';
    } else {
      if (!['CBSE', 'ICSE', 'State Board', 'IB'].includes(localPrefs.board)) {
        newBoard = 'CBSE';
      }
    }
    setLocalPrefs({ ...localPrefs, grade: newGrade, board: newBoard });
  };

  const handleRandomSeed = () => {
    const randomSeeds = ['Aiden', 'Mia', 'Felix', 'Max', 'Luna', 'Oliver', 'Bella', 'Leo', 'Zoe', 'Simba', 'Loki', 'Milo', 'Cleo'];
    const idx = Math.floor(Math.random() * randomSeeds.length);
    setLocalPrefs({ ...localPrefs, customAvatar: undefined, avatarSeed: randomSeeds[idx] + Math.floor(Math.random() * 100) });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalPrefs({ ...localPrefs, customAvatar: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <GlassCard className="lg:col-span-2 p-10 space-y-10 border border-white/5">
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className="w-24 h-24 rounded-3xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center relative group overflow-hidden">
              <AvatarImage prefs={localPrefs} className="w-20 h-20" />
              <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                <FileUp className="w-6 h-6 text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>
            <div className="flex-1 space-y-4">
              <div>
                <h2 className="text-3xl font-black text-white">Profile & Settings</h2>
                <p className="text-zinc-400 font-medium text-sm">Manage your account credentials and personal preferences</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={localPrefs.avatarStyle || 'avataaars'}
                  onChange={e => setLocalPrefs({ ...localPrefs, customAvatar: undefined, avatarStyle: e.target.value })}
                  className="bg-zinc-950 border border-white/5 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
                >
                  <option value="avataaars">Avataaars Style</option>
                  <option value="bottts">Robots Style</option>
                  <option value="pixel-art">Pixel Art Style</option>
                  <option value="adventurer">Adventurer</option>
                  <option value="lorelei">Anime</option>
                  <option value="fun-emoji">Fun Emoji</option>
                  <option value="notionists">Notionists</option>
                </select>
                <button
                  type="button"
                  onClick={handleRandomSeed}
                  className="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-zinc-400 hover:text-white rounded-lg px-3 py-1.5 text-xs font-bold transition-all"
                >
                  <Dice5 className="w-4 h-4" /> Random Avatar
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            <h3 className="text-xl font-bold text-white">Personal Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Username</label>
                <input 
                  type="text"
                  value={localPrefs.username || 'Guest User'}
                  onChange={e => setLocalPrefs({ ...localPrefs, username: e.target.value })}
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50"
                  placeholder="Enter username"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Account Type</label>
                <select 
                  value={localPrefs.type}
                  onChange={e => setLocalPrefs({...localPrefs, type: e.target.value as any})}
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
                >
                  <option value="academic">Academic</option>
                  <option value="competitive">Competitive</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Country</label>
                <select 
                  value={localPrefs.country}
                  onChange={e => setLocalPrefs({...localPrefs, country: e.target.value})}
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
                >
                  {COUNTRY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Grade / Level</label>
                <select 
                  value={localPrefs.grade}
                  onChange={e => handleGradeChange(e.target.value)}
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
                >
                  {GRADE_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                  {localPrefs.grade === 'Undergraduate' ? 'Undergraduate Course' : 'School Board'}
                </label>
                <select 
                  value={localPrefs.board}
                  onChange={e => setLocalPrefs({...localPrefs, board: e.target.value})}
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
                >
                  {localPrefs.grade === 'Undergraduate' ? (
                    UNDERGRAD_BOARD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)
                  ) : (
                    ACADEMIC_BOARD_OPTIONS.map(b => <option key={b} value={b}>{b}</option>)
                  )}
                </select>
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Target Competitive Exam (Optional)</label>
                <select 
                  value={localPrefs.competitiveTarget || 'None'}
                  onChange={e => setLocalPrefs({...localPrefs, competitiveTarget: e.target.value})}
                  className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/50 appearance-none"
                >
                  <option value="None">None</option>
                  {COMPETITIVE_EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
            </div>
            <div>
              <NeonButton onClick={() => onUpdatePrefs(localPrefs)} variant="accent" className="px-10">Save Profile</NeonButton>
            </div>
          </div>
        </GlassCard>

        <div className="space-y-8">
          <GlassCard className="p-8 space-y-6">
            <h3 className="text-xl font-bold text-white">Your Progress</h3>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-zinc-400">Level {stats.level}</span>
                <span className="text-sm font-bold text-zinc-400">{stats.xp % 200}/200 XP</span>
              </div>
              <div className="h-3 bg-zinc-950 rounded-full overflow-hidden p-0.5 border border-white/5">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${(stats.xp % 200) / 2}%` }}
                  className="h-full bg-gradient-to-r from-purple-500 to-pink-600 rounded-full shadow-[0_0_15px_rgba(168,85,247,0.5)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-zinc-950 border border-white/5 text-center">
                  <p className="text-2xl font-black text-white">{stats.xp / 50}</p>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">Actions Taken</p>
                </div>
                <div className="p-4 rounded-2xl bg-zinc-950 border border-white/5 text-center">
                  <p className="text-2xl font-black text-white">{stats.xp} XP</p>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">Total Score</p>
                </div>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-8 space-y-6">
            <h3 className="text-xl font-bold text-white">Badges Earned</h3>
            {stats.badges && stats.badges.length > 0 ? (
              <div className="grid grid-cols-2 gap-3">
                {stats.badges.map((badge) => (
                  <div key={badge} className="p-3 rounded-2xl bg-cyan-900/20 border border-cyan-500/10 flex flex-col items-center justify-center text-center space-y-2">
                    <div className="w-10 h-10 rounded-full bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20">
                      <Award className="w-5 h-5 text-cyan-400" />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-200">{badge}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
                  <Award className="w-8 h-8 text-zinc-700" />
                </div>
                <p className="text-zinc-500 text-sm font-medium">Start using IntelliSheet to earn badges!</p>
              </div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

const SubjectChapterGrid = ({ subjects, selectedChapters, onToggle }: { subjects: any[], selectedChapters: string[], onToggle: (id: string) => void }) => {
  const { theme } = React.useContext(ThemeContext);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSubjects = subjects.map(s => ({
    ...s,
    chapters: s.chapters.filter((c: string) => c.toLowerCase().includes(searchQuery.toLowerCase()))
  })).filter(s => s.chapters.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold theme-subtext uppercase tracking-widest">Select Subjects & Chapters</h3>
          <p className="text-xs theme-subtext">Choose subjects and expand to select specific chapters</p>
        </div>
        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Search chapters..." 
            className="theme-input pl-10 py-2 text-sm"
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>
      
      <div className="space-y-3">
        {(searchQuery ? filteredSubjects : subjects).map(subject => (
          <div key={subject.name} className="space-y-3">
            <button 
              onClick={() => setExpandedSubject(expandedSubject === subject.name ? null : subject.name)}
              className={cn(
                "w-full flex items-center justify-between p-4 rounded-2xl transition-all border",
                expandedSubject === subject.name 
                  ? "border-purple-500/50 bg-purple-500/5" 
                  : theme === 'dark' ? "bg-zinc-950/50 border-white/5 hover:border-white/10" : "bg-white border-black/5 hover:border-black/10 shadow-sm"
              )}
            >
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
                  subject.chapters.some((c: string) => selectedChapters.includes(c)) ? "bg-purple-500 border-purple-500" : "border-zinc-700"
                )}>
                  {subject.chapters.some((c: string) => selectedChapters.includes(c)) && <CheckCircle2 className="w-3 h-3 text-white" />}
                </div>
                <span className={cn("font-bold", theme === 'dark' ? "text-white" : "text-zinc-900")}>{subject.name}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                  {subject.chapters.filter((c: string) => selectedChapters.includes(c)).length} chapters selected
                </span>
                {expandedSubject === subject.name ? <ChevronLeft className="w-4 h-4 -rotate-90" /> : <ChevronRight className="w-4 h-4 rotate-90" />}
              </div>
            </button>

            <AnimatePresence>
              {expandedSubject === subject.name && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 px-4"
                >
                  {subject.chapters.map((chapter: string) => (
                    <button
                      key={chapter}
                      onClick={() => onToggle(chapter)}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border transition-all text-left",
                        selectedChapters.includes(chapter) 
                          ? "bg-purple-500/10 border-purple-500/50 text-cyan-400" 
                          : theme === 'dark' ? "bg-zinc-950 border-white/5 text-zinc-500 hover:border-white/10" : "bg-white border-black/5 text-zinc-500 hover:border-black/10"
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full border flex items-center justify-center",
                        selectedChapters.includes(chapter) ? "bg-purple-500 border-purple-500" : "border-zinc-700"
                      )}>
                        {selectedChapters.includes(chapter) && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
                      </div>
                      <span className="text-xs font-bold">{chapter}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Modules ---

const AcademicNotes = ({ userPrefs, onComplete }: { userPrefs: UserPreferences, onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [form, setForm] = useState({
    country: userPrefs.country,
    board: userPrefs.board,
    grade: userPrefs.grade,
  });
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  const subjects = getAcademicSubjects(form.country, form.board, form.grade);

  useEffect(() => {
    setSelectedChapters([]);
  }, [form.country, form.board, form.grade]);

  const handleGenerate = async () => {
    if (selectedChapters.length === 0) return;
    setLoading(true);
    setError(null);
    const prompt = `Generate ELITE GRADE, comprehensive academic notes for:
    Country: ${form.country}
    Board: ${form.board}
    Grade: ${form.grade}
    Chapters: ${selectedChapters.join(', ')}
    
    You are an expert educator. Provide top-tier, highly structured notes.
    Include:
    1. Deep-dive Key Concepts with clear explanations.
    2. Important Formulas (use LaTeX for all math \`$$...$$\` or \`$..$\`).
    3. High-Yield Questions (VIQs) with step-by-step solutions.
    4. Previous Year Questions (PYQs) analysis and trends.
    5. Mnemonic devices or memory aids where applicable.
    Format beautifully in Markdown. Use markdown tables for summaries and comparisons. Use bold text for emphasis.`;
    
    try {
      const content = await generateAIContent(prompt);
      setResult(content);
      onComplete({ ...form, chapters: selectedChapters, content });
    } catch (e: any) {
      setError(e.message || "Failed to generate notes. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12">
      <GlassCard className="p-10 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">Academic Notes Generator</h2>
          <p className="theme-subtext">Choose country, board, and topics for your notes</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <FallbackNotice isFallback={isAcademicFallback(form.country, form.board, form.grade)} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Country *</label>
            <select 
              value={form.country} 
              onChange={e => setForm({...form, country: e.target.value})}
              className="theme-input"
            >
              <option value="">Select country</option>
              {COUNTRY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
              {form.grade === 'Undergraduate' ? 'Undergraduate Course' : 'Board'}
            </label>
            <select 
              value={form.board} 
              onChange={e => setForm({...form, board: e.target.value})}
              className="theme-input"
            >
              <option value="">Select board/course</option>
              {form.grade === 'Undergraduate' 
                ? UNDERGRAD_BOARD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)
                : ACADEMIC_BOARD_OPTIONS.map(b => <option key={b} value={b}>{b}</option>)
              }
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Grade</label>
            <select 
              value={form.grade} 
              onChange={e => setForm({...form, grade: e.target.value})}
              className="theme-input"
            >
              <option value="">Select grade</option>
              {GRADE_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        <SubjectChapterGrid 
          subjects={subjects} 
          selectedChapters={selectedChapters} 
          onToggle={(id) => setSelectedChapters(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])} 
        />
        
        <NeonButton onClick={handleGenerate} disabled={loading || selectedChapters.length === 0} className="w-full py-5">
          {loading ? <Loader message="Crafting your cosmic notes..." /> : <><Sparkles className="w-6 h-6" /> Generate Notes</>}
        </NeonButton>
      </GlassCard>

      {result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="p-10 lg:p-16">
            <MarkdownRenderer content={result} />
          </GlassCard>
        </motion.div>
      )}
    </div>
  );
};

const CompetitiveNotes = ({ userPrefs, onComplete }: { userPrefs: UserPreferences, onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [form, setForm] = useState({
    country: userPrefs.country,
    exam: userPrefs.competitiveTarget && userPrefs.competitiveTarget !== 'None' ? userPrefs.competitiveTarget : 'JEE',
    year: '2025',
  });
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  const subjects = getCompetitiveSubjects(form.country, form.exam);

  useEffect(() => {
    setSelectedChapters([]);
  }, [form.country, form.exam]);

  const handleGenerate = async () => {
    if (selectedChapters.length === 0) return;
    setLoading(true);
    setError(null);
    const prompt = `Generate ELITE GRADE, advanced competitive exam notes for:
    Country: ${form.country}
    Exam: ${form.exam}
    Target Year: ${form.year}
    Chapters: ${selectedChapters.join(', ')}
    
    You are a top-tier coach for competitive exams.
    Include:
    1. Advanced Theory & Complex Derivations.
    2. Common Pitfalls, Traps, and Misconceptions.
    3. Elite-Level Questions (Level 2 & 3) with elegant solutions.
    4. Previous Year Questions (PYQs) Analysis & Shortcuts.
    5. Time-saving tricks and mental math strategies.
    Format beautifully in Markdown with clear headings, LaTeX for math, and structured blocks.`;
    
    try {
      const content = await generateAIContent(prompt);
      setResult(content);
      onComplete({ ...form, chapters: selectedChapters, content });
    } catch (e: any) {
      setError(e.message || "Failed to generate notes. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <GlassCard className="p-10 space-y-10">
          <div className="space-y-4">
            <h2 className="text-3xl theme-heading">Select Your Exam</h2>
            <p className="theme-subtext">Choose your exam and target year</p>
          </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          <FallbackNotice isFallback={isCompetitiveFallback(form.country, form.exam)} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Country *</label>
              <select 
                value={form.country} 
                onChange={e => setForm({...form, country: e.target.value})}
                className="theme-input"
              >
                <option value="">Select country</option>
                {COUNTRY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Exam *</label>
              <select 
                value={form.exam} 
                onChange={e => setForm({...form, exam: e.target.value})}
                className="theme-input"
              >
                <option value="">Select exam</option>
                {COMPETITIVE_EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Target Year</label>
              <select 
                value={form.year} 
                onChange={e => setForm({...form, year: e.target.value})}
                className="theme-input"
              >
                <option value="">Select year</option>
                <option>2026</option>
                <option>2025</option>
                <option>2024</option>
                <option>2023</option>
                <option>2022</option>
                <option>2021</option>
                <option>2020</option>
                <option>2019</option>
                <option>2018</option>
                <option>2017</option>
                <option>2016</option>
              </select>
            </div>
          </div>

          <SubjectChapterGrid 
            subjects={subjects} 
            selectedChapters={selectedChapters} 
            onToggle={(id) => setSelectedChapters(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])} 
          />
          
          <NeonButton onClick={handleGenerate} disabled={loading || selectedChapters.length === 0} className="w-full py-5" variant="accent">
            {loading ? <Loader message="Analyzing exam patterns..." /> : <><BrainCircuit className="w-6 h-6" /> Generate Notes</>}
          </NeonButton>
        </GlassCard>

        <GlassCard className="p-10 space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl theme-heading">Generated Notes</h2>
            <p className="theme-subtext text-sm">Your advanced study material will appear here</p>
          </div>
          {result ? (
            <div className="overflow-y-auto max-h-[800px] custom-scrollbar pr-4">
              <MarkdownRenderer content={result} />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-zinc-700" />
              </div>
              <p className="text-zinc-500 text-sm font-medium">Select exam parameters and click Generate Notes to begin</p>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
};

const FormulaSheet = ({ userPrefs, onComplete }: { userPrefs: UserPreferences, onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [form, setForm] = useState({
    type: userPrefs.type,
    country: userPrefs.country,
    board: userPrefs.board,
    grade: userPrefs.grade,
  });
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  const subjects = form.type === 'academic' 
    ? getAcademicSubjects(form.country, form.board, form.grade)
    : getCompetitiveSubjects(form.country, form.board);

  useEffect(() => {
    setSelectedChapters([]);
  }, [form.type, form.country, form.board, form.grade]);

  const handleGenerate = async () => {
    if (selectedChapters.length === 0) return;
    setLoading(true);
    setError(null);
    const prompt = `Generate an ELITE GRADE, highly organized formula sheet for:
    Type: ${form.type}
    Country: ${form.country}
    Board/Exam: ${form.board}
    Grade: ${form.grade}
    Chapters: ${selectedChapters.join(', ')}
    
    Include:
    1. Exhaustive list of all major and minor formulas (use LaTeX formatting).
    2. Precise variable definitions and standard units for each formula.
    3. Dimensional formulas where applicable.
    4. Important constants and conversion factors related to the chapters.
    5. Conditions or constraints for when each formula is valid.
    Format beautifully in Markdown with tables or clear sections.`;
    
    try {
      const content = await generateAIContent(prompt);
      setResult(content);
      onComplete({ ...form, chapters: selectedChapters, content });
    } catch (e: any) {
      setError(e.message || "Failed to generate formula sheet. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-12">
      <GlassCard className="p-10 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">Formula Sheet Generator</h2>
          <p className="theme-subtext">Choose type and topics for your formula sheet</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {form.type === 'academic' 
          ? <FallbackNotice isFallback={isAcademicFallback(form.country, form.board, form.grade)} />
          : <FallbackNotice isFallback={isCompetitiveFallback(form.country, form.board)} />
        }

        <div className="space-y-8">
          <h3 className="text-sm theme-heading">Select Your Configuration</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Type *</label>
              <select 
                value={form.type} 
                onChange={e => setForm({...form, type: e.target.value as any})}
                className="theme-input"
              >
                <option value="academic">Academic</option>
                <option value="competitive">Competitive</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Country *</label>
              <select 
                value={form.country} 
                onChange={e => setForm({...form, country: e.target.value})}
                className="theme-input"
              >
                <option value="">Select country</option>
                {COUNTRY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{form.type === 'academic' ? (form.grade === 'Undergraduate' ? 'Course' : 'Board') : 'Exam'}</label>
              <select 
                value={form.board} 
                onChange={e => setForm({...form, board: e.target.value})}
                className="theme-input"
              >
                <option value="">Select Option</option>
                {form.type === 'competitive' 
                  ? COMPETITIVE_EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)
                  : (form.grade === 'Undergraduate' 
                      ? UNDERGRAD_BOARD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)
                      : ACADEMIC_BOARD_OPTIONS.map(b => <option key={b} value={b}>{b}</option>)
                    )
                }
              </select>
            </div>
            {form.type === 'academic' && (
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Grade</label>
                <select 
                  value={form.grade} 
                  onChange={e => setForm({...form, grade: e.target.value})}
                  className="theme-input"
                >
                  <option value="">Select grade</option>
                  {GRADE_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>

        <SubjectChapterGrid 
          subjects={subjects} 
          selectedChapters={selectedChapters} 
          onToggle={(id) => setSelectedChapters(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])} 
        />
        
        <NeonButton onClick={handleGenerate} disabled={loading || selectedChapters.length === 0} className="w-full py-5">
          {loading ? <Loader message="Extracting formulas..." /> : <><FileText className="w-6 h-6" /> Generate Formula Sheet</>}
        </NeonButton>
      </GlassCard>

      {result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="p-10 lg:p-16">
            <MarkdownRenderer content={result} />
          </GlassCard>
        </motion.div>
      )}
    </div>
  );
};

const TestGenerator = ({ userPrefs, onComplete }: { userPrefs: UserPreferences, onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testData, setTestData] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [form, setForm] = useState({
    mode: userPrefs.type,
    exam: userPrefs.board,
    testType: 'Mock Test',
    difficulty: 'Hard',
    numQuestions: 10,
    timeLimit: 20
  });
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  const subjects = form.mode === 'academic' 
    ? getAcademicSubjects(userPrefs.country, form.exam, userPrefs.grade)
    : getCompetitiveSubjects(userPrefs.country, form.exam);

  useEffect(() => {
    setSelectedChapters([]);
  }, [form.mode, form.exam, userPrefs.country, userPrefs.grade]);

  useEffect(() => {
    let timer: any;
    if (form.timeLimit > 0) {
      if (testData && timeLeft > 0 && !isFinished) {
        timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
      } else if (timeLeft === 0 && testData && !isFinished) {
        handleFinish();
      }
    }
    return () => clearInterval(timer);
  }, [timeLeft, testData, isFinished, form.timeLimit]);

  const handleGenerate = async () => {
    if (selectedChapters.length === 0) return;
    setLoading(true);
    setError(null);
    const prompt = `Generate an ELITE GRADE ${form.testType} for:
    Mode: ${form.mode}
    Exam/Board: ${form.exam}
    Chapters: ${selectedChapters.join(', ')}
    Number of Questions: ${form.numQuestions}
    Difficulty: ${form.difficulty}
    
    Create highly challenging, conceptual, and application-based questions.
    Return ONLY a JSON array of objects with this exact structure:
    [
      {
        "id": 1,
        "question": "Question text here (can include LaTeX)",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "Option A",
        "explanation": "Detailed step-by-step explanation of why this is correct and why others are wrong."
      }
    ]`;
    
    try {
      const content = await generateAIContent(prompt, "You are a test generator. Return ONLY valid JSON.");
      let parsed;
      try {
        parsed = extractJSON(content);
      } catch (parseErr) {
        console.warn("Test Generation JSON parse failed, utilizing fallback content generator:", parseErr);
        const fallback = generateFallbackContent(prompt, "You are a test generator. Return ONLY valid JSON.");
        parsed = extractJSON(fallback);
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Invalid output format generated");
      setTestData(parsed);
      setTimeLeft(form.timeLimit * 60);
    } catch (e: any) {
      console.error("Test Generation Error", e);
      setError(e.message || "Failed to generate test. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = () => {
    setIsFinished(true);
    onComplete({ ...form, testData, answers, score: calculateScore() });
  };

  const calculateScore = () => {
    let score = 0;
    testData.forEach((q: any, idx: number) => {
      if (answers[idx] === q.correctAnswer) score++;
    });
    return score;
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  if (testData && !isFinished) {
    return (
      <div className="space-y-8">
        <div className="flex items-center justify-between bg-black/40 backdrop-blur-xl p-6 rounded-3xl border border-white/5 sticky top-0 z-20">
          <div className="flex items-center gap-6">
            {form.timeLimit > 0 && (
              <>
                <div className="flex items-center gap-3 px-6 py-3 bg-zinc-900/50 rounded-2xl border border-white/5">
                  <Timer className="w-5 h-5 text-cyan-400" />
                  <span className="font-mono text-2xl font-black text-white tracking-wider">{formatTime(timeLeft)}</span>
                </div>
                <div className="h-8 w-px bg-white/5" />
              </>
            )}
            <div className="text-zinc-500 font-bold text-sm uppercase tracking-widest">
              Question <span className="text-white">{currentQuestion + 1}</span> / {testData.length}
            </div>
          </div>
          <NeonButton onClick={handleFinish} variant="accent" className="px-8">Submit Test</NeonButton>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-3 space-y-8">
            <GlassCard className="p-10 lg:p-16 min-h-[400px] flex flex-col justify-center">
              <motion.div
                key={currentQuestion}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-12"
              >
                <h3 className="text-2xl lg:text-3xl font-bold leading-tight text-white">{testData[currentQuestion].question}</h3>
                <div className="grid grid-cols-1 gap-4">
                  {testData[currentQuestion].options.map((opt: string, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setAnswers({...answers, [currentQuestion]: opt})}
                      className={cn(
                        "group w-full text-left p-6 rounded-2xl border transition-all duration-300 flex items-center gap-6",
                        answers[currentQuestion] === opt 
                          ? "bg-cyan-500/10 border-cyan-500/50 text-white shadow-[0_0_20px_rgba(6,182,212,0.1)]" 
                          : "bg-zinc-950/50 border-white/5 text-zinc-400 hover:border-white/20 hover:bg-zinc-900/50"
                      )}
                    >
                      <div className={cn(
                        "w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg transition-all",
                        answers[currentQuestion] === opt ? "bg-cyan-500 text-white" : "bg-zinc-800 text-zinc-500 group-hover:bg-zinc-700 group-hover:text-zinc-300"
                      )}>
                        {String.fromCharCode(65 + idx)}
                      </div>
                      <span className="text-lg font-medium">{opt}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            </GlassCard>

            <div className="flex justify-between items-center">
              <NeonButton 
                variant="secondary" 
                onClick={() => setCurrentQuestion(prev => Math.max(0, prev - 1))}
                disabled={currentQuestion === 0}
                className="px-8"
              >
                <ChevronLeft className="w-5 h-5" /> Previous
              </NeonButton>
              <div className="flex gap-2">
                {testData.map((_: any, idx: number) => (
                  <div key={idx} className={cn("w-1.5 h-1.5 rounded-full transition-all", currentQuestion === idx ? "w-8 bg-cyan-500" : "bg-zinc-800")} />
                ))}
              </div>
              <NeonButton 
                onClick={() => setCurrentQuestion(prev => Math.min(testData.length - 1, prev + 1))}
                disabled={currentQuestion === testData.length - 1}
                className="px-8"
              >
                Next <ChevronRight className="w-5 h-5" />
              </NeonButton>
            </div>
          </div>

          <div className="space-y-6">
            <GlassCard className="p-6">
              <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] mb-6">Question Navigator</h4>
              <div className="grid grid-cols-4 gap-3">
                {testData.map((_: any, idx: number) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentQuestion(idx)}
                    className={cn(
                      "w-full aspect-square rounded-xl border flex items-center justify-center text-sm font-black transition-all",
                      currentQuestion === idx ? "border-cyan-500 bg-cyan-500/20 text-white shadow-[0_0_15px_rgba(6,182,212,0.2)]" :
                      answers[idx] ? "border-green-500/30 bg-green-500/10 text-green-400" :
                      "border-white/5 bg-zinc-950/50 text-zinc-600 hover:border-white/20"
                    )}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    );
  }

  if (isFinished) {
    const score = calculateScore();
    const percentage = (score / testData.length) * 100;
    return (
      <div className="space-y-12 max-w-5xl mx-auto">
        <GlassCard className="p-16 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/10 to-transparent opacity-50" />
          <div className="relative z-10 space-y-8">
            <div className="inline-flex items-center justify-center w-32 h-32 rounded-full bg-cyan-500/10 border-4 border-cyan-500/20 shadow-[0_0_50px_rgba(6,182,212,0.2)]">
              <Trophy className="w-16 h-16 text-cyan-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-5xl font-black tracking-tighter text-white">Test Results</h2>
              <p className="text-zinc-500 font-bold uppercase tracking-[0.3em]">Performance Analysis</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-2xl mx-auto">
              <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                <p className="text-3xl font-black text-white">{score}/{testData.length}</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">Score</p>
              </div>
              <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                <p className="text-3xl font-black text-cyan-400">{percentage}%</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">Accuracy</p>
              </div>
              <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                <p className="text-3xl font-black text-purple-400">Level Up!</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase mt-1">+50 XP</p>
              </div>
            </div>
            <div className="flex justify-center gap-4 pt-4">
              <NeonButton onClick={() => { setTestData(null); setIsFinished(false); }} className="px-10">New Test</NeonButton>
              <NeonButton variant="secondary" onClick={() => window.print()} className="px-10">Export PDF</NeonButton>
            </div>
          </div>
        </GlassCard>

        <div className="space-y-6">
          <h3 className="text-2xl font-bold tracking-tight px-2">Detailed Review</h3>
          <div className="grid grid-cols-1 gap-6">
            {testData.map((q: any, idx: number) => (
              <GlassCard key={idx} className="p-8 lg:p-10 group">
                <div className="flex items-start justify-between gap-8">
                  <div className="space-y-6 flex-1">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-black text-zinc-500 uppercase tracking-widest">Question {idx + 1}</span>
                      <div className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                        answers[idx] === q.correctAnswer ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                      )}>
                        {answers[idx] === q.correctAnswer ? 'Correct' : 'Incorrect'}
                      </div>
                    </div>
                    <p className="text-xl font-bold text-white leading-relaxed">{q.question}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className={cn(
                        "p-4 rounded-2xl border flex items-center gap-4",
                        answers[idx] === q.correctAnswer ? "bg-green-500/5 border-green-500/20 text-green-400" : "bg-red-500/5 border-red-500/20 text-red-400"
                      )}>
                        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center font-black", answers[idx] === q.correctAnswer ? "bg-green-500 text-white" : "bg-red-500 text-white")}>
                          {answers[idx] ? '!' : '?'}
                        </div>
                        <span className="text-sm font-bold">Your: {answers[idx] || 'Skipped'}</span>
                      </div>
                      <div className="p-4 rounded-2xl border bg-cyan-500/5 border-cyan-500/20 text-cyan-400 flex items-center gap-4">
                        <div className="w-8 h-8 rounded-lg bg-cyan-500 text-white flex items-center justify-center font-black">✓</div>
                        <span className="text-sm font-bold">Correct: {q.correctAnswer}</span>
                      </div>
                    </div>
                    <div className="p-6 bg-zinc-950/50 rounded-2xl border border-white/5">
                      <p className="text-sm text-zinc-400 leading-relaxed"><strong className="text-white font-bold block mb-2">AI Explanation:</strong> {q.explanation}</p>
                    </div>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">Test Configuration</h2>
          <p className="theme-subtext">Configure your timed assessment</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {form.mode === 'academic' 
          ? <FallbackNotice isFallback={isAcademicFallback(userPrefs.country, form.exam, userPrefs.grade)} />
          : <FallbackNotice isFallback={isCompetitiveFallback(userPrefs.country, form.exam)} />
        }

        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Mode *</label>
              <select 
                value={form.mode} 
                onChange={e => setForm({...form, mode: e.target.value as any})}
                className="theme-input"
              >
                <option value="academic">Academic</option>
                <option value="competitive">Competitive</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{form.mode === 'academic' ? (userPrefs.grade === 'Undergraduate' ? 'Course' : 'Board') : 'Exam'}</label>
              <select 
                value={form.exam} 
                onChange={e => setForm({...form, exam: e.target.value})}
                className="theme-input"
              >
                <option value="">Select Option</option>
                {form.mode === 'competitive' 
                  ? COMPETITIVE_EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)
                  : (userPrefs.grade === 'Undergraduate' 
                      ? UNDERGRAD_BOARD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)
                      : ACADEMIC_BOARD_OPTIONS.map(b => <option key={b} value={b}>{b}</option>)
                    )
                }
              </select>
            </div>
          </div>
        </div>

        <SubjectChapterGrid 
          subjects={subjects} 
          selectedChapters={selectedChapters} 
          onToggle={(id) => setSelectedChapters(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])} 
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Test Type</label>
            <select 
              value={form.testType} 
              onChange={e => setForm({...form, testType: e.target.value})}
              className="theme-input"
            >
              <option>Mock Test</option>
              <option>Chapter Test</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Difficulty</label>
            <select 
              value={form.difficulty} 
              onChange={e => setForm({...form, difficulty: e.target.value})}
              className="theme-input"
            >
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Questions</label>
            <select 
              value={form.numQuestions} 
              onChange={e => setForm({...form, numQuestions: parseInt(e.target.value)})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50 appearance-none"
            >
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="15">15</option>
              <option value="20">20</option>
              <option value="25">25</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Time Limit</label>
            <select 
              value={form.timeLimit} 
              onChange={e => setForm({...form, timeLimit: parseInt(e.target.value)})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50 appearance-none"
            >
              <option value="10">10 mins</option>
              <option value="20">20 mins</option>
              <option value="30">30 mins</option>
              <option value="0">No time limit</option>
            </select>
          </div>
        </div>
        
        <NeonButton onClick={handleGenerate} disabled={loading || selectedChapters.length === 0} className="w-full py-6 text-lg">
          {loading ? <Loader message="Generating custom test..." /> : <><Zap className="w-6 h-6" /> Generate Test</>}
        </NeonButton>
      </GlassCard>
    </div>
  );
};

const PracticeSession = ({ userPrefs, onComplete }: { userPrefs: UserPreferences, onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [practiceData, setPracticeData] = useState<any>(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [showExplanation, setShowExplanation] = useState(false);
  const [form, setForm] = useState({
    mode: userPrefs.type,
    exam: userPrefs.board,
    numQuestions: 5,
    difficulty: 'Medium'
  });
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  const subjects = form.mode === 'academic' 
    ? getAcademicSubjects(userPrefs.country, form.exam, userPrefs.grade)
    : getCompetitiveSubjects(userPrefs.country, form.exam);

  useEffect(() => {
    setSelectedChapters([]);
  }, [form.mode, form.exam, userPrefs.country, userPrefs.grade]);

  const handleGenerate = async () => {
    if (selectedChapters.length === 0) return;
    setLoading(true);
    setError(null);
    const prompt = `Generate an ELITE GRADE practice session for:
    Mode: ${form.mode}
    Exam/Board: ${form.exam}
    Chapters: ${selectedChapters.join(', ')}
    Number of Questions: ${form.numQuestions}
    Difficulty: ${form.difficulty}
    
    Create highly conceptual, thought-provoking questions that test deep understanding.
    Return ONLY a JSON array of objects with this exact structure:
    [
      {
        "id": 1,
        "question": "Question text here (can include LaTeX)",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "Option A",
        "explanation": "Detailed step-by-step explanation of why this is correct and why others are wrong."
      }
    ]`;
    
    try {
      const content = await generateAIContent(prompt, "You are a practice session generator. Return ONLY valid JSON.");
      let parsed;
      try {
        parsed = extractJSON(content);
      } catch (parseErr) {
        console.warn("Practice Generation JSON parse failed, utilizing fallback content generator:", parseErr);
        const fallback = generateFallbackContent(prompt, "You are a practice session generator. Return ONLY valid JSON.");
        parsed = extractJSON(fallback);
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Invalid output format generated");
      setPracticeData(parsed);
      setCurrentQuestion(0);
      setAnswers({});
      setShowExplanation(false);
    } catch (e: any) {
      console.error("Practice Generation Error", e);
      setError(e.message || "Failed to generate practice session. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (practiceData) {
    const q = practiceData[currentQuestion];
    return (
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between bg-black/40 backdrop-blur-xl p-6 rounded-3xl border border-white/5">
          <div className="flex items-center gap-6">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 flex items-center justify-center">
              <ListChecks className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Practice Session</h2>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Practice with instant feedback</p>
            </div>
          </div>
          <div className="text-zinc-500 font-bold text-sm uppercase tracking-widest">
            Question <span className="text-white">{currentQuestion + 1}</span> / {practiceData.length}
          </div>
        </div>

        <GlassCard className="p-10 lg:p-16 min-h-[400px] flex flex-col justify-center">
          <motion.div
            key={currentQuestion}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-12"
          >
            <h3 className="text-2xl lg:text-3xl font-bold leading-tight text-white">{q.question}</h3>
            <div className="grid grid-cols-1 gap-4">
              {q.options.map((opt: string, idx: number) => (
                <button
                  key={idx}
                  onClick={() => {
                    setAnswers({...answers, [currentQuestion]: opt});
                    setShowExplanation(true);
                  }}
                  disabled={!!answers[currentQuestion]}
                  className={cn(
                    "group w-full text-left p-6 rounded-2xl border transition-all duration-300 flex items-center gap-6",
                    answers[currentQuestion] === opt 
                      ? (opt === q.correctAnswer ? "bg-green-500/10 border-green-500/50 text-green-400" : "bg-red-500/10 border-red-500/50 text-red-400")
                      : (answers[currentQuestion] && opt === q.correctAnswer ? "bg-green-500/10 border-green-500/50 text-green-400" : "bg-zinc-950/50 border-white/5 text-zinc-400 hover:border-white/20")
                  )}
                >
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg transition-all",
                    answers[currentQuestion] === opt 
                      ? (opt === q.correctAnswer ? "bg-green-500 text-white" : "bg-red-500 text-white")
                      : (answers[currentQuestion] && opt === q.correctAnswer ? "bg-green-500 text-white" : "bg-zinc-800 text-zinc-500")
                  )}>
                    {String.fromCharCode(65 + idx)}
                  </div>
                  <span className="text-lg font-medium">{opt}</span>
                </button>
              ))}
            </div>

            {showExplanation && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-8 bg-zinc-950/50 rounded-3xl border border-white/5 space-y-4"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-cyan-400" />
                  <h4 className="font-black text-white uppercase tracking-widest text-xs">AI Explanation</h4>
                </div>
                <p className="text-zinc-400 leading-relaxed">{q.explanation}</p>
              </motion.div>
            )}
          </motion.div>
        </GlassCard>

        <div className="flex justify-between items-center">
          <NeonButton 
            variant="secondary" 
            onClick={() => {
              setCurrentQuestion(prev => Math.max(0, prev - 1));
              setShowExplanation(!!answers[currentQuestion - 1]);
            }}
            disabled={currentQuestion === 0}
            className="px-8"
          >
            <ChevronLeft className="w-5 h-5" /> Previous
          </NeonButton>
          <NeonButton 
            onClick={() => {
              if (currentQuestion === practiceData.length - 1) {
                setPracticeData(null);
                let finalScore = 0;
                practiceData.forEach((q: any, i: number) => {
                  if (answers[i] === q.correctAnswer) finalScore++;
                });
                onComplete({ ...form, practiceData, answers, score: finalScore });
              } else {
                setCurrentQuestion(prev => prev + 1);
                setShowExplanation(!!answers[currentQuestion + 1]);
              }
            }}
            className="px-8"
          >
            {currentQuestion === practiceData.length - 1 ? 'Finish Session' : 'Next Question'} <ChevronRight className="w-5 h-5" />
          </NeonButton>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl font-black text-white">Practice Configuration</h2>
          <p className="text-zinc-500 font-medium">Practice with instant feedback and step-by-step solutions</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        {form.mode === 'academic' 
          ? <FallbackNotice isFallback={isAcademicFallback(userPrefs.country, form.exam, userPrefs.grade)} />
          : <FallbackNotice isFallback={isCompetitiveFallback(userPrefs.country, form.exam)} />
        }

        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Mode *</label>
              <select 
                value={form.mode} 
                onChange={e => setForm({...form, mode: e.target.value as any})}
                className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50 appearance-none"
              >
                <option value="academic">Academic</option>
                <option value="competitive">Competitive</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">{form.mode === 'academic' ? (userPrefs.grade === 'Undergraduate' ? 'Course' : 'Board') : 'Exam'}</label>
              <select 
                value={form.exam} 
                onChange={e => setForm({...form, exam: e.target.value})}
                className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50 appearance-none"
              >
                <option value="">Select Option</option>
                {form.mode === 'competitive' 
                  ? COMPETITIVE_EXAM_OPTIONS.map(e => <option key={e} value={e}>{e}</option>)
                  : (userPrefs.grade === 'Undergraduate' 
                      ? UNDERGRAD_BOARD_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)
                      : ACADEMIC_BOARD_OPTIONS.map(b => <option key={b} value={b}>{b}</option>)
                    )
                }
              </select>
            </div>
          </div>
        </div>

        <SubjectChapterGrid 
          subjects={subjects} 
          selectedChapters={selectedChapters} 
          onToggle={(id) => setSelectedChapters(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])} 
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Questions</label>
            <select 
              value={form.numQuestions} 
              onChange={e => setForm({...form, numQuestions: parseInt(e.target.value)})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50 appearance-none"
            >
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="15">15</option>
              <option value="20">20</option>
              <option value="25">25</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Difficulty</label>
            <select 
              value={form.difficulty} 
              onChange={e => setForm({...form, difficulty: e.target.value})}
              className="w-full bg-zinc-950 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500/50 appearance-none"
            >
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </div>
        </div>
        
        <NeonButton onClick={handleGenerate} disabled={loading || selectedChapters.length === 0} className="w-full py-6 text-lg">
          {loading ? <Loader message="Preparing practice session..." /> : <><ListChecks className="w-6 h-6" /> Start Practice</>}
        </NeonButton>
      </GlassCard>
    </div>
  );
};const Loader = ({ message }: { message?: string }) => {
  const { theme } = React.useContext(ThemeContext);
  return (
    <div className="flex items-center gap-3">
      <RefreshCcw className="w-5 h-5 animate-spin text-cyan-400" />
      {message && <span className={cn("text-sm font-bold uppercase tracking-widest", theme === 'dark' ? "text-zinc-400" : "text-zinc-500")}>{message}</span>}
    </div>
  );
};

const VideoFinder = ({ onComplete }: { onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videos, setVideos] = useState<any[]>([]);
  const [syllabus, setSyllabus] = useState('');

  const handleSearch = async () => {
    if (!syllabus) return;
    setLoading(true);
    setError(null);
    const prompt = `Find top educational YouTube videos about: ${syllabus}.
    You are an ELITE GRADE content curator. You MUST use Google Search to find REAL YouTube videos.
    Provide the ACTUAL video titles, channel names, and real YouTube watch URLs. Do NOT hallucinate.
    For the thumbnail, you can leave it blank or extrapolate from the video ID if you know it, otherwise use a placeholder.
    Return ONLY a JSON array of objects with this exact structure:
    [
      {
        "title": "Actual Video Title",
        "channel": "Actual Channel Name",
        "thumbnail": "https://picsum.photos/seed/edu/320/180",
        "link": "https://www.youtube.com/watch?v=REAL_ID",
        "duration": "10:00"
      }
    ]`;
    
    try {
      const content = await generateAIContent(prompt, "You are a video finder. Return ONLY valid JSON.", true);
      let parsed;
      try {
        parsed = extractJSON(content);
      } catch (parseErr) {
        console.warn("Video Finder JSON parse failed, utilizing fallback content generator:", parseErr);
        const fallback = generateFallbackContent(prompt, "You are a video finder. Return ONLY valid JSON.");
        parsed = extractJSON(fallback);
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Invalid output format generated");
      // Use standard search link if actual link is missing or looks fake
      const normalizedVideos = parsed.map((v: any) => ({
        ...v,
        link: (!v.link || !v.link.includes('youtube.com/watch')) ? `https://www.youtube.com/results?search_query=${encodeURIComponent(v.title + ' ' + v.channel)}` : v.link
      }));
      setVideos(normalizedVideos);
      onComplete({ syllabus, videos: normalizedVideos });
    } catch (e: any) {
      console.error("Video Finder Error", e);
      setError(e.message || "Failed to find videos. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-12">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">One-Shot Video Finder</h2>
          <p className="theme-subtext">Find the best educational content for any topic</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-4">
          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Topic or Syllabus</label>
          <div className="flex gap-4">
            <input 
              type="text" 
              placeholder="e.g. Complete Organic Chemistry in one shot"
              value={syllabus} 
              onChange={e => setSyllabus(e.target.value)}
              className="theme-input flex-1"
            />
            <NeonButton onClick={handleSearch} disabled={loading || !syllabus} className="px-10">
              {loading ? <Loader message="Searching..." /> : <><Youtube className="w-6 h-6" /> Find Videos</>}
            </NeonButton>
          </div>
        </div>
      </GlassCard>

      {videos.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {videos.map((video, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
            >
              <GlassCard className="overflow-hidden group cursor-pointer hover:border-purple-500/30 transition-all">
                <div className="relative aspect-video overflow-hidden">
                  <img src={video.thumbnail} alt={video.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-red-600 flex items-center justify-center text-white shadow-lg">
                      <Youtube className="w-6 h-6" />
                    </div>
                  </div>
                  <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/80 rounded text-[10px] font-bold text-white">
                    {video.duration}
                  </div>
                </div>
                <div className="p-6 space-y-3">
                  <h3 className="font-bold text-white line-clamp-2 group-hover:text-purple-400 transition-colors">{video.title}</h3>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-500 font-medium">{video.channel}</span>
                    <a href={video.link} target="_blank" rel="noopener noreferrer" className="text-[10px] font-black text-purple-400 uppercase tracking-widest hover:text-purple-300 transition-colors">Watch Now</a>
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

const AIResearcher = ({ onComplete }: { onComplete: (data: any) => void }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [topic, setTopic] = useState('');

  const handleResearch = async () => {
    if (!topic) return;
    setLoading(true);
    setError(null);
    const prompt = `Conduct ELITE GRADE, deep academic research on: ${topic}.
    You are a world-class academic researcher. You MUST use Google Search to find up-to-date and factual information.
    Provide a comprehensive, highly structured report in Markdown.
    Include:
    1. Abstract / Executive Summary.
    2. Historical Context & Evolution of the topic.
    3. Core Theories, Principles, and Mathematical Foundations (use LaTeX if needed).
    4. Recent Breakthroughs & State-of-the-Art Research.
    5. Real-world Applications & Case Studies.
    6. Future Outlook & Unsolved Problems.
    7. Recommended Further Reading / References (with actual links if found).
    Format beautifully with clear headings, bullet points, and bold text for emphasis.`;
    
    try {
      const content = await generateAIContent(prompt, "You are an AI researcher. Provide detailed markdown.", true);
      setResult(content);
      onComplete({ topic, content });
    } catch (e: any) {
      setError(e.message || "Failed to generate research. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-12">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">AI Researcher</h2>
          <p className="theme-subtext">Deep-dive into any academic topic with comprehensive AI research (Powered by Google Search)</p>
        </div>
        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Research Topic</label>
            <div className="flex gap-4">
              <input 
                type="text" 
                placeholder="e.g. Quantum Entanglement in Computing"
                value={topic} 
                onChange={e => setTopic(e.target.value)}
                className="theme-input flex-1"
              />
              <NeonButton onClick={handleResearch} disabled={loading || !topic} className="px-10">
                {loading ? <Loader message="Researching..." /> : <><Search className="w-6 h-6" /> Start Research</>}
              </NeonButton>
            </div>
          </div>
        </div>
      </GlassCard>

      {result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="p-10 lg:p-16">
            <div className="flex items-center gap-4 mb-12 pb-8 border-b border-white/5">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 flex items-center justify-center">
                <Search className="w-8 h-8 text-cyan-400" />
              </div>
              <h2 className="text-2xl font-black text-white">Research Report: {topic}</h2>
            </div>
            <MarkdownRenderer content={result} />
          </GlassCard>
        </motion.div>
      )}
    </div>
  );
};

const HistoryView = ({ history }: { history: HistoryItem[] }) => {
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);

  if (selectedItem) {
    return (
      <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-300">
        <div className="flex items-center justify-between">
          <NeonButton variant="secondary" onClick={() => setSelectedItem(null)} className="px-6">
            <ChevronLeft className="w-5 h-5 mr-2" /> Back to History
          </NeonButton>
          <div className="text-xl font-bold text-white">{selectedItem.title}</div>
        </div>
        <GlassCard className="p-8">
          {selectedItem.data?.content || selectedItem.data?.result ? (
            <MarkdownRenderer content={selectedItem.data.content || selectedItem.data.result} />
          ) : selectedItem.data?.cards ? (
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               {selectedItem.data.cards.map((c: any, i: number) => (
                 <div key={i} className="p-6 border border-white/10 rounded-2xl bg-zinc-900/50 space-y-4">
                   <div className="font-bold text-cyan-400">Front:</div>
                   <MarkdownRenderer content={c.front} />
                   <div className="w-full h-px bg-white/10" />
                   <div className="font-bold text-purple-400">Back:</div>
                   <MarkdownRenderer content={c.back} />
                 </div>
               ))}
             </div>
          ) : selectedItem.data?.testData || selectedItem.data?.practiceData ? (
             <div className="space-y-8">
               {selectedItem.data.score !== undefined && (
                 <div className="p-6 bg-cyan-900/20 text-cyan-200 border border-cyan-500/30 rounded-2xl text-xl font-bold flex items-center justify-between">
                   <span>Final Score</span>
                   <span>{selectedItem.data.score} / {(selectedItem.data.testData || selectedItem.data.practiceData).length}</span>
                 </div>
               )}
               {(selectedItem.data.testData || selectedItem.data.practiceData).map((q: any, i: number) => {
                 const userAnswer = selectedItem.data.answers?.[i];
                 return (
                   <div key={i} className="p-6 border border-white/10 rounded-2xl bg-zinc-900/50 space-y-4">
                     <div className="font-bold text-white"><MarkdownRenderer content={q.question} /></div>
                     <div className="grid grid-cols-1 gap-2">
                       {q.options.map((opt: string, j: number) => {
                         const isCorrect = opt === q.correctAnswer;
                         const isSelected = opt === userAnswer;
                         
                         let borderClass = "border-white/5 bg-zinc-950";
                         if (isCorrect) borderClass = "border-green-500/50 bg-green-500/10 text-green-200";
                         else if (isSelected) borderClass = "border-red-500/50 bg-red-500/10 text-red-200";

                         return (
                           <div key={j} className={cn("p-4 rounded-xl border flex justify-between items-center", borderClass)}>
                             <span>{opt}</span>
                             {isSelected && <span className="text-xs font-bold uppercase tracking-widest opacity-80">(Your Answer)</span>}
                           </div>
                         );
                       })}
                     </div>
                     <div className="p-4 bg-cyan-900/20 text-cyan-200 rounded-xl mt-4 text-sm whitespace-pre-wrap"><MarkdownRenderer content={q.explanation} /></div>
                   </div>
                 );
               })}
             </div>
          ) : selectedItem.data?.videos ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               {selectedItem.data.videos.map((v: any, i: number) => (
                 <a key={i} href={v.link} target="_blank" rel="noopener noreferrer" className="group block relative aspect-video rounded-2xl overflow-hidden border border-white/10">
                   <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                   <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                   <div className="absolute bottom-0 left-0 p-4 w-full">
                     <p className="font-bold text-white line-clamp-2">{v.title}</p>
                     <p className="text-xs text-zinc-400">{v.channel}</p>
                   </div>
                 </a>
               ))}
            </div>
          ) : (
            <pre className="text-xs text-zinc-400 whitespace-pre-wrap">{JSON.stringify(selectedItem.data, null, 2)}</pre>
          )}
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="grid grid-cols-1 gap-4">
        {history.length === 0 ? (
          <GlassCard className="p-16 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-zinc-900 flex items-center justify-center mx-auto">
              <Clock className="w-8 h-8 text-zinc-500" />
            </div>
            <h3 className="text-xl font-bold text-white">No history yet</h3>
            <p className="text-zinc-500">Your generated materials will appear here.</p>
          </GlassCard>
        ) : (
          history.map((item) => (
            <motion.div key={item.id} layout>
              <GlassCard 
                className="p-6 hover:border-cyan-500/30 cursor-pointer transition-all group"
                onClick={() => setSelectedItem(item)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center group-hover:bg-cyan-500/10 transition-colors">
                      <History className="w-6 h-6 text-zinc-400 group-hover:text-cyan-400" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white group-hover:text-cyan-400 transition-colors">{item.title}</h4>
                      <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest mt-1">{item.module} • {new Date(item.timestamp).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-cyan-400 transition-all group-hover:translate-x-1" />
                </div>
              </GlassCard>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

const Flashcards = ({ onComplete }: { onComplete: (data: any) => void }) => {
  const { theme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cards, setCards] = useState<any[] | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [topic, setTopic] = useState('');

  const handleGenerate = async () => {
    if (!topic) return;
    setLoading(true);
    setError(null);
    const prompt = `Generate 10 ELITE GRADE, high-yield flashcards for: ${topic}.
    You are an expert educator creating active recall materials.
    Focus on core concepts, tricky exceptions, and essential formulas.
    Return ONLY a JSON array: [{"front": "Question/Term (can use LaTeX)", "back": "Answer/Definition (can use LaTeX)"}]`;
    
    try {
      const content = await generateAIContent(prompt, "You are a flashcard generator. Return ONLY valid JSON.");
      let parsed;
      try {
        parsed = extractJSON(content);
      } catch (parseErr) {
        console.warn("Flashcards JSON parse failed, utilizing fallback content generator:", parseErr);
        const fallback = generateFallbackContent(prompt, "You are a flashcard generator. Return ONLY valid JSON.");
        parsed = extractJSON(fallback);
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Invalid output format generated");
      setCards(parsed);
      onComplete({ topic, cards: parsed });
    } catch (e: any) {
      console.error("Flashcards Generation Error", e);
      setError(e.message || "Failed to generate flashcards. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (cards) {
    const card = cards[currentIdx];
    return (
      <div className="max-w-2xl mx-auto space-y-12">
        <div className="flex justify-between items-center">
          <div className="text-zinc-500 font-bold text-xs uppercase tracking-widest">Card {currentIdx + 1} of {cards.length}</div>
          <NeonButton variant="secondary" onClick={() => setCards(null)} className="px-6">New Set</NeonButton>
        </div>

        <div 
          className="relative h-[400px] cursor-pointer perspective-1000"
          onClick={() => setIsFlipped(!isFlipped)}
        >
          <motion.div
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{ duration: 0.6, type: 'spring', stiffness: 260, damping: 20 }}
            className="w-full h-full relative preserve-3d"
          >
            {/* Front */}
            <div className="absolute inset-0 backface-hidden">
              <GlassCard className="w-full h-full flex items-center justify-center p-12 text-center border-2 border-cyan-500/20">
                <div className="space-y-6">
                  <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center mx-auto">
                    <Sparkles className="w-6 h-6 text-cyan-400" />
                  </div>
                  <h3 className="text-3xl font-black text-white leading-tight">{card.front}</h3>
                  <p className="text-zinc-500 font-bold uppercase tracking-widest text-[10px]">Click to flip</p>
                </div>
              </GlassCard>
            </div>

            {/* Back */}
            <div className="absolute inset-0 backface-hidden rotate-y-180">
              <GlassCard className="w-full h-full flex items-center justify-center p-12 text-center border-2 border-purple-500/20 bg-purple-500/5">
                <div className="space-y-6">
                  <div className="w-12 h-12 rounded-full bg-purple-500/10 flex items-center justify-center mx-auto">
                    <Zap className="w-6 h-6 text-purple-400" />
                  </div>
                  <p className="text-2xl font-medium text-zinc-200 leading-relaxed">{card.back}</p>
                  <p className="text-zinc-500 font-bold uppercase tracking-widest text-[10px]">Click to flip back</p>
                </div>
              </GlassCard>
            </div>
          </motion.div>
        </div>

        <div className="flex justify-center gap-6">
          <button 
            onClick={(e) => { e.stopPropagation(); setCurrentIdx(prev => Math.max(0, prev - 1)); setIsFlipped(false); }}
            disabled={currentIdx === 0}
            className="p-4 rounded-full bg-white/5 border border-white/10 text-zinc-400 hover:text-white disabled:opacity-30 transition-all"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>
          <button 
            onClick={(e) => { e.stopPropagation(); setCurrentIdx(prev => Math.min(cards.length - 1, prev + 1)); setIsFlipped(false); }}
            disabled={currentIdx === cards.length - 1}
            className="p-4 rounded-full bg-white/5 border border-white/10 text-zinc-400 hover:text-white disabled:opacity-30 transition-all"
          >
            <ChevronRight className="w-8 h-8" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">AI Flashcards</h2>
          <p className="theme-subtext">Generate interactive flashcards for active recall</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Topic or Chapter</label>
            <input 
              type="text" 
              placeholder="e.g. Periodic Table Trends"
              value={topic} 
              onChange={e => setTopic(e.target.value)}
              className="theme-input"
            />
          </div>
          <NeonButton onClick={handleGenerate} disabled={loading || !topic} className="w-full py-6 text-lg">
            {loading ? <Loader message="Creating cards..." /> : <><Sparkles className="w-6 h-6" /> Generate Cards</>}
          </NeonButton>
        </div>
      </GlassCard>
    </div>
  );
};

const ProfileView = ({ stats }: { stats: UserStats }) => {
  const { theme } = useTheme();
  return (
    <div className="max-w-5xl mx-auto space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <GlassCard className="lg:col-span-1 p-10 flex flex-col items-center text-center space-y-6">
          <div className="relative">
            <div className="w-32 h-32 rounded-full border-4 border-cyan-500/20 p-1">
              <img src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix" alt="Avatar" className="w-full h-full rounded-full bg-zinc-800" />
            </div>
            <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-cyan-500 rounded-full flex items-center justify-center border-4 border-zinc-900">
              <Trophy className="w-5 h-5 text-white" />
            </div>
          </div>
          <div>
            <h3 className="text-2xl font-black text-white">Guest User</h3>
            <p className="text-zinc-500 font-bold uppercase tracking-widest text-xs mt-1">Level {stats.level} Scholar</p>
          </div>
          <div className="w-full space-y-2">
            <div className="flex justify-between text-[10px] font-black text-zinc-500 uppercase tracking-widest">
              <span>XP Progress</span>
              <span>{stats.xp} / {stats.level * 200}</span>
            </div>
            <div className="h-2 bg-zinc-900 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(stats.xp / (stats.level * 200)) * 100}%` }}
                className="h-full bg-gradient-to-r from-cyan-500 to-blue-600"
              />
            </div>
          </div>
        </GlassCard>

        <div className="lg:col-span-2 space-y-8">
          <GlassCard className="p-10 space-y-8">
            <h4 className="text-sm font-black text-white uppercase tracking-[0.2em]">Achievements & Badges</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
              {stats.badges.map((badge, idx) => (
                <div key={idx} className="flex flex-col items-center gap-3 p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-cyan-500/30 transition-all group">
                  <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Award className="w-6 h-6 text-cyan-400" />
                  </div>
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest text-center">{badge}</span>
                </div>
              ))}
              <div className="flex flex-col items-center gap-3 p-4 rounded-2xl border border-dashed border-white/10 opacity-50">
                <div className="w-12 h-12 rounded-full bg-zinc-900 flex items-center justify-center">
                  <Plus className="w-6 h-6 text-zinc-600" />
                </div>
                <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest text-center">Locked</span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-10 space-y-6">
            <h4 className="text-sm font-black text-white uppercase tracking-[0.2em]">Learning Statistics</h4>
            <div className="grid grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-zinc-950/50 border border-white/5">
                <p className="text-2xl font-black text-white">24</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">Modules Completed</p>
              </div>
              <div className="p-6 rounded-2xl bg-zinc-950/50 border border-white/5">
                <p className="text-2xl font-black text-white">12h</p>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">Study Time</p>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

const Solutions = ({ onComplete }: { onComplete: (data: any) => void }) => {
  const { theme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [question, setQuestion] = useState('');

  const handleSolve = async () => {
    if (!question) return;
    setLoading(true);
    setError(null);
    const prompt = `Provide an ELITE GRADE, highly detailed, step-by-step solution for this academic question: ${question}.
    You are an expert tutor.
    Include:
    1. Problem Analysis & Given Information extraction.
    2. Core Concepts & Formulas required (with LaTeX).
    3. Step-by-step calculation/logic with clear explanations for EACH step.
    4. Final Answer clearly highlighted.
    5. Alternative method or shortcut (if applicable).
    6. Common mistakes to avoid for this type of problem.
    Format beautifully in Markdown.`;
    
    try {
      const content = await generateAIContent(prompt);
      setResult(content);
      onComplete({ question, content });
    } catch (e: any) {
      setError(e.message || "Failed to generate solution. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl font-black text-white">AI Solutions</h2>
          <p className="text-zinc-500 font-medium">Get instant, step-by-step solutions to any problem</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Your Question</label>
            <textarea 
              placeholder="Paste your question or describe the problem here..."
              value={question} 
              onChange={e => setQuestion(e.target.value)}
              className="w-full bg-zinc-950 border border-white/5 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-purple-500/50 h-48 resize-none transition-all"
            />
          </div>
          <NeonButton onClick={handleSolve} disabled={loading || !question} className="w-full py-6 text-lg">
            {loading ? <Loader message="Solving problem..." /> : <><BrainCircuit className="w-6 h-6" /> Solve with AI</>}
          </NeonButton>
        </div>
      </GlassCard>

      {result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="p-10 lg:p-16">
            <div className="flex items-center gap-4 mb-12 pb-8 border-b border-white/5">
              <div className="w-14 h-14 rounded-2xl bg-purple-500/10 flex items-center justify-center">
                <BrainCircuit className="w-8 h-8 text-purple-400" />
              </div>
              <h2 className="text-2xl font-black text-white">Step-by-Step Solution</h2>
            </div>
            <MarkdownRenderer content={result} />
          </GlassCard>
        </motion.div>
      )}
    </div>
  );
};

const Summarizer = ({ onComplete }: { onComplete: (data: any) => void }) => {
  const { theme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [text, setText] = useState('');

  const handleSummarize = async () => {
    if (!text) return;
    setLoading(true);
    setError(null);
    const prompt = `Provide an ELITE GRADE, high-yield summary of the following educational content: ${text}.
    You are an expert at distilling complex information into easily digestible, highly retentive notes.
    Include:
    1. Executive Summary (1-2 paragraphs).
    2. Core Concepts & Key Takeaways (Bullet points).
    3. Essential Terms & Definitions (Glossary format).
    4. Important Relationships or Formulas (if applicable).
    5. A brief "Test Yourself" question based on the text.
    Format beautifully in Markdown.`;
    
    try {
      const content = await generateAIContent(prompt);
      setResult(content);
      onComplete({ text: text.substring(0, 50) + '...', content });
    } catch (e: any) {
      setError(e.message || "Failed to generate summary. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-12">
      <GlassCard className="p-10 lg:p-16 space-y-10">
        <div className="space-y-4">
          <h2 className="text-3xl theme-heading">AI Summarizer</h2>
          <p className="theme-subtext">Convert long chapters or articles into concise notes</p>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Content to Summarize</label>
            <textarea 
              placeholder="Paste the text you want to summarize..."
              value={text} 
              onChange={e => setText(e.target.value)}
              className="theme-input w-full h-64 resize-none"
            />
          </div>
          <NeonButton onClick={handleSummarize} disabled={loading || !text} className="w-full py-6 text-lg">
            {loading ? <Loader message="Summarizing content..." /> : <><Sparkles className="w-6 h-6" /> Summarize Now</>}
          </NeonButton>
        </div>
      </GlassCard>

      {result && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="p-10 lg:p-16">
            <div className="flex items-center gap-4 mb-12 pb-8 border-b border-white/5">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-cyan-400" />
              </div>
              <h2 className="text-2xl font-black text-white">High-Yield Summary</h2>
            </div>
            <MarkdownRenderer content={result} />
          </GlassCard>
        </motion.div>
      )}
    </div>
  );
};

const Calculator = () => {
  const { theme } = useTheme();
  const [mode, setMode] = useState<'standard' | 'scientific' | 'ai'>('standard');
  const [input, setInput] = useState('');
  const [result, setResult] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCalculate = () => {
    setError(null);
    try {
      if (mode === 'ai') return handleAISolve();
      // Safe math evaluation & unit conversion via mathjs
      const evalResult = evaluate(input);
      setResult(evalResult.toString());
    } catch (e: any) {
      setResult('Error');
    }
  };

  const handleAISolve = async () => {
    if (!input) return;
    setAiLoading(true);
    setError(null);
    const prompt = `Solve this math/science problem or conversion: ${input}. 
    You are an ELITE GRADE computational engine.
    Provide the final answer clearly, followed by a highly concise, step-by-step breakdown.
    Use LaTeX for mathematical notation. Format in Markdown.`;
    try {
      const content = await generateAIContent(prompt);
      setResult(content);
    } catch (e: any) {
      setError(e.message || "Failed to solve problem. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const scientificButtons = ['sin(', 'cos(', 'tan(', '^', 'log10(', 'sqrt(', '(', ')', 'pi', 'e', ' inch to cm', ' kg to lbs'];
  const standardButtons = ['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '=', '+'];

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <GlassCard className="p-8 space-y-8">
        <div className={cn(
          "flex p-1 rounded-2xl border transition-colors duration-500",
          theme === 'dark' ? "bg-zinc-950 border-white/5" : "bg-zinc-100 border-black/5"
        )}>
          {['standard', 'scientific', 'ai'].map((m) => (
            <button 
              key={m}
              onClick={() => setMode(m as any)}
              className={cn(
                "flex-1 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                mode === m 
                  ? (theme === 'dark' ? "bg-white/10 text-white shadow-lg" : "bg-white text-zinc-900 shadow-md") 
                  : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              {m}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-center gap-3 text-red-200">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-6">
          <div className="relative">
            <div className="absolute top-4 left-4 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Input</div>
            <textarea 
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={mode === 'ai' ? "Describe your problem..." : "e.g. 5.08 cm to inch OR 2 + 2"}
              className="theme-input w-full pt-12 pb-6 text-2xl font-black min-h-[150px]"
            />
          </div>

          <div className="relative">
            <div className="absolute top-4 left-4 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Result</div>
            <div className={cn(
              "w-full border rounded-3xl px-6 pt-12 pb-6 min-h-[120px] flex transition-all duration-500 overflow-y-auto max-h-[400px]",
              theme === 'dark' ? "bg-zinc-900/50 border-white/5" : "bg-zinc-50 border-black/5",
              mode !== 'ai' ? "items-center text-3xl font-black text-cyan-400" : ""
            )}>
              {aiLoading ? <Loader message="AI is calculating..." /> : (
                mode === 'ai' && result ? <div className="w-full text-left text-sm py-2"><MarkdownRenderer content={result} /></div> : result || '0'
              )}
            </div>
          </div>

          {mode === 'ai' ? (
            <NeonButton onClick={handleAISolve} disabled={aiLoading || !input} className="w-full py-5">
              <Sparkles className="w-5 h-5" /> Solve with AI
            </NeonButton>
          ) : (
            <div className="space-y-4">
              {mode === 'scientific' && (
                <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                  {scientificButtons.map(btn => (
                    <button 
                      key={btn}
                      onClick={() => setInput(prev => prev + btn)}
                      className={cn(
                        "h-10 rounded-xl font-bold text-sm transition-all border",
                        theme === 'dark' ? "bg-zinc-900 text-cyan-300 border-white/5 hover:bg-zinc-800" : "bg-zinc-100 text-cyan-700 border-black/5 hover:bg-zinc-200"
                      )}
                    >
                      {btn}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-4 gap-4">
                {standardButtons.map(btn => (
                  <button 
                    key={btn}
                    onClick={() => btn === '=' ? handleCalculate() : setInput(prev => prev + btn)}
                    className={cn(
                      "h-16 rounded-2xl font-black text-xl transition-all",
                      btn === '=' ? "bg-purple-500 text-white col-span-1" : 
                      ['/', '*', '-', '+'].includes(btn) 
                        ? (theme === 'dark' ? "bg-zinc-800 text-purple-400" : "bg-zinc-200 text-purple-600") 
                        : (theme === 'dark' ? "bg-zinc-950 text-white hover:bg-zinc-900" : "bg-white text-zinc-900 hover:bg-zinc-50 border border-black/5 shadow-sm")
                    )}
                  >
                    {btn}
                  </button>
                ))}
                <button onClick={() => { setInput(''); setResult(''); }} className="col-span-4 h-14 rounded-2xl bg-red-500/10 text-red-400 font-bold uppercase tracking-widest text-xs border border-red-500/20">Clear All</button>
              </div>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
};
;

// --- Main App ---

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showIntro, setShowIntro] = useState(true);
  const [activeModule, setActiveModule] = useState<Module>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [stats, setStats] = useState<UserStats>({ xp: 0, level: 1, badges: [] });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [userPrefs, setUserPrefs] = useState<UserPreferences>({
    type: 'academic',
    country: 'India',
    board: 'CBSE',
    grade: 'Grade 10',
    subjects: [],
    avatarStyle: 'avataaars',
    avatarSeed: 'Felix',
    username: 'Guest User',
    competitiveTarget: 'None'
  });
  const [showSetup, setShowSetup] = useState(false);
  
  const prevBadgesLengthRef = useRef(stats.badges.length);

  useEffect(() => {
    if (stats.badges.length > prevBadgesLengthRef.current) {
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#06b6d4', '#8b5cf6', '#3b82f6', '#ffffff']
      });
      prevBadgesLengthRef.current = stats.badges.length;
    }
  }, [stats.badges.length]);

  useEffect(() => {
    document.body.className = theme;
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  useEffect(() => {
    // Note: User requested that the loading splash animation plays on every app load/refresh
    setShowIntro(true);
    
    const savedPrefs = localStorage.getItem('intellisheet_user_prefs');
    if (savedPrefs) {
      setUserPrefs(JSON.parse(savedPrefs));
    } else {
      setShowSetup(true);
    }
  }, []);

  const handleIntroComplete = () => {
    setShowIntro(false);
    localStorage.setItem('intellisheet_intro_seen', 'true');
  };

  const handleSetupComplete = (prefs: UserPreferences) => {
    setUserPrefs(prefs);
    localStorage.setItem('intellisheet_user_prefs', JSON.stringify(prefs));
    setShowSetup(false);
  };

  useEffect(() => {
    const savedHistory = localStorage.getItem('intellisheet_history');
    if (savedHistory) setHistory(JSON.parse(savedHistory));
    
    const savedStats = localStorage.getItem('intellisheet_stats');
    if (savedStats) setStats(JSON.parse(savedStats));
  }, []);

  const addToHistory = (module: Module, title: string, data: any) => {
    const newItem: HistoryItem = {
      id: Math.random().toString(36).substr(2, 9),
      module,
      title,
      timestamp: Date.now(),
      data
    };
    const newHistory = [newItem, ...history].slice(0, 20);
    setHistory(newHistory);
    localStorage.setItem('intellisheet_history', JSON.stringify(newHistory));
    
    // Add XP
    const newStats = { ...stats, xp: stats.xp + 50 };
    if (newStats.xp >= newStats.level * 200) {
      newStats.level += 1;
    }
    
    // Populate dynamic badges
    const earnedBadges = [...newStats.badges];
    if (newHistory.length >= 1 && !earnedBadges.includes("First Steps")) {
      earnedBadges.push("First Steps");
    }
    if (newHistory.length >= 3 && !earnedBadges.includes("Sustained Focus")) {
      earnedBadges.push("Sustained Focus");
    }
    if (newHistory.length >= 8 && !earnedBadges.includes("Mastermind")) {
      earnedBadges.push("Mastermind");
    }
    if (newStats.level >= 2 && !earnedBadges.includes("Scholar")) {
      earnedBadges.push("Scholar");
    }
    
    newStats.badges = earnedBadges;
    setStats(newStats);
    localStorage.setItem('intellisheet_stats', JSON.stringify(newStats));
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'academic-notes', label: 'Academic Notes', icon: BookOpen },
    { id: 'competitive-notes', label: 'Competitive Notes', icon: GraduationCap },
    { id: 'formula-sheet', label: 'Formula Sheet', icon: FileText },
    { id: 'test-generator', label: 'Test Generator', icon: Zap },
    { id: 'practice', label: 'Practice Session', icon: ListChecks },
    { id: 'video-finder', label: 'Video Finder', icon: Youtube },
    { id: 'flashcards', label: 'Flashcards', icon: Sparkles },
    { id: 'solutions', label: 'Solutions', icon: HelpCircle },
    { id: 'summarizer', label: 'Summariser', icon: Sparkles },
    { id: 'calculator', label: 'Calculator', icon: CalcIcon },
    { id: 'researcher', label: 'AI Researcher', icon: Search },
    { id: 'atomic-playground', label: 'Atomic Playground 3D', icon: Atom },
    { id: 'physics-playground', label: 'Physics Playground 3D', icon: Zap },
    { id: 'history', label: 'History', icon: History },
    { id: 'profile', label: 'Profile', icon: Settings },
  ];

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return (
          <div className="space-y-12">
            {/* Welcome Banner */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative p-12 overflow-hidden group chip-card"
            >
              <div className={cn(
                "absolute inset-0 transition-colors duration-1000",
                theme === 'dark' ? "bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" : "bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400"
              )} />
              <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
              <div className="absolute inset-0 opacity-0 group-hover:opacity-30 transition-opacity duration-700 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.4),transparent_70%)]" />
              
              <div className="relative z-10 flex items-center justify-between">
                <div className="space-y-4">
                  <h2 className="text-5xl font-black tracking-tighter text-white drop-shadow-2xl">Welcome to IntelliSheet!</h2>
                  <p className="text-xl text-white/90 font-medium tracking-tight">Your AI-powered study companion for academic excellence</p>
                </div>
                <div className="hidden lg:block p-8 bg-white/10 backdrop-blur-2xl rounded-2xl border border-white/20 shadow-2xl group-hover:scale-110 transition-transform duration-500">
                  <GraduationCap className="w-20 h-20 text-white" />
                </div>
              </div>
            </motion.div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { label: 'Current Level', value: stats.level, sub: `${stats.xp % 200} total XP earned`, icon: BarChart3, color: theme === 'dark' ? 'text-cyan-400' : 'text-cyan-600', bg: theme === 'dark' ? 'bg-cyan-500/10' : 'bg-cyan-500/5' },
                { label: 'Badges Earned', value: stats.badges.length, sub: 'Keep going to unlock more!', icon: Award, color: theme === 'dark' ? 'text-purple-400' : 'text-purple-600', bg: theme === 'dark' ? 'bg-purple-500/10' : 'bg-purple-500/5' },
                { label: 'Recent Activity', value: history.length, sub: 'Total items generated', icon: History, color: theme === 'dark' ? 'text-orange-400' : 'text-orange-600', bg: theme === 'dark' ? 'bg-orange-500/10' : 'bg-orange-500/5' },
              ].map((stat, i) => (
                <div key={i} className="chip-card ghostly-tint p-8 group">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-bold text-zinc-400 tracking-tight">{stat.label}</h3>
                    <div className={cn("p-3 rounded-xl transition-all duration-500 group-hover:scale-110 group-hover:rotate-6", stat.bg)}>
                      <stat.icon className={cn("w-6 h-6", stat.color)} />
                    </div>
                  </div>
                  <h4 className="text-4xl font-black theme-heading mb-2 tracking-tighter">{stat.value}</h4>
                  <p className="theme-subtext text-sm opacity-70 group-hover:opacity-100 transition-opacity">{stat.sub}</p>
                </div>
              ))}
            </div>

            <div className="space-y-8">
              <h2 className="text-3xl theme-heading">All Modules</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {navItems.filter(item => item.id !== 'dashboard' && item.id !== 'history' && item.id !== 'profile').map((module, i) => (
                  <button 
                    key={i}
                    onClick={() => setActiveModule(module.id as Module)}
                    className={cn(
                      "group relative p-8 transition-all text-left overflow-hidden chip-card ghostly-tint",
                      theme === 'dark' ? "border-white/5" : "border-black/5"
                    )}
                  >
                    {/* Hover Glow Effect */}
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-cyan-500/10 via-transparent to-purple-500/10" />
                    
                    <div className="relative z-10 flex items-start gap-6">
                      <div className="p-5 rounded-2xl bg-cyan-500/5 group-hover:bg-cyan-500/10 transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 shadow-lg shadow-cyan-500/0 group-hover:shadow-cyan-500/20">
                        <module.icon className="w-8 h-8 text-cyan-400" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[8px] font-mono text-cyan-500/50 uppercase tracking-[0.2em]">Module_ID: {module.id.substring(0, 4)}_{i+100}</span>
                          <div className="w-1 h-1 rounded-full bg-cyan-500/30" />
                        </div>
                        <h4 className="text-xl font-bold theme-heading group-hover:text-cyan-400 transition-colors tracking-tight">{module.label}</h4>
                        <p className="theme-subtext text-sm mt-2 leading-relaxed opacity-70 group-hover:opacity-100 transition-opacity">
                          {module.id === 'academic-notes' && 'Generate comprehensive study notes with concepts, formulas, and important questions.'}
                          {module.id === 'competitive-notes' && 'Advanced theory and strategies for JEE, NEET, and other competitive exams.'}
                          {module.id === 'formula-sheet' && 'Clean, organized formula sheets with variable definitions.'}
                          {module.id === 'test-generator' && 'Create timed tests with instant evaluation and detailed explanations.'}
                          {module.id === 'practice' && 'Untimed practice with instant feedback and step-by-step solutions.'}
                          {module.id === 'video-finder' && 'Discover the best educational videos for your syllabus.'}
                          {module.id === 'flashcards' && 'Interactive flashcards with spaced repetition for effective memorization.'}
                          {module.id === 'solutions' && 'Get step-by-step solutions for problems via text, image, or file upload.'}
                          {module.id === 'summarizer' && 'Generate concise summaries from text, images, or documents.'}
                          {module.id === 'calculator' && 'Standard calculator with AI-powered unit converter.'}
                          {module.id === 'researcher' && 'Deep research on any topic with AI insights.'}
                          {module.id === 'atomic-playground' && 'High-performance interactive 3D atom simulation with De Broglie wave orbits and quantum cloud models.'}
                          {module.id === 'physics-playground' && 'Interactive physics sandbox with precision RK4 ballistics, orbital gravity, chaotic pendulums, electromagnetic fields & 3D collisions.'}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      case 'academic-notes':
        return <AcademicNotes userPrefs={userPrefs} onComplete={data => addToHistory('academic-notes', `Notes: ${data.chapters[0]}`, data)} />;
      case 'competitive-notes':
        return <CompetitiveNotes userPrefs={userPrefs} onComplete={data => addToHistory('competitive-notes', `${data.exam}: ${data.chapters[0]}`, data)} />;
      case 'formula-sheet':
        return <FormulaSheet userPrefs={userPrefs} onComplete={data => addToHistory('formula-sheet', `Formulas: ${data.chapters[0]}`, data)} />;
      case 'test-generator':
        return <TestGenerator userPrefs={userPrefs} onComplete={data => addToHistory('test-generator', `Test: ${data.exam || 'Custom'}`, data)} />;
      case 'practice':
        return <PracticeSession userPrefs={userPrefs} onComplete={data => addToHistory('practice', `Practice: ${data.exam || 'Custom'}`, data)} />;
      case 'video-finder':
        return <VideoFinder onComplete={data => addToHistory('video-finder', `Videos: ${data.syllabus}`, data)} />;
      case 'flashcards':
        return <Flashcards onComplete={data => addToHistory('flashcards', `Flashcards: ${data.topic}`, data)} />;
      case 'solutions':
        return <Solutions onComplete={data => addToHistory('solutions', `Solution: ${data.question.substring(0, 30)}...`, data)} />;
      case 'summarizer':
        return <Summarizer onComplete={data => addToHistory('summarizer', `Summary: ${data.text.substring(0, 30)}...`, data)} />;
      case 'calculator':
        return <Calculator />;
      case 'researcher':
        return <AIResearcher onComplete={data => addToHistory('researcher', `Research: ${data.topic}`, data)} />;
      case 'atomic-playground':
        return <AtomicPlayground onClose={() => setActiveModule('dashboard')} theme={theme} />;
      case 'physics-playground':
        return <PhysicsPlayground onClose={() => setActiveModule('dashboard')} theme={theme} />;
      case 'history':
        return <HistoryView history={history} />
      case 'profile':
        return <Profile stats={stats} userPrefs={userPrefs} onUpdatePrefs={handleSetupComplete} />;
      default:
        return (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
            <div className="p-6 bg-zinc-900 rounded-full border border-white/10">
              <Zap className="w-12 h-12 text-cyan-400" />
            </div>
            <h2 className="text-2xl font-bold">Module Under Construction</h2>
            <p className="text-zinc-500 max-w-md">We're working hard to bring you the best AI-powered study tools. Check back soon!</p>
            <NeonButton onClick={() => setActiveModule('dashboard')}>Back to Dashboard</NeonButton>
          </div>
        );
    }
  };

  if (activeModule === 'physics-playground') {
    return (
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <div className="fixed inset-0 z-50 bg-slate-950 overflow-hidden">
          <PhysicsPlayground onClose={() => setActiveModule('dashboard')} theme={theme} />
        </div>
      </ThemeContext.Provider>
    );
  }

  if (activeModule === 'atomic-playground') {
    return (
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <div className="fixed inset-0 z-50 bg-slate-950 overflow-hidden">
          <AtomicPlayground onClose={() => setActiveModule('dashboard')} theme={theme} />
        </div>
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <div className={cn(
        "min-h-screen transition-colors duration-1000",
        theme === 'dark' ? "text-white" : "text-zinc-900"
      )}>
        <AnimatePresence>
          {showIntro && <IntroAnimation onComplete={handleIntroComplete} />}
        </AnimatePresence>
        
        <CosmicBackground theme={theme} />
        
        {showSetup && <SetupModal onComplete={handleSetupComplete} />}
        
        {/* Mobile Header */}
        <header className={cn(
          "lg:hidden flex items-center justify-between p-4 border-b backdrop-blur-xl sticky top-0 z-50 transition-colors duration-500",
          theme === 'dark' ? "border-white/5 bg-black/40" : "border-slate-200/80 bg-white/80"
        )}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-zinc-900 rounded-xl flex items-center justify-center shadow-lg border border-cyan-500/30 overflow-hidden shrink-0">
              <img 
                src={appLogo} 
                alt="IntelliSheet Logo" 
                className="w-full h-full object-cover"
              />
            </div>
            <span className={cn(
              "font-bold text-xl tracking-tight bg-clip-text text-transparent bg-gradient-to-r",
              theme === 'dark' ? "from-white to-zinc-400" : "from-slate-900 to-slate-600"
            )}>IntelliSheet</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="p-2 text-zinc-400 hover:text-zinc-600 transition-colors">
              {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-cyan-600" />}
            </button>
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-zinc-400 hover:text-zinc-600 transition-colors">
              {isMobileMenuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </header>

        <AnimatePresence>
          {isLoginModalOpen && (
            <LoginModal 
              isOpen={isLoginModalOpen} 
              onClose={() => setIsLoginModalOpen(false)} 
              userPrefs={userPrefs}
              onUpdatePrefs={handleSetupComplete}
            />
          )}
        </AnimatePresence>

        <div className="flex">
          {/* Sidebar */}
          <aside 
            className={cn(
              "fixed inset-y-0 left-0 z-40 border-r transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] lg:sticky lg:h-screen lg:block overflow-hidden",
              theme === 'dark' ? "bg-transparent border-white/5" : "bg-gradient-to-b from-white/95 via-slate-50/90 to-sky-50/80 backdrop-blur-3xl border-slate-300/80 shadow-[10px_0_30px_-5px_rgba(15,23,42,0.08)]",
              isSidebarCollapsed ? "w-24" : "w-80",
              isMobileMenuOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
            )}
          >
            {/* Sidebar Background Video (Dark Mode Only) */}
            {theme === 'dark' && (
              <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
                <video
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="auto"
                  className="w-full h-full object-cover opacity-100"
                >
                  <source src="https://storage.googleapis.com/static.antigravity.dev/projects/19dc48fa-8464-4130-9223-44a35dd64377/attachments/05178330-1094-4348-895c-788876a40d04.mp4" type="video/mp4" />
                </video>
                <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/80 to-black/90 pointer-events-none mix-blend-multiply" />
              </div>
            )}
            <div className="flex flex-col h-full backdrop-blur-[2px] relative z-10">
              <div className={cn("p-6 flex items-center", isSidebarCollapsed ? "justify-center flex-col gap-3" : "justify-between")}>
                {!isSidebarCollapsed ? (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-3"
                  >
                    <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.35)] border border-cyan-500/40 overflow-hidden group shrink-0">
                      <img 
                        src={appLogo} 
                        alt="IntelliSheet Logo" 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                    </div>
                    <span className={cn(
                      "font-extrabold text-2xl tracking-tighter bg-clip-text text-transparent bg-gradient-to-r",
                      theme === 'dark' ? "from-white via-slate-200 to-cyan-400" : "from-slate-900 via-indigo-950 to-cyan-700"
                    )}>IntelliSheet</span>
                  </motion.div>
                ) : (
                  <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.35)] border border-cyan-500/40 overflow-hidden group shrink-0 my-1">
                    <img 
                      src={appLogo} 
                      alt="IntelliSheet Logo" 
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                  </div>
                )}
                <button 
                  onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                  className={cn(
                    "hidden lg:flex p-2.5 rounded-xl transition-all duration-300 border cursor-pointer",
                    theme === 'dark' ? "hover:bg-white/5 border-transparent text-zinc-400 hover:text-white" : "bg-white/80 border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-slate-900 shadow-sm"
                  )}
                >
                  {isSidebarCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
                </button>
              </div>

              <div className="px-8 mb-4">
                {!isSidebarCollapsed && (
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-1.5 h-1.5 bg-cyan-500 rounded-full animate-pulse" />
                    <span className={cn("text-[10px] font-extrabold tracking-[0.2em] uppercase", theme === 'dark' ? "text-cyan-400/90" : "text-cyan-700")}>AI Powered Learning</span>
                  </div>
                )}
              </div>

              <nav className="flex-1 px-4 py-2 space-y-2 overflow-y-auto custom-scrollbar">
                {navItems.map(item => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveModule(item.id as Module);
                      setIsMobileMenuOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 group relative overflow-hidden cursor-pointer",
                      activeModule === item.id 
                        ? (theme === 'dark' ? "text-white" : "bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl shadow-slate-900/20 border border-slate-700/60 ring-1 ring-cyan-500/30")
                        : (theme === 'dark' ? "text-zinc-400 hover:text-zinc-100 hover:bg-white/5" : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 border border-transparent hover:border-slate-300/60")
                    )}
                  >
                    {activeModule === item.id && theme === 'dark' && (
                      <motion.div 
                        layoutId="active-bg"
                        className="absolute inset-0 bg-white/10 backdrop-blur-md"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      />
                    )}
                    <div className={cn(
                      "p-2 rounded-xl transition-all duration-300 relative z-10 shrink-0",
                      activeModule === item.id 
                        ? (theme === 'dark' ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30" : "bg-cyan-500/25 text-cyan-300 border border-cyan-400/40 shadow-sm")
                        : (theme === 'dark' ? "bg-transparent group-hover:bg-white/5 text-zinc-400 group-hover:text-cyan-400" : "bg-slate-100/80 group-hover:bg-slate-200 text-slate-500 group-hover:text-cyan-700 border border-slate-200/80")
                    )}>
                      <item.icon className="w-5 h-5 shrink-0" />
                    </div>
                    {!isSidebarCollapsed && (
                      <span className={cn(
                        "font-bold text-sm tracking-wide relative z-10 transition-all duration-300",
                        activeModule === item.id 
                          ? "text-base scale-105 origin-left text-white" 
                          : (theme === 'dark' ? "text-zinc-400 group-hover:text-zinc-200" : "text-slate-700 group-hover:text-slate-950")
                      )}>
                        {item.label}
                      </span>
                    )}
                    {activeModule === item.id && (
                      <motion.div 
                        layoutId="active-indicator"
                        className="absolute left-0 w-1.5 h-8 bg-gradient-to-b from-cyan-400 via-sky-400 to-blue-600 rounded-r-full shadow-[0_0_15px_rgba(6,182,212,0.8)] z-20"
                      />
                    )}
                  </button>
                ))}
              </nav>

              <div className={cn(
                "p-5 border-t space-y-4 backdrop-blur-md transition-colors duration-500",
                theme === 'dark' ? "border-white/5 bg-black/40" : "border-slate-200/90 bg-white/80 shadow-sm"
              )}>
                {!isSidebarCollapsed && (
                  <div className="mb-4 px-2">
                    <div className="flex justify-between items-end mb-2">
                      <span className={cn("text-[11px] font-extrabold uppercase tracking-widest", theme === 'dark' ? "text-zinc-500" : "text-slate-500")}>Current Level</span>
                      <span className={cn("text-2xl font-black italic", theme === 'dark' ? "text-white text-glow-cyan" : "text-cyan-700")}>{stats.level}</span>
                    </div>
                    <div className={cn("h-2 w-full rounded-full overflow-hidden p-0.5 border", theme === 'dark' ? "bg-white/5 border-white/10" : "bg-slate-100 border-slate-300/80")}>
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(4, (stats.xp % 200) / 2)}%` }}
                        className="h-full bg-gradient-to-r from-cyan-500 via-sky-400 to-blue-600 rounded-full"
                      />
                    </div>
                  </div>
                )}
                
                <button 
                  onClick={toggleTheme}
                  className={cn(
                    "w-full flex items-center gap-4 p-3.5 rounded-2xl transition-all group cursor-pointer border",
                    theme === 'dark' ? "text-zinc-400 hover:bg-white/5 hover:text-zinc-200 border-transparent" : "text-slate-700 bg-slate-100/90 hover:bg-slate-200/90 border-slate-200/80 shadow-sm"
                  )}
                >
                  {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-cyan-600" />}
                  {!isSidebarCollapsed && <span className="font-bold text-sm">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
                </button>
                <button 
                  onClick={() => setIsLoginModalOpen(true)}
                  className={cn(
                    "w-full flex items-center gap-4 px-4 py-4 rounded-2xl transition-all group overflow-hidden relative",
                    theme === 'dark' ? "bg-white/5 hover:bg-white/10" : "bg-slate-200/70 hover:bg-slate-200"
                  )}
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center overflow-hidden border border-white/5 shadow-inner">
                    <AvatarImage prefs={userPrefs} className="w-full h-full" />
                  </div>
                  {!isSidebarCollapsed && (
                    <div className="text-left">
                      <p className={cn("text-sm font-bold", theme === 'dark' ? "text-white" : "text-slate-900")}>
                        {userPrefs.username || 'Guest User'}
                      </p>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Profile & Sync</p>
                    </div>
                  )}
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0 relative">
            <div className="max-w-6xl mx-auto p-6 lg:p-16 space-y-12">
              <header className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                <div>
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 mb-2"
                  >
                    <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
                    <span className="text-[10px] font-bold text-cyan-500 uppercase tracking-[0.2em]">AI Powered Learning</span>
                  </motion.div>
                  <motion.h1 
                    key={activeModule}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={cn(
                      "text-4xl md:text-5xl font-black tracking-tight",
                      theme === 'dark' ? "text-white" : "text-zinc-900"
                    )}
                  >
                    {navItems.find(n => n.id === activeModule)?.label}
                  </motion.h1>
                  <p className="text-zinc-500 mt-2 text-lg max-w-xl">
                    {activeModule === 'dashboard' ? 'Welcome back! Your academic journey is looking bright today.' : 'Harnessing advanced AI to streamline your study process.'}
                  </p>
                </div>
              </header>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeModule}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                >
                  {renderModule()}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>

        <style>{`
          .custom-scrollbar::-webkit-scrollbar {
            width: 4px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: ${theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'};
            border-radius: 10px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: ${theme === 'dark' ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)'};
          }
        `}</style>
      </div>
    </ThemeContext.Provider>
  );
}
