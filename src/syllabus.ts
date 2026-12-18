// Student track (level, programme, branch) and syllabus data.
// Everything here works without an AI key: the defaults are built in.

export type Level = 'school' | 'university';

export interface SyllabusSubject {
  id: string;
  name: string;
  chapters: string[];
}

export interface Track {
  level: Level;
  /** School board or university programme, e.g. "CBSE" or "BTech". */
  programme: string;
  /** School grade ("Grade 9") or university year/term, e.g. "Semester 5". */
  year: string;
  /** 11-12 stream: Science PCM, Commerce, Arts... */
  stream?: string;
  /** BTech-style branch: CSE, ECE, Mechanical... */
  branch?: string;
  /** Inside a branch: Core, AIML, Data Science... */
  specialisation?: string;
  institute: string;
  country: string;
}

export const SCHOOL_BOARDS = [
  'CBSE',
  'ICSE',
  'State Board',
  'IB (International Baccalaureate)',
  'IGCSE (Cambridge)',
];

export const SCHOOL_GRADES = ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];

export const SCHOOL_STREAMS = ['Science - PCM', 'Science - PCB', 'Science - PCMB', 'Commerce', 'Arts / Humanities'];

export const UNIVERSITY_PROGRAMMES = [
  'BTech',
  'BE',
  'BSc',
  'BCom',
  'BA',
  'BBA',
  'BCA',
  'MCA',
  'MBA',
  'MBBS',
];

/** Exam suggestions for the free-text course/programme field. */
export const EXAM_SUGGESTIONS = [
  'JEE Main',
  'JEE Advanced',
  'NEET',
  'CUET',
  'GATE',
  'CAT',
  'UPSC Civil Services',
];

/** Programmes that use engineering branches. */
const BRANCH_PROGRAMMES = ['BTech', 'BE'];

export const BRANCHES: Record<string, string[]> = {
  BTech: ['CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Chemical', 'Aerospace', 'Biotechnology'],
  BE: ['CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Chemical', 'Instrumentation'],
};

export const SPECIALISATIONS: Record<string, string[]> = {
  CSE: ['Core', 'AIML', 'Data Science', 'Cyber Security', 'Cloud Computing', 'Full Stack'],
  IT: ['Core', 'Cloud Computing', 'Cyber Security', 'Networking'],
  ECE: ['Core', 'VLSI', 'Embedded Systems', 'Communication Systems'],
  EEE: ['Core', 'Power Systems', 'Control Systems', 'Electric Vehicles'],
  Mechanical: ['Core', 'Thermal', 'Design', 'Robotics & Automation'],
  Civil: ['Core', 'Structural', 'Transportation', 'Environmental'],
  Chemical: ['Core', 'Process Engineering', 'Petroleum', 'Materials'],
  Aerospace: ['Core', 'Aerodynamics', 'Propulsion', 'Avionics'],
  Biotechnology: ['Core', 'Genetic Engineering', 'Bioinformatics', 'Industrial Biotech'],
  Instrumentation: ['Core', 'Process Control', 'Sensors'],
};

export const UNIVERSITY_YEARS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
  'Year 1',
  'Year 2',
  'Year 3',
  'Year 4',
];

/** Suggestions for the institute field. Free text is always allowed. */
export const INSTITUTE_SUGGESTIONS = [
  'CBSE Board',
  'ICSE Board',
  'CISCE',
  'Delhi Public School',
  'Kendriya Vidyalaya',
  'Navodaya Vidyalaya',
  'Sanskriti School',
  'City Montessori School',
  'Bishop Cotton School',
  'Mayo College',
  'IB World School',
  'Cambridge International School',
  'IIM Ahmedabad',
  'IIM Bangalore',
  'IIM Calcutta',
  'IIM Lucknow',
  'IIT Bombay',
  'IIT Delhi',
  'IIT Madras',
  'IIT Kanpur',
  'IIT Kharagpur',
  'IIT Roorkee',
  'IIT Hyderabad',
  'NIT Trichy',
  'NIT Surathkal',
  'NIT Warangal',
  'IIIT Hyderabad',
  'IIIT Delhi',
  'BITS Pilani',
  'VIT Vellore',
  'SRM University',
  'Manipal Institute of Technology',
  'Amity University',
  'Thapar Institute of Engineering',
  'PES University',
  'RV College of Engineering',
  'Delhi Technological University',
  'Netaji Subhas University of Technology',
  'Anna University',
  'Jadavpur University',
  'University of Delhi',
  'University of Mumbai',
  'Calcutta University',
  'Bangalore University',
  'Panjab University',
  'Lovely Professional University',
  'Chandigarh University',
  'KIIT University',
  'Shiv Nadar University',
  'Ashoka University',
  'Christ University',
  'Symbiosis International University',
  'NMIMS Mumbai',
  'AIIMS New Delhi',
  'CMC Vellore',
  'JIPMER',
  'St. Xavier\u2019s College Mumbai',
  'Hindu College Delhi',
  'Loyola College Chennai',
];

const SCHOOL_CORE: Record<string, SyllabusSubject[]> = {
  'Grade 6': [
    { id: 's-math', name: 'Mathematics', chapters: ['Knowing Our Numbers', 'Whole Numbers', 'Playing with Numbers', 'Basic Geometrical Ideas', 'Understanding Elementary Shapes', 'Integers', 'Fractions', 'Decimals', 'Data Handling', 'Mensuration', 'Algebra', 'Ratio and Proportion'] },
    { id: 's-sci', name: 'Science', chapters: ['Food: Where Does It Come From?', 'Components of Food', 'Separation of Substances', 'Getting to Know Plants', 'Body Movements', 'The Living Organisms', 'Light, Shadows and Reflections', 'Electricity and Circuits', 'Magnets', 'Fun with Magnets'] },
    { id: 's-sst', name: 'Social Science', chapters: ['What, Where, How and When', 'In the Earliest Cities', 'Kings and Kingdoms', 'Maps', 'Our Country India', 'Diversity and Discrimination', 'Government'] },
    { id: 's-eng', name: 'English', chapters: ['Prose', 'Poetry', 'Supplementary Reader', 'Writing Skills', 'Grammar'] },
  ],
  'Grade 7': [
    { id: 's-math', name: 'Mathematics', chapters: ['Integers', 'Fractions and Decimals', 'Data Handling', 'Simple Equations', 'Lines and Angles', 'The Triangle and its Properties', 'Congruence of Triangles', 'Comparing Quantities', 'Rational Numbers', 'Practical Geometry', 'Perimeter and Area', 'Algebraic Expressions', 'Exponents and Powers', 'Symmetry', 'Visualising Solid Shapes'] },
    { id: 's-sci', name: 'Science', chapters: ['Nutrition in Plants', 'Nutrition in Animals', 'Fibre to Fabric', 'Heat', 'Acids, Bases and Salts', 'Physical and Chemical Changes', 'Weather, Climate and Adaptations', 'Winds, Storms and Cyclones', 'Soil', 'Respiration in Organisms', 'Transportation in Animals and Plants', 'Reproduction in Plants', 'Motion and Time', 'Electric Current and its Effects', 'Light', 'Water: A Precious Resource', 'Forests: Our Lifeline', 'Wastewater Story'] },
    { id: 's-sst', name: 'Social Science', chapters: ['Tracing Changes Through a Thousand Years', 'New Kings and Kingdoms', 'The Delhi Sultans', 'The Mughal Empire', 'Rulers and Buildings', 'Environment', 'Inside Our Earth', 'Our Changing Earth', 'Water', 'Natural Vegetation and Wildlife', 'On Equality', 'Role of the Government in Health', 'How the State Government Works'] },
    { id: 's-eng', name: 'English', chapters: ['Honeycomb Prose', 'Honeycomb Poetry', 'An Alien Hand', 'Writing Skills', 'Grammar'] },
  ],
  'Grade 8': [
    { id: 's-math', name: 'Mathematics', chapters: ['Rational Numbers', 'Linear Equations in One Variable', 'Understanding Quadrilaterals', 'Practical Geometry', 'Data Handling', 'Squares and Square Roots', 'Cubes and Cube Roots', 'Comparing Quantities', 'Algebraic Expressions and Identities', 'Visualising Solid Shapes', 'Mensuration', 'Exponents and Powers', 'Direct and Inverse Proportions', 'Factorisation', 'Introduction to Graphs', 'Playing with Numbers'] },
    { id: 's-sci', name: 'Science', chapters: ['Crop Production and Management', 'Microorganisms', 'Synthetic Fibres and Plastics', 'Materials: Metals and Non-Metals', 'Coal and Petroleum', 'Combustion and Flame', 'Conservation of Plants and Animals', 'Cell Structure and Functions', 'Reproduction in Animals', 'Reaching the Age of Adolescence', 'Force and Pressure', 'Friction', 'Sound', 'Chemical Effects of Electric Current', 'Some Natural Phenomena', 'Light', 'Stars and the Solar System', 'Pollution of Air and Water'] },
    { id: 's-sst', name: 'Social Science', chapters: ['How, When and Where', 'From Trade to Territory', 'Ruling the Countryside', 'Tribals, Dikus and the Vision of a Golden Age', 'Resources', 'Land, Soil, Water, Natural Vegetation and Wildlife Resources', 'Mineral and Power Resources', 'The Indian Constitution', 'Understanding Secularism', 'Why Do We Need a Parliament?', 'Judiciary'] },
    { id: 's-eng', name: 'English', chapters: ['Prose', 'Poetry', 'Supplementary Reader', 'Writing Skills', 'Grammar'] },
  ],
  'Grade 9': [
    { id: 's-math', name: 'Mathematics', chapters: ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Introduction to Euclid\u2019s Geometry', 'Lines and Angles', 'Triangles', 'Quadrilaterals', 'Areas of Parallelograms and Triangles', 'Circles', 'Constructions', 'Heron\u2019s Formula', 'Surface Areas and Volumes', 'Statistics', 'Probability'] },
    { id: 's-sci', name: 'Science', chapters: ['Matter in Our Surroundings', 'Is Matter Around Us Pure?', 'Atoms and Molecules', 'Structure of the Atom', 'The Fundamental Unit of Life', 'Tissues', 'Diversity in Living Organisms', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Work and Energy', 'Sound', 'Why Do We Fall Ill?', 'Natural Resources', 'Improvement in Food Resources'] },
    { id: 's-sst', name: 'Social Science', chapters: ['The French Revolution', 'Socialism in Europe and the Russian Revolution', 'Nazism and the Rise of Hitler', 'India - Size and Location', 'Physical Features of India', 'Drainage', 'Climate', 'Natural Vegetation and Wildlife', 'Democracy in the Contemporary World', 'What is Democracy? Why Democracy?', 'Constitutional Design', 'Electoral Politics', 'Working of Institutions'] },
    { id: 's-eng', name: 'English', chapters: ['Beehive Prose', 'Beehive Poetry', 'Moments Supplementary Reader', 'Writing Skills', 'Grammar'] },
    { id: 's-it', name: 'Information Technology', chapters: ['Introduction to IT', 'Computer Systems', 'Office Tools', 'Internet Basics', 'Digital Documentation', 'Spreadsheets'] },
  ],
  'Grade 10': [
    { id: 's-math', name: 'Mathematics', chapters: ['Real Numbers', 'Polynomials', 'Linear Equations', 'Quadratic Equations', 'Arithmetic Progressions', 'Coordinate Geometry', 'Trigonometry', 'Heights & Distances', 'Circles', 'Areas Related to Circles', 'Surface Areas & Volumes', 'Statistics', 'Probability'] },
    { id: 's-sci', name: 'Science', chapters: ['Chemical Reactions', 'Acids, Bases & Salts', 'Metals & Non-metals', 'Carbon & its Compounds', 'Life Processes', 'Control & Coordination', 'How do Organisms Reproduce?', 'Heredity', 'Light - Reflection & Refraction', 'Human Eye', 'Electricity', 'Magnetic Effects', 'Our Environment'] },
    { id: 's-sst', name: 'Social Science', chapters: ['Rise of Nationalism in Europe', 'Nationalism in India', 'Making of a Global World', 'Age of Industrialisation', 'Resources & Development', 'Forest & Wildlife', 'Water Resources', 'Agriculture', 'Minerals & Energy', 'Manufacturing Industries', 'Power Sharing', 'Federalism', 'Gender, Religion & Caste', 'Political Parties', 'Outcomes of Democracy', 'Development', 'Sectors of Economy', 'Money & Credit', 'Globalisation'] },
    { id: 's-eng', name: 'English', chapters: ['First Flight Prose', 'First Flight Poetry', 'Footprints Without Feet', 'Writing Skills', 'Grammar'] },
  ],
  'Grade 11': [
    { id: 's-math', name: 'Mathematics', chapters: ['Sets', 'Relations & Functions', 'Trigonometric Functions', 'Complex Numbers', 'Linear Inequalities', 'Permutations & Combinations', 'Binomial Theorem', 'Sequences & Series', 'Straight Lines', 'Conic Sections', '3D Geometry', 'Limits & Derivatives', 'Statistics', 'Probability'] },
    { id: 's-phy', name: 'Physics', chapters: ['Units & Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy & Power', 'System of Particles', 'Gravitation', 'Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermal Properties', 'Thermodynamics', 'Kinetic Theory', 'Oscillations', 'Waves'] },
    { id: 's-chem', name: 'Chemistry', chapters: ['Some Basic Concepts', 'Structure of Atom', 'Classification of Elements', 'Chemical Bonding', 'States of Matter', 'Thermodynamics', 'Equilibrium', 'Redox Reactions', 'Hydrogen', 's-Block Elements', 'p-Block Elements', 'Organic Chemistry Basics', 'Hydrocarbons', 'Environmental Chemistry'] },
    { id: 's-eng', name: 'English', chapters: ['Hornbill Prose', 'Hornbill Poetry', 'Snapshots', 'Writing Skills', 'Grammar'] },
  ],
  'Grade 12': [
    { id: 's-math', name: 'Mathematics', chapters: ['Relations & Functions', 'Inverse Trig', 'Matrices', 'Determinants', 'Continuity & Differentiability', 'Application of Derivatives', 'Integrals', 'Application of Integrals', 'Differential Equations', 'Vector Algebra', '3D Geometry', 'Linear Programming', 'Probability'] },
    { id: 's-phy', name: 'Physics', chapters: ['Electric Charges', 'Electrostatic Potential', 'Current Electricity', 'Moving Charges', 'Magnetism & Matter', 'EMI', 'Alternating Current', 'EM Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature', 'Atoms', 'Nuclei', 'Semiconductors'] },
    { id: 's-chem', name: 'Chemistry', chapters: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'd & f Block', 'Coordination Compounds', 'Haloalkanes', 'Alcohols & Phenols', 'Aldehydes & Ketones', 'Amines', 'Biomolecules'] },
    { id: 's-eng', name: 'English', chapters: ['Flamingo Prose', 'Flamingo Poetry', 'Vistas', 'Writing Skills', 'Grammar'] },
  ],
};

const PCB_ADD_ON: SyllabusSubject[] = [
  { id: 's-bio', name: 'Biology', chapters: ['The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom', 'Morphology of Flowering Plants', 'Anatomy of Flowering Plants', 'Cell: The Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division', 'Photosynthesis', 'Respiration in Plants', 'Human Reproduction', 'Genetics and Evolution', 'Ecology'] },
];

const COMMERCE_ADD_ON: SyllabusSubject[] = [
  { id: 's-acc', name: 'Accountancy', chapters: ['Theoretical Framework', 'Accounting Process', 'Reconstitution of Partnership', 'Admission of a Partner', 'Retirement of a Partner', 'Company Accounts', 'Financial Statement Analysis'] },
  { id: 's-bst', name: 'Business Studies', chapters: ['Nature and Significance of Management', 'Principles of Management', 'Business Environment', 'Planning', 'Organising', 'Staffing', 'Directing', 'Controlling', 'Financial Management', 'Marketing Management'] },
  { id: 's-eco', name: 'Economics', chapters: ['Introduction to Microeconomics', 'Consumer Equilibrium', 'Producer Behaviour', 'Forms of Market', 'National Income', 'Money and Banking', 'Government Budget', 'Balance of Payments'] },
];

const ARTS_ADD_ON: SyllabusSubject[] = [
  { id: 's-hist', name: 'History', chapters: ['Bricks, Beads and Bones', 'Kings, Farmers and Towns', 'Kinship, Caste and Class', 'Thinkers, Beliefs and Buildings', 'Colonialism and the Countryside', 'Rebels and the Raj'] },
  { id: 's-pol', name: 'Political Science', chapters: ['The Cold War Era', 'The End of Bipolarity', 'US Hegemony', 'Contemporary South Asia', 'International Organisations', 'Security in the Contemporary World'] },
  { id: 's-psy', name: 'Psychology', chapters: ['What is Psychology?', 'Methods of Enquiry in Psychology', 'Human Development', 'Sensory Processes', 'Learning', 'Memory'] },
];

const UNIVERSITY_BASE: Record<string, SyllabusSubject[]> = {
  BTech: [
    { id: 'u-math', name: 'Engineering Mathematics', chapters: ['Linear Algebra', 'Calculus & Limits', 'Differential Equations', 'Complex Variables', 'Probability & Statistics', 'Numerical Methods', 'Fourier & Laplace Transforms'] },
    { id: 'u-phy', name: 'Engineering Physics', chapters: ['Quantum Mechanics', 'Wave Optics & Interference', 'Lasers & Fiber Optics', 'Electromagnetic Theory', 'Solid State Physics', 'Superconductivity'] },
  ],
  BE: [
    { id: 'u-math', name: 'Engineering Mathematics', chapters: ['Linear Algebra', 'Calculus', 'Differential Equations', 'Transforms', 'Probability & Statistics'] },
    { id: 'u-mech', name: 'Engineering Mechanics', chapters: ['Statics of Particles', 'Equilibrium of Rigid Bodies', 'Trusses and Frames', 'Friction', 'Dynamics of Particles'] },
  ],
  BSc: [
    { id: 'u-chem', name: 'General Chemistry', chapters: ['Atomic Structure', 'Chemical Bonding', 'Thermodynamics', 'Kinetics', 'Coordination Chemistry', 'Spectroscopy', 'Electrochemistry'] },
    { id: 'u-calc', name: 'Calculus & Real Analysis', chapters: ['Limits and Continuity', 'Mean Value Theorems', 'Sequences and Series', 'Integration', 'Multivariable Calculus'] },
  ],
  BCom: [
    { id: 'u-acc', name: 'Financial Accounting', chapters: ['Accounting Principles', 'Journal and Ledger', 'Depreciation', 'Final Accounts', 'Partnership Accounts', 'Company Accounts'] },
    { id: 'u-law', name: 'Business Law', chapters: ['Indian Contract Act', 'Sale of Goods Act', 'Negotiable Instruments', 'Consumer Protection', 'Company Act 2013'] },
  ],
  BA: [
    { id: 'u-eng', name: 'English Literature', chapters: ['Poetry', 'Drama', 'Fiction', 'Literary Criticism', 'Indian Writing in English'] },
    { id: 'u-hist', name: 'History', chapters: ['Ancient India', 'Medieval India', 'Modern India', 'World History', 'Historiography'] },
  ],
  BBA: [
    { id: 'u-mgmt', name: 'Principles of Management', chapters: ['Planning', 'Organising', 'Staffing', 'Leading', 'Controlling', 'Business Ethics'] },
    { id: 'u-ob', name: 'Organisational Behaviour', chapters: ['Individual Behaviour', 'Perception', 'Group Dynamics', 'Leadership', 'Conflict and Negotiation'] },
  ],
  BCA: [
    { id: 'u-prog', name: 'Programming in C', chapters: ['Fundamentals', 'Control Structures', 'Arrays and Strings', 'Functions', 'Pointers', 'Structures', 'File Handling'] },
    { id: 'u-dbms', name: 'Database Management', chapters: ['ER Model', 'Relational Model', 'SQL', 'Normalisation', 'Transactions', 'Indexing'] },
  ],
  MCA: [
    { id: 'u-ads', name: 'Advanced Data Structures', chapters: ['Trees and Heaps', 'Graphs', 'Hashing', 'Advanced Sorting', 'String Algorithms'] },
    { id: 'u-se', name: 'Software Engineering', chapters: ['SDLC Models', 'Requirement Engineering', 'Design', 'Testing', 'Project Management'] },
  ],
  MBA: [
    { id: 'u-mkt', name: 'Marketing Management', chapters: ['Marketing Mix', 'Consumer Behaviour', 'Segmentation', 'Branding', 'Digital Marketing'] },
    { id: 'u-fin', name: 'Financial Management', chapters: ['Time Value of Money', 'Cost of Capital', 'Capital Budgeting', 'Working Capital', 'Capital Structure'] },
    { id: 'u-str', name: 'Strategic Management', chapters: ['SWOT and PESTEL', 'Porter\u2019s Five Forces', 'Blue Ocean Strategy', 'Corporate Governance', 'Mergers and Acquisitions'] },
  ],
  MBBS: [
    { id: 'm-anat', name: 'Anatomy', chapters: ['General Anatomy', 'Upper Limb', 'Lower Limb', 'Thorax', 'Abdomen', 'Head and Neck', 'Neuroanatomy'] },
    { id: 'm-physio', name: 'Physiology', chapters: ['Cell Physiology', 'Nerve and Muscle', 'Cardiovascular System', 'Respiratory System', 'Renal Physiology', 'Endocrinology'] },
    { id: 'm-biochem', name: 'Biochemistry', chapters: ['Biomolecules', 'Enzymes', 'Carbohydrate Metabolism', 'Lipid Metabolism', 'Molecular Biology'] },
  ],
};

const BTECH_BRANCH: Record<string, SyllabusSubject[]> = {
  CSE: [
    { id: 'b-dsa', name: 'Data Structures & Algorithms', chapters: ['Complexity Analysis', 'Arrays & Linked Lists', 'Stacks & Queues', 'Trees & Graphs', 'Hashing', 'Sorting & Searching', 'Dynamic Programming'] },
    { id: 'b-os', name: 'Operating Systems', chapters: ['Processes & Threads', 'CPU Scheduling', 'Synchronisation', 'Deadlocks', 'Memory Management', 'Virtual Memory', 'File Systems'] },
    { id: 'b-dbms', name: 'Database Systems', chapters: ['ER Model', 'Relational Algebra', 'SQL', 'Normalisation', 'Transactions', 'Indexing'] },
    { id: 'b-cn', name: 'Computer Networks', chapters: ['TCP/IP Suite', 'Data Link Layer', 'Network Layer', 'Transport Layer', 'Application Layer', 'Network Security'] },
  ],
  IT: [
    { id: 'b-web', name: 'Web Technologies', chapters: ['HTML & CSS', 'JavaScript', 'HTTP and REST', 'Frameworks', 'Security Basics'] },
    { id: 'b-dbms', name: 'Database Systems', chapters: ['ER Model', 'SQL', 'Normalisation', 'Transactions', 'Indexing'] },
    { id: 'b-cn', name: 'Computer Networks', chapters: ['OSI Model', 'Routing', 'TCP/IP', 'Network Security'] },
  ],
  ECE: [
    { id: 'b-edc', name: 'Electronic Devices & Circuits', chapters: ['Diodes', 'BJT', 'MOSFET', 'Amplifiers', 'Oscillators'] },
    { id: 'b-ss', name: 'Signals & Systems', chapters: ['Continuous Signals', 'Fourier Series', 'Fourier Transform', 'Laplace Transform', 'Z-Transform'] },
    { id: 'b-de', name: 'Digital Electronics', chapters: ['Boolean Algebra', 'Combinational Circuits', 'Sequential Circuits', 'Memory', 'Logic Families'] },
  ],
  EEE: [
    { id: 'b-ec', name: 'Electrical Circuits', chapters: ['Kirchhoff\u2019s Laws', 'Network Theorems', 'AC Circuits', 'Three Phase Systems', 'Transients'] },
    { id: 'b-em', name: 'Electrical Machines', chapters: ['Transformers', 'DC Machines', 'Induction Motors', 'Synchronous Machines'] },
    { id: 'b-cs', name: 'Control Systems', chapters: ['Transfer Functions', 'Time Response', 'Root Locus', 'Frequency Response', 'State Space'] },
  ],
  Mechanical: [
    { id: 'b-thermo', name: 'Engineering Thermodynamics', chapters: ['Zeroth Law', 'First Law', 'Second Law', 'Entropy', 'Power Cycles', 'Refrigeration'] },
    { id: 'b-som', name: 'Strength of Materials', chapters: ['Stress & Strain', 'Bending', 'Torsion', 'Beams', 'Columns'] },
    { id: 'b-td', name: 'Theory of Machines', chapters: ['Mechanisms', 'Velocity Analysis', 'Gears', 'Cams', 'Balancing', 'Vibrations'] },
  ],
  Civil: [
    { id: 'b-som', name: 'Strength of Materials', chapters: ['Stress & Strain', 'Shear Force & Bending Moment', 'Torsion', 'Deflection', 'Columns'] },
    { id: 'b-fluids', name: 'Fluid Mechanics', chapters: ['Fluid Properties', 'Hydrostatics', 'Flow Kinematics', 'Bernoulli', 'Pipe Flow'] },
    { id: 'b-concrete', name: 'Concrete Technology', chapters: ['Cement', 'Aggregates', 'Mix Design', 'Fresh Concrete', 'Hardened Concrete'] },
  ],
  Chemical: [
    { id: 'b-chem', name: 'Chemical Process Principles', chapters: ['Material Balance', 'Energy Balance', 'Stoichiometry', 'Recycle and Bypass'] },
    { id: 'b-mto', name: 'Mass Transfer', chapters: ['Diffusion', 'Distillation', 'Absorption', 'Extraction', 'Drying'] },
    { id: 'b-rxn', name: 'Chemical Reaction Engineering', chapters: ['Kinetics', 'Batch Reactors', 'CSTR', 'PFR', 'Catalysis'] },
  ],
  Aerospace: [
    { id: 'b-aero', name: 'Aerodynamics', chapters: ['Fluid Fundamentals', 'Airfoils', 'Lift and Drag', 'Compressible Flow', 'Wind Tunnel Testing'] },
    { id: 'b-prop', name: 'Propulsion', chapters: ['Thermodynamics of Propulsion', 'Jet Engines', 'Rockets', 'Performance'] },
  ],
  Biotechnology: [
    { id: 'b-biotech', name: 'Molecular Biology', chapters: ['DNA Replication', 'Transcription', 'Translation', 'Gene Regulation', 'Recombinant DNA'] },
    { id: 'b-bioeng', name: 'Bioprocess Engineering', chapters: ['Enzyme Kinetics', 'Bioreactors', 'Sterilisation', 'Downstream Processing'] },
  ],
  Instrumentation: [
    { id: 'b-sensors', name: 'Sensors and Transducers', chapters: ['Measurement Systems', 'Resistive Sensors', 'Capacitive Sensors', 'Optical Sensors', 'Signal Conditioning'] },
    { id: 'b-ctrl', name: 'Process Control', chapters: ['Controllers', 'Loop Tuning', 'PID Control', 'Industrial Automation'] },
  ],
};

const SPECIALISATION_SUBJECTS: Record<string, SyllabusSubject[]> = {
  AIML: [
    { id: 'x-ml', name: 'Machine Learning', chapters: ['Regression', 'Classification', 'Decision Trees', 'Support Vector Machines', 'Clustering', 'Model Evaluation'] },
    { id: 'x-dl', name: 'Deep Learning', chapters: ['Neural Networks', 'CNNs', 'RNNs and LSTM', 'Transformers', 'Regularisation'] },
    { id: 'x-ai', name: 'Artificial Intelligence', chapters: ['Search Algorithms', 'Adversarial Search', 'Knowledge Representation', 'Probabilistic Reasoning', 'NLP Basics'] },
  ],
  'Data Science': [
    { id: 'x-ds', name: 'Data Science Foundations', chapters: ['Data Cleaning', 'Exploratory Analysis', 'Statistical Inference', 'Feature Engineering', 'Visualisation'] },
    { id: 'x-big', name: 'Big Data Systems', chapters: ['Hadoop', 'Spark', 'Streaming', 'Data Lakes'] },
  ],
  'Cyber Security': [
    { id: 'x-sec', name: 'Network Security', chapters: ['Cryptography Basics', 'TLS and PKI', 'Firewalls', 'IDS/IPS', 'Web Security'] },
    { id: 'x-forensics', name: 'Digital Forensics', chapters: ['Evidence Handling', 'Disk Forensics', 'Memory Forensics', 'Incident Response'] },
  ],
  'Cloud Computing': [
    { id: 'x-cloud', name: 'Cloud Architecture', chapters: ['Virtualisation', 'Containers', 'Serverless', 'Storage Models', 'Cloud Security'] },
  ],
  'Full Stack': [
    { id: 'x-fs', name: 'Full Stack Development', chapters: ['Frontend Frameworks', 'APIs', 'Authentication', 'Deployment', 'Testing'] },
  ],
  VLSI: [{ id: 'x-vlsi', name: 'VLSI Design', chapters: ['MOS Transistor', 'CMOS Logic', 'Layout Design', 'Timing Analysis', 'Testing'] }],
  'Embedded Systems': [{ id: 'x-emb', name: 'Embedded Systems', chapters: ['Microcontrollers', 'Interfacing', 'RTOS', 'Low Power Design'] }],
  Thermal: [{ id: 'x-thermal', name: 'Heat Transfer', chapters: ['Conduction', 'Convection', 'Radiation', 'Heat Exchangers'] }],
  Design: [{ id: 'x-design', name: 'Machine Design', chapters: ['Design for Strength', 'Fatigue', 'Shafts and Bearings', 'Gears'] }],
  Structural: [{ id: 'x-struct', name: 'Structural Analysis', chapters: ['Determinate Structures', 'Indeterminate Structures', 'Matrix Methods', 'Earthquake Analysis'] }],
  'Power Systems': [{ id: 'x-power', name: 'Power Systems', chapters: ['Generation', 'Transmission', 'Distribution', 'Protection'] }],
};

export const DEFAULT_TRACK: Track = {
  level: 'school',
  programme: 'CBSE',
  year: 'Grade 10',
  stream: '',
  branch: '',
  specialisation: '',
  institute: '',
  country: 'India',
};

const withId = (subject: SyllabusSubject, index: number): SyllabusSubject => ({
  id: subject.id || `subj-${index}-${Date.now()}`,
  name: subject.name,
  chapters: subject.chapters.slice(),
});

/** The built-in syllabus for a track. Always returns at least one subject. */
export function buildDefaultSyllabus(track: Track): SyllabusSubject[] {
  const subjects: SyllabusSubject[] = [];
  const push = (list: SyllabusSubject[]) => list.forEach((s) => subjects.push(withId(s, subjects.length)));

  if (track.level === 'school') {
    push(SCHOOL_CORE[track.year] || SCHOOL_CORE['Grade 10']);

    const stream = track.stream || '';
    const isSenior = track.year === 'Grade 11' || track.year === 'Grade 12';
    if (isSenior && stream) {
      if (stream.includes('PCB') || stream.includes('PCMB')) push(PCB_ADD_ON);
      if (stream.includes('Commerce')) push(COMMERCE_ADD_ON);
      if (stream.includes('Arts')) push(ARTS_ADD_ON);
    }
    if (!isSenior) {
      // Keep the junior school list short and readable.
      return subjects.slice(0, 5);
    }
    return subjects;
  }

  const programme = track.programme || 'BTech';
  push(UNIVERSITY_BASE[programme] || UNIVERSITY_BASE.BTech);

  if (BRANCH_PROGRAMMES.includes(programme) && track.branch) {
    push(BTECH_BRANCH[track.branch] || []);
  }

  if (track.specialisation && SPECIALISATION_SUBJECTS[track.specialisation]) {
    push(SPECIALISATION_SUBJECTS[track.specialisation]);
  }

  // A university term should still get a full, varied list.
  if (subjects.length < 4) {
    push(UNIVERSITY_BASE.BTech.slice(0, 2));
  }
  return subjects;
}

export function syllabusToSubjects(syllabus: SyllabusSubject[] | undefined) {
  if (!syllabus || syllabus.length === 0) {
    return buildDefaultSyllabus(DEFAULT_TRACK).map((s) => ({ name: s.name, chapters: s.chapters }));
  }
  return syllabus.map((s) => ({ name: s.name, chapters: s.chapters }));
}

export function branchesFor(programme: string) {
  return BRANCHES[programme] || [];
}

export function specialisationsFor(branch: string) {
  return SPECIALISATIONS[branch] || [];
}

export function programmeKind(programme: string) {
  return BRANCH_PROGRAMMES.includes(programme) ? 'engineering' : 'general';
}

export function trackSummary(track: Partial<Track>) {
  const parts: string[] = [];
  if (track.level === 'university') {
    parts.push(track.programme || 'University');
    if (track.branch) parts.push(track.branch);
    if (track.specialisation && track.specialisation !== 'Core') parts.push(track.specialisation);
    if (track.year) parts.push(track.year);
  } else {
    parts.push(track.year || 'School');
    if (track.programme) parts.push(track.programme);
    if (track.stream) parts.push(track.stream);
  }
  if (track.institute) parts.push(track.institute);
  return parts.join(' \u00b7 ');
}

/** Old saved preferences get a matching track. Nothing breaks on first load. */
export function migratePreferences(raw: any) {
  const prefs = { ...(raw || {}) };
  const grade: string = prefs.grade || 'Grade 10';
  const isUniversity = grade === 'Undergraduate';

  if (!prefs.level) prefs.level = isUniversity ? 'university' : 'school';
  if (!prefs.year) prefs.year = isUniversity ? 'Semester 1' : grade;
  if (!prefs.institute) prefs.institute = prefs.board === 'CBSE' ? 'CBSE Board' : '';

  // Keep only real web sources for the saved syllabus, capped to a short list.
  if (Array.isArray(prefs.syllabusSources)) {
    prefs.syllabusSources = prefs.syllabusSources
      .map((s: any) => ({
        title: String(s?.title || s?.url || '').replace(/\s+/g, ' ').trim().slice(0, 160),
        url: String(s?.url || '').trim(),
      }))
      .filter((s: { url: string }) => /^https?:\/\//i.test(s.url))
      .slice(0, 8);
  } else {
    prefs.syllabusSources = [];
  }
  if (prefs.syllabusMode !== 'web' && prefs.syllabusMode !== 'outline') delete prefs.syllabusMode;

  if (prefs.level === 'university') {
    const legacyBoard: string = prefs.board || 'CSE';
    const map: Record<string, { programme: string; branch: string; specialisation: string }> = {
      CSE: { programme: 'BTech', branch: 'CSE', specialisation: 'Core' },
      'CSE AIML': { programme: 'BTech', branch: 'CSE', specialisation: 'AIML' },
      'B.Tech': { programme: 'BTech', branch: 'CSE', specialisation: 'Core' },
      MBA: { programme: 'MBA', branch: '', specialisation: '' },
      BBA: { programme: 'BBA', branch: '', specialisation: '' },
      'B.Sc': { programme: 'BSc', branch: '', specialisation: '' },
      'B.Com': { programme: 'BCom', branch: '', specialisation: '' },
    };
    const mapped = map[legacyBoard] || { programme: 'BTech', branch: 'CSE', specialisation: 'Core' };
    if (!prefs.programme) prefs.programme = mapped.programme;
    if (!prefs.branch) prefs.branch = mapped.branch;
    if (!prefs.specialisation) prefs.specialisation = mapped.specialisation;
  } else {
    if (!prefs.programme) prefs.programme = ['CBSE', 'ICSE', 'State Board', 'IB', 'IB (International Baccalaureate)'].includes(prefs.board) ? (prefs.board === 'IB' ? 'IB (International Baccalaureate)' : prefs.board) : 'CBSE';
    const senior = prefs.year === 'Grade 11' || prefs.year === 'Grade 12';
    if (!prefs.stream && senior) prefs.stream = 'Science - PCM';
    if (!prefs.stream) prefs.stream = '';
  }

  if (!Array.isArray(prefs.syllabus) || prefs.syllabus.length === 0) {
    prefs.syllabus = buildDefaultSyllabus({
      level: prefs.level,
      programme: prefs.programme,
      year: prefs.year,
      stream: prefs.stream,
      branch: prefs.branch,
      specialisation: prefs.specialisation,
      institute: prefs.institute,
      country: prefs.country || 'India',
    });
    prefs.syllabusSource = 'default';
    prefs.syllabusSources = [];
    delete prefs.syllabusMode;
  }

  return prefs;
}
