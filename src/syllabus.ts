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

export interface CatalogueProgramme {
  name: string;
  branches: string[];
  years: string[];
}

export interface CatalogueOfferings {
  kind: Level;
  boards: string[];
  grades: string[];
  programmes: CatalogueProgramme[];
  source: 'web' | 'catalogue';
  note?: string;
  sources?: { title: string; url: string }[];
}

export const SCHOOL_BOARDS = [
  'CBSE',
  'ICSE (CISCE)',
  'State Board',
  'IB (International Baccalaureate)',
  'IGCSE (Cambridge)',
  'NIOS',
  'Maharashtra State Board',
  'Tamil Nadu State Board',
  'Uttar Pradesh Board',
  'Karnataka State Board',
  'Kerala State Board',
  'Gujarat Board',
  'Rajasthan Board',
  'West Bengal Board',
  'Telangana Board',
  'Andhra Pradesh Board',
  'Madhya Pradesh Board',
  'Bihar Board',
  'Punjab Board',
  'Haryana Board',
];

export const SCHOOL_GRADES = ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];

export const SCHOOL_STREAMS = [
  'Science - PCM',
  'Science - PCB',
  'Science - PCMB',
  'Science - PCM with Computer Science',
  'Science - PCB with Computer Science',
  'Commerce',
  'Commerce with Maths',
  'Arts / Humanities',
  'Fine Arts',
  'Vocational / Skill',
];

export const UNIVERSITY_PROGRAMMES = [
  // Engineering and technology
  'BTech',
  'BE',
  'MTech',
  'ME',
  'Diploma',
  'Polytechnic',
  'ITI',
  'BArch',
  'BPlan',
  // Science and research
  'BSc',
  'MSc',
  'BSc Nursing',
  'MSc Nursing',
  'BSc Agriculture',
  'BFSc',
  'BVSc',
  // Commerce and management
  'BCom',
  'MCom',
  'BBA',
  'BBM',
  'BMS',
  'MBA',
  'PGDM',
  'BHM',
  'MHM',
  'CA Foundation',
  'CS Foundation',
  'CMA Foundation',
  // Arts, humanities and social science
  'BA',
  'MA',
  'BSW',
  'MSW',
  'BJMC',
  'BFA',
  'MFA',
  // Computer applications
  'BCA',
  'MCA',
  // Medical and allied health
  'MBBS',
  'BDS',
  'MD',
  'MS',
  'MDS',
  'BAMS',
  'BHMS',
  'BUMS',
  'BPharm',
  'PharmD',
  'MPharm',
  'BPT',
  'BOT',
  'BMLT',
  'BSc Optometry',
  'MPH',
  // Law
  'BA LLB',
  'LLB',
  'LLM',
  // Education and vocational
  'BEd',
  'MEd',
  'DElEd',
  'BElEd',
  'BPEd',
  'BVoc',
  // Design
  'BDes',
  'MDes',
  // Research
  'MPhil',
  'PhD',
];

/** Exam suggestions for the free-text course/programme field. */
export const EXAM_SUGGESTIONS = [
  'JEE Main',
  'JEE Advanced',
  'BITSAT',
  'VITEEE',
  'SRMJEEE',
  'MHT CET',
  'KCET',
  'WBJEE',
  'COMEDK',
  'NEET',
  'NEET PG',
  'INI CET',
  'CUET',
  'CUET PG',
  'CLAT',
  'NATA',
  'NID DAT',
  'UCEED',
  'GATE',
  'CAT',
  'CMAT',
  'CA Foundation',
  'CS Foundation',
  'CMA Foundation',
  'UPSC Civil Services',
  'SSC CGL',
  'IBPS PO',
  'NDA',
  'UGC NET',
  'CSIR NET',
  'CTET',
];

/** Programmes that use engineering branches. */
const BRANCH_PROGRAMMES = ['BTech', 'BE', 'MTech', 'ME', 'Diploma', 'Polytechnic'];

export const BRANCHES: Record<string, string[]> = {
  BTech: [
    'CSE',
    'IT',
    'ECE',
    'EEE',
    'Mechanical',
    'Civil',
    'Chemical',
    'Aerospace',
    'Biotechnology',
    'Instrumentation',
    'Automobile',
    'Mechatronics',
    'Mining',
    'Petroleum',
    'Marine Engineering',
    'Textile',
    'AI & Data Science',
  ],
  BE: ['CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Chemical', 'Instrumentation', 'Automobile', 'Mechatronics'],
  MTech: ['CSE', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Chemical', 'Aerospace', 'Biotechnology', 'VLSI Design', 'Structural'],
  ME: ['CSE', 'ECE', 'Mechanical', 'Civil', 'Thermal', 'Design', 'Structural'],
  Diploma: ['CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Chemical', 'Automobile', 'Mechatronics', 'Mining'],
  Polytechnic: ['CSE', 'IT', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Chemical', 'Automobile', 'Mechatronics'],
  BSc: ['Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology', 'Computer Science', 'Statistics', 'Biotechnology', 'Microbiology', 'Biochemistry', 'Electronics'],
  BCom: ['General', 'Accounting & Finance', 'Banking & Insurance', 'Computer Applications', 'Taxation', 'Marketing'],
  BA: ['English', 'History', 'Political Science', 'Economics', 'Psychology', 'Sociology', 'Geography', 'Philosophy', 'Hindi', 'Sanskrit', 'Journalism & Mass Communication', 'Public Administration'],
  BBA: ['General', 'Finance', 'Marketing', 'Human Resource', 'International Business', 'Business Analytics', 'Digital Marketing'],
  BCA: ['General', 'Data Science', 'Cyber Security', 'Cloud Computing', 'Full Stack Development', 'AI & Machine Learning'],
  MCA: ['General', 'Data Science', 'Cyber Security', 'Cloud Computing', 'AI & Machine Learning'],
  MBA: ['Finance', 'Marketing', 'Human Resource', 'Operations', 'Business Analytics', 'Information Technology', 'International Business', 'Entrepreneurship'],
  BDes: ['Communication Design', 'Product Design', 'Fashion Design', 'Interaction Design', 'Interior Design', 'Game Design'],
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
  Automobile: ['Core', 'Electric Vehicles', 'Powertrain', 'Vehicle Dynamics'],
  Mechatronics: ['Core', 'Robotics', 'Industrial Automation', 'Embedded Control'],
  Mining: ['Core', 'Mine Planning', 'Mineral Processing', 'Mine Safety'],
  Petroleum: ['Core', 'Drilling', 'Reservoir Engineering', 'Natural Gas'],
  'Marine Engineering': ['Core', 'Marine Propulsion', 'Ship Maintenance', 'Marine Electrical'],
  Textile: ['Core', 'Textile Chemistry', 'Fabric Manufacturing', 'Apparel Technology'],
  'AI & Data Science': ['Core', 'Machine Learning', 'Data Engineering', 'Computer Vision'],
  'VLSI Design': ['Core', 'Digital VLSI', 'Analog VLSI', 'Physical Design'],
  Structural: ['Core', 'Earthquake Engineering', 'Steel Structures', 'Concrete Structures'],
  Thermal: ['Core', 'Heat Transfer', 'IC Engines', 'Refrigeration'],
  Design: ['Core', 'Machine Design', 'CAD/CAM', 'Product Design'],
  Physics: ['General', 'Astrophysics', 'Electronics', 'Nuclear Physics', 'Materials Science'],
  Chemistry: ['General', 'Analytical', 'Organic', 'Inorganic', 'Physical'],
  Mathematics: ['General', 'Pure', 'Applied', 'Statistics'],
  Botany: ['General', 'Plant Biotechnology', 'Ecology', 'Taxonomy'],
  Zoology: ['General', 'Genetics', 'Fisheries', 'Entomology'],
  'Computer Science': ['Core', 'AI & ML', 'Data Science', 'Cyber Security', 'Full Stack'],
  Statistics: ['General', 'Data Analytics', 'Actuarial Science', 'Biostatistics'],
  Microbiology: ['General', 'Medical Microbiology', 'Industrial Microbiology', 'Immunology'],
  Biochemistry: ['General', 'Clinical Biochemistry', 'Industrial Biochemistry', 'Molecular Biology'],
  Electronics: ['General', 'Embedded Systems', 'VLSI', 'Communication Systems'],
  Finance: ['Core', 'Investment Banking', 'Portfolio Management', 'FinTech'],
  Marketing: ['Core', 'Digital Marketing', 'Brand Management', 'Sales'],
  'Human Resource': ['Core', 'Talent Acquisition', 'Learning & Development', 'Industrial Relations'],
  'Business Analytics': ['Core', 'Data Visualisation', 'Predictive Modelling', 'Business Intelligence'],
  'Data Science': ['Core', 'Machine Learning', 'Big Data', 'Data Engineering'],
  'Cyber Security': ['Core', 'Ethical Hacking', 'Network Security', 'Digital Forensics'],
  'Cloud Computing': ['Core', 'Cloud Architecture', 'DevOps', 'Cloud Security'],
  'AI & Machine Learning': ['Core', 'Deep Learning', 'NLP', 'Computer Vision'],
  'Full Stack Development': ['Core', 'Frontend', 'Backend', 'DevOps'],
  'Communication Design': ['Core', 'Graphic Design', 'UI/UX', 'Illustration'],
  'Product Design': ['Core', 'Industrial Design', 'UX Research', 'Design Strategy'],
  'Fashion Design': ['Core', 'Textile Design', 'Apparel Design', 'Fashion Merchandising'],
  'Interaction Design': ['Core', 'UX Design', 'Motion Design', 'Service Design'],
  'Interior Design': ['Core', 'Residential Design', 'Commercial Design', 'Space Planning'],
  'Game Design': ['Core', 'Game Art', 'Game Programming', 'Level Design'],
  'Accounting & Finance': ['Core', 'Financial Reporting', 'Auditing', 'Taxation'],
  Taxation: ['Core', 'Direct Tax', 'GST', 'Tax Planning'],
  'Banking & Insurance': ['Core', 'Banking Operations', 'Insurance', 'Risk Management'],
  'Computer Applications': ['Core', 'Office Automation', 'Web Design', 'Data Management'],
  English: ['General', 'Literature', 'Linguistics', 'Creative Writing'],
  History: ['General', 'Ancient India', 'Modern India', 'World History'],
  'Political Science': ['General', 'International Relations', 'Public Policy', 'Comparative Politics'],
  Economics: ['General', 'Microeconomics', 'Macroeconomics', 'Development Economics'],
  Psychology: ['General', 'Clinical Psychology', 'Counselling', 'Organisational Behaviour'],
  Sociology: ['General', 'Social Research', 'Rural Sociology', 'Criminology'],
  'Journalism & Mass Communication': ['General', 'Print Journalism', 'Broadcast', 'Public Relations'],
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
  'Semester 9',
  'Semester 10',
  'Year 1',
  'Year 2',
  'Year 3',
  'Year 4',
  'Year 5',
  'Year 6',
  'Internship',
  'Coursework',
  'Dissertation',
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
  'Maharashtra State Board',
  'Tamil Nadu State Board',
  'Uttar Pradesh Board',
  'Karnataka State Board',
  'Kerala State Board',
  'IIM Ahmedabad',
  'IIM Bangalore',
  'IIM Calcutta',
  'IIM Lucknow',
  'IIM Indore',
  'IIM Kozhikode',
  'XLRI Jamshedpur',
  'XIMB Bhubaneswar',
  'IIT Bombay',
  'IIT Delhi',
  'IIT Madras',
  'IIT Kanpur',
  'IIT Kharagpur',
  'IIT Roorkee',
  'IIT Hyderabad',
  'IIT Guwahati',
  'IIT BHU Varanasi',
  'IIT Indore',
  'IIT Gandhinagar',
  'NIT Trichy',
  'NIT Surathkal',
  'NIT Warangal',
  'NIT Calicut',
  'NIT Rourkela',
  'IIIT Hyderabad',
  'IIIT Bangalore',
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
  'Jamia Millia Islamia',
  'Aligarh Muslim University',
  'Banaras Hindu University',
  'University of Hyderabad',
  'Jawaharlal Nehru University',
  'Osmania University',
  'Lovely Professional University',
  'Chandigarh University',
  'KIIT University',
  'Shiv Nadar University',
  'Ashoka University',
  'Christ University',
  'Symbiosis International University',
  'NMIMS Mumbai',
  'AIIMS New Delhi',
  'AIIMS Bhopal',
  'CMC Vellore',
  'JIPMER Puducherry',
  'NIMHANS Bangalore',
  'Tata Memorial Hospital',
  "St. Xavier's College Mumbai",
  "St. Xavier's College Kolkata",
  'Hindu College Delhi',
  'Loyola College Chennai',
  'NLSIU Bangalore',
  'NALSAR Hyderabad',
  'NLU Delhi',
  'Government Polytechnic Mumbai',
  'Government Polytechnic College',
  'NTTF Technical Training Institute',
  'Anna University Polytechnic',
];

const SCHOOL_BASE: Record<string, SyllabusSubject[]> = {
  'Grade 6': [
    { id: 's-math', name: 'Mathematics', chapters: ['Knowing Our Numbers', 'Whole Numbers', 'Playing with Numbers', 'Basic Geometrical Ideas', 'Understanding Elementary Shapes', 'Integers', 'Fractions', 'Decimals', 'Data Handling', 'Mensuration', 'Algebra', 'Ratio and Proportion'] },
    { id: 's-sci', name: 'Science', chapters: ['Food: Where Does It Come From?', 'Components of Food', 'Separation of Substances', 'Getting to Know Plants', 'Body Movements', 'The Living Organisms', 'Light, Shadows and Reflections', 'Electricity and Circuits', 'Magnets', 'Fun with Magnets'] },
    { id: 's-sst', name: 'Social Science', chapters: ['What, Where, How and When', 'In the Earliest Cities', 'Kings and Kingdoms', 'Maps', 'Our Country India', 'Diversity and Discrimination', 'Government'] },
    { id: 's-eng', name: 'English', chapters: ['Prose', 'Poetry', 'Supplementary Reader', 'Writing Skills', 'Grammar'] },
    { id: 's-hin', name: 'Hindi', chapters: ['Gadyansh', 'Kavita', 'Vyakaran', 'Lekhan Kaushal'] },
    { id: 's-comp', name: 'Computer Science', chapters: ['Computer Basics', 'Input and Output Devices', 'MS Paint and WordPad', 'Internet Basics', 'Block Coding'] },
  ],
  'Grade 7': [
    { id: 's-math', name: 'Mathematics', chapters: ['Integers', 'Fractions and Decimals', 'Data Handling', 'Simple Equations', 'Lines and Angles', 'The Triangle and its Properties', 'Congruence of Triangles', 'Comparing Quantities', 'Rational Numbers', 'Practical Geometry', 'Perimeter and Area', 'Algebraic Expressions', 'Exponents and Powers', 'Symmetry', 'Visualising Solid Shapes'] },
    { id: 's-sci', name: 'Science', chapters: ['Nutrition in Plants', 'Nutrition in Animals', 'Fibre to Fabric', 'Heat', 'Acids, Bases and Salts', 'Physical and Chemical Changes', 'Weather, Climate and Adaptations', 'Winds, Storms and Cyclones', 'Soil', 'Respiration in Organisms', 'Transportation in Animals and Plants', 'Reproduction in Plants', 'Motion and Time', 'Electric Current and its Effects', 'Light', 'Water: A Precious Resource', 'Forests: Our Lifeline', 'Wastewater Story'] },
    { id: 's-sst', name: 'Social Science', chapters: ['Tracing Changes Through a Thousand Years', 'New Kings and Kingdoms', 'The Delhi Sultans', 'The Mughal Empire', 'Rulers and Buildings', 'Environment', 'Inside Our Earth', 'Our Changing Earth', 'Water', 'Natural Vegetation and Wildlife', 'On Equality', 'Role of the Government in Health', 'How the State Government Works'] },
    { id: 's-eng', name: 'English', chapters: ['Honeycomb Prose', 'Honeycomb Poetry', 'An Alien Hand', 'Writing Skills', 'Grammar'] },
    { id: 's-hin', name: 'Hindi', chapters: ['Gadyansh', 'Kavita', 'Vyakaran', 'Lekhan Kaushal'] },
    { id: 's-comp', name: 'Computer Science', chapters: ['Computer System', 'Text and Image Editing', 'Spreadsheet Basics', 'Internet Safety', 'Scratch Programming'] },
  ],
  'Grade 8': [
    { id: 's-math', name: 'Mathematics', chapters: ['Rational Numbers', 'Linear Equations in One Variable', 'Understanding Quadrilaterals', 'Practical Geometry', 'Data Handling', 'Squares and Square Roots', 'Cubes and Cube Roots', 'Comparing Quantities', 'Algebraic Expressions and Identities', 'Visualising Solid Shapes', 'Mensuration', 'Exponents and Powers', 'Direct and Inverse Proportions', 'Factorisation', 'Introduction to Graphs', 'Playing with Numbers'] },
    { id: 's-sci', name: 'Science', chapters: ['Crop Production and Management', 'Microorganisms', 'Synthetic Fibres and Plastics', 'Materials: Metals and Non-Metals', 'Coal and Petroleum', 'Combustion and Flame', 'Conservation of Plants and Animals', 'Cell Structure and Functions', 'Reproduction in Animals', 'Reaching the Age of Adolescence', 'Force and Pressure', 'Friction', 'Sound', 'Chemical Effects of Electric Current', 'Some Natural Phenomena', 'Light', 'Stars and the Solar System', 'Pollution of Air and Water'] },
    { id: 's-sst', name: 'Social Science', chapters: ['How, When and Where', 'From Trade to Territory', 'Ruling the Countryside', 'Tribals, Dikus and the Vision of a Golden Age', 'Resources', 'Land, Soil, Water, Natural Vegetation and Wildlife Resources', 'Mineral and Power Resources', 'The Indian Constitution', 'Understanding Secularism', 'Why Do We Need a Parliament?', 'Judiciary'] },
    { id: 's-eng', name: 'English', chapters: ['Prose', 'Poetry', 'Supplementary Reader', 'Writing Skills', 'Grammar'] },
    { id: 's-hin', name: 'Hindi', chapters: ['Gadyansh', 'Kavita', 'Vyakaran', 'Lekhan Kaushal'] },
    { id: 's-comp', name: 'Computer Science', chapters: ['Computer Networks Basics', 'Advanced Presentations', 'Spreadsheets and Charts', 'HTML Basics', 'Python Introduction'] },
  ],
  'Grade 9': [
    { id: 's-math', name: 'Mathematics', chapters: ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Introduction to Euclid Geometry', 'Lines and Angles', 'Triangles', 'Quadrilaterals', 'Areas of Parallelograms and Triangles', 'Circles', 'Constructions', 'Heron Formula', 'Surface Areas and Volumes', 'Statistics', 'Probability'] },
    { id: 's-sci', name: 'Science', chapters: ['Matter in Our Surroundings', 'Is Matter Around Us Pure?', 'Atoms and Molecules', 'Structure of the Atom', 'The Fundamental Unit of Life', 'Tissues', 'Diversity in Living Organisms', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Work and Energy', 'Sound', 'Why Do We Fall Ill?', 'Natural Resources', 'Improvement in Food Resources'] },
    { id: 's-sst', name: 'Social Science', chapters: ['The French Revolution', 'Socialism in Europe and the Russian Revolution', 'Nazism and the Rise of Hitler', 'India - Size and Location', 'Physical Features of India', 'Drainage', 'Climate', 'Natural Vegetation and Wildlife', 'Democracy in the Contemporary World', 'What is Democracy? Why Democracy?', 'Constitutional Design', 'Electoral Politics', 'Working of Institutions'] },
    { id: 's-eng', name: 'English', chapters: ['Beehive Prose', 'Beehive Poetry', 'Moments Supplementary Reader', 'Writing Skills', 'Grammar'] },
    { id: 's-hin', name: 'Hindi', chapters: ['Kshitij Gadyansh', 'Kshitij Kavita', 'Kritika', 'Vyakaran', 'Lekhan Kaushal'] },
    { id: 's-it', name: 'Information Technology', chapters: ['Introduction to IT', 'Computer Systems', 'Office Tools', 'Internet Basics', 'Digital Documentation', 'Spreadsheets'] },
  ],
  'Grade 10': [
    { id: 's-math', name: 'Mathematics', chapters: ['Real Numbers', 'Polynomials', 'Linear Equations', 'Quadratic Equations', 'Arithmetic Progressions', 'Coordinate Geometry', 'Trigonometry', 'Heights & Distances', 'Circles', 'Areas Related to Circles', 'Surface Areas & Volumes', 'Statistics', 'Probability'] },
    { id: 's-sci', name: 'Science', chapters: ['Chemical Reactions', 'Acids, Bases & Salts', 'Metals & Non-metals', 'Carbon & its Compounds', 'Life Processes', 'Control & Coordination', 'How do Organisms Reproduce?', 'Heredity', 'Light - Reflection & Refraction', 'Human Eye', 'Electricity', 'Magnetic Effects', 'Our Environment'] },
    { id: 's-sst', name: 'Social Science', chapters: ['Rise of Nationalism in Europe', 'Nationalism in India', 'Making of a Global World', 'Age of Industrialisation', 'Resources & Development', 'Forest & Wildlife', 'Water Resources', 'Agriculture', 'Minerals & Energy', 'Manufacturing Industries', 'Power Sharing', 'Federalism', 'Gender, Religion & Caste', 'Political Parties', 'Outcomes of Democracy', 'Development', 'Sectors of Economy', 'Money & Credit', 'Globalisation'] },
    { id: 's-eng', name: 'English', chapters: ['First Flight Prose', 'First Flight Poetry', 'Footprints Without Feet', 'Writing Skills', 'Grammar'] },
    { id: 's-hin', name: 'Hindi', chapters: ['Kshitij Gadyansh', 'Kshitij Kavita', 'Kritika', 'Vyakaran', 'Lekhan Kaushal'] },
    { id: 's-it', name: 'Information Technology', chapters: ['Digital Documentation', 'Electronic Spreadsheet', 'Database Management', 'Web Applications', 'Digital Communication'] },
  ],
  'Grade 11': [
    { id: 's-math', name: 'Mathematics', chapters: ['Sets', 'Relations & Functions', 'Trigonometric Functions', 'Complex Numbers', 'Linear Inequalities', 'Permutations & Combinations', 'Binomial Theorem', 'Sequences & Series', 'Straight Lines', 'Conic Sections', '3D Geometry', 'Limits & Derivatives', 'Statistics', 'Probability'] },
    { id: 's-phy', name: 'Physics', chapters: ['Units & Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy & Power', 'System of Particles', 'Gravitation', 'Mechanical Properties of Solids', 'Mechanical Properties of Fluids', 'Thermal Properties', 'Thermodynamics', 'Kinetic Theory', 'Oscillations', 'Waves'] },
    { id: 's-chem', name: 'Chemistry', chapters: ['Some Basic Concepts', 'Structure of Atom', 'Classification of Elements', 'Chemical Bonding', 'States of Matter', 'Thermodynamics', 'Equilibrium', 'Redox Reactions', 'Hydrogen', 's-Block Elements', 'p-Block Elements', 'Organic Chemistry Basics', 'Hydrocarbons', 'Environmental Chemistry'] },
    { id: 's-eng', name: 'English', chapters: ['Hornbill Prose', 'Hornbill Poetry', 'Snapshots', 'Writing Skills', 'Grammar'] },
  ],
  'Grade 12': [
    { id: 's-math', name: 'Mathematics', chapters: ['Relations & Functions', 'Inverse Trigonometry', 'Matrices', 'Determinants', 'Continuity & Differentiability', 'Application of Derivatives', 'Integrals', 'Application of Integrals', 'Differential Equations', 'Vector Algebra', '3D Geometry', 'Linear Programming', 'Probability'] },
    { id: 's-phy', name: 'Physics', chapters: ['Electric Charges', 'Electrostatic Potential', 'Current Electricity', 'Moving Charges', 'Magnetism & Matter', 'EMI', 'Alternating Current', 'EM Waves', 'Ray Optics', 'Wave Optics', 'Dual Nature', 'Atoms', 'Nuclei', 'Semiconductors'] },
    { id: 's-chem', name: 'Chemistry', chapters: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'd & f Block', 'Coordination Compounds', 'Haloalkanes', 'Alcohols & Phenols', 'Aldehydes & Ketones', 'Amines', 'Biomolecules'] },
    { id: 's-eng', name: 'English', chapters: ['Flamingo Prose', 'Flamingo Poetry', 'Vistas', 'Writing Skills', 'Grammar'] },
  ],
};

// ICSE, IB, IGCSE and state boards add a language and a computer paper to the core.
const SCHOOL_LANGUAGE_ADD_ON: SyllabusSubject[] = [
  { id: 's-hin', name: 'Hindi', chapters: ['Gadyansh', 'Kavita', 'Vyakaran', 'Lekhan Kaushal'] },
  { id: 's-reg', name: 'Regional Language', chapters: ['Prose', 'Poetry', 'Grammar', 'Composition'] },
];

const PCB_ADD_ON: SyllabusSubject[] = [
  { id: 's-bio', name: 'Biology', chapters: ['The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom', 'Morphology of Flowering Plants', 'Anatomy of Flowering Plants', 'Cell: The Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division', 'Photosynthesis', 'Respiration in Plants', 'Human Reproduction', 'Genetics and Evolution', 'Ecology'] },
];

const COMMERCE_ADD_ON: SyllabusSubject[] = [
  { id: 's-acc', name: 'Accountancy', chapters: ['Theoretical Framework', 'Accounting Process', 'Reconstitution of Partnership', 'Admission of a Partner', 'Retirement of a Partner', 'Company Accounts', 'Financial Statement Analysis'] },
  { id: 's-bst', name: 'Business Studies', chapters: ['Nature and Significance of Management', 'Principles of Management', 'Business Environment', 'Planning', 'Organising', 'Staffing', 'Directing', 'Controlling', 'Financial Management', 'Marketing Management'] },
  { id: 's-eco', name: 'Economics', chapters: ['Introduction to Microeconomics', 'Consumer Equilibrium', 'Producer Behaviour', 'Forms of Market', 'National Income', 'Money and Banking', 'Government Budget', 'Balance of Payments'] },
];

const COMMERCE_MATHS_ADD_ON: SyllabusSubject[] = [
  { id: 's-appmath', name: 'Applied Mathematics', chapters: ['Numbers and Quantities', 'Algebra', 'Calculus', 'Probability Distributions', 'Descriptive Statistics', 'Financial Mathematics'] },
];

const ARTS_ADD_ON: SyllabusSubject[] = [
  { id: 's-hist', name: 'History', chapters: ['Bricks, Beads and Bones', 'Kings, Farmers and Towns', 'Kinship, Caste and Class', 'Thinkers, Beliefs and Buildings', 'Colonialism and the Countryside', 'Rebels and the Raj'] },
  { id: 's-pol', name: 'Political Science', chapters: ['The Cold War Era', 'The End of Bipolarity', 'US Hegemony', 'Contemporary South Asia', 'International Organisations', 'Security in the Contemporary World'] },
  { id: 's-psy', name: 'Psychology', chapters: ['What is Psychology?', 'Methods of Enquiry in Psychology', 'Human Development', 'Sensory Processes', 'Learning', 'Memory'] },
];

const FINE_ARTS_ADD_ON: SyllabusSubject[] = [
  { id: 's-art', name: 'Fine Arts', chapters: ['Elements of Art', 'Principles of Composition', 'Drawing and Painting', 'Indian Art History', 'Portfolio Practice'] },
  { id: 's-design', name: 'Design Studies', chapters: ['Design Thinking', 'Colour Theory', 'Typography', 'Digital Tools', 'Project Work'] },
];

const CS_SCHOOL_ADD_ON: SyllabusSubject[] = [
  { id: 's-cs', name: 'Computer Science', chapters: ['Python Basics', 'Data Structures', 'Databases and SQL', 'Computer Networks', 'Boolean Logic', 'Society, Law and Ethics'] },
];

const VOCATIONAL_ADD_ON: SyllabusSubject[] = [
  { id: 's-voc', name: 'Vocational Skills', chapters: ['Trade Basics', 'Workshop Practice', 'Safety and Tools', 'Entrepreneurship', 'Industry Project'] },
  { id: 's-comm', name: 'Communication Skills', chapters: ['Professional Writing', 'Spoken English', 'Interview Skills', 'Digital Literacy'] },
];

const UNIVERSITY_BASE: Record<string, SyllabusSubject[]> = {
  BTech: [
    { id: 'u-math', name: 'Engineering Mathematics', chapters: ['Linear Algebra', 'Calculus & Limits', 'Differential Equations', 'Complex Variables', 'Probability & Statistics', 'Numerical Methods', 'Fourier & Laplace Transforms'] },
    { id: 'u-phy', name: 'Engineering Physics', chapters: ['Quantum Mechanics', 'Wave Optics & Interference', 'Lasers & Fiber Optics', 'Electromagnetic Theory', 'Solid State Physics', 'Superconductivity'] },
    { id: 'u-chem', name: 'Engineering Chemistry', chapters: ['Atomic and Molecular Structure', 'Spectroscopy', 'Electrochemistry', 'Corrosion', 'Fuels and Combustion', 'Polymers'] },
    { id: 'u-basic', name: 'Basic Electrical & Electronics', chapters: ['DC and AC Circuits', 'Transformers', 'Diodes and Transistors', 'Digital Logic', 'Measuring Instruments'] },
  ],
  BE: [
    { id: 'u-math', name: 'Engineering Mathematics', chapters: ['Linear Algebra', 'Calculus', 'Differential Equations', 'Transforms', 'Probability & Statistics'] },
    { id: 'u-mech', name: 'Engineering Mechanics', chapters: ['Statics of Particles', 'Equilibrium of Rigid Bodies', 'Trusses and Frames', 'Friction', 'Dynamics of Particles'] },
  ],
  MTech: [
    { id: 'u-advmath', name: 'Advanced Engineering Mathematics', chapters: ['Linear Algebra', 'Optimisation Techniques', 'Stochastic Processes', 'Numerical Analysis', 'Research Methodology'] },
    { id: 'u-research', name: 'Research Methodology & Thesis', chapters: ['Literature Review', 'Research Design', 'Experimentation and Simulation', 'Publication Ethics', 'Thesis Writing'] },
  ],
  Diploma: [
    { id: 'd-math', name: 'Applied Mathematics', chapters: ['Algebra', 'Trigonometry', 'Coordinate Geometry', 'Differentiation', 'Integration', 'Statistics'] },
    { id: 'd-phy', name: 'Applied Physics', chapters: ['Units and Measurements', 'Mechanics', 'Heat and Thermodynamics', 'Optics', 'Electricity and Magnetism', 'Modern Physics'] },
    { id: 'd-draw', name: 'Engineering Drawing', chapters: ['Drawing Instruments', 'Orthographic Projections', 'Isometric Views', 'Sectional Views', 'Computer Aided Drafting'] },
    { id: 'd-comm', name: 'Communication Skills', chapters: ['Technical Writing', 'Business Correspondence', 'Spoken English', 'Group Discussion'] },
  ],
  ITI: [
    { id: 'i-trade', name: 'Trade Theory', chapters: ['Trade Introduction', 'Tools and Equipment', 'Materials', 'Process Fundamentals', 'Quality and Inspection'] },
    { id: 'i-work', name: 'Workshop Calculation & Science', chapters: ['Applied Mathematics', 'Applied Physics', 'Applied Chemistry', 'Estimating and Costing'] },
    { id: 'i-emp', name: 'Employability Skills', chapters: ['Communication', 'Safety and Health', 'Entrepreneurship', 'Digital Skills', 'Industrial Visits'] },
  ],
  BArch: [
    { id: 'ar-design', name: 'Architectural Design', chapters: ['Space Planning', 'Design Process', 'Architectural Graphics', 'Model Making', 'Accessibility'] },
    { id: 'ar-cons', name: 'Building Construction & Materials', chapters: ['Masonry', 'Concrete Structures', 'Steel Structures', 'Finishes', 'Building Services'] },
    { id: 'ar-hist', name: 'History of Architecture', chapters: ['Ancient Civilisations', 'Classical Architecture', 'Indian Architecture', 'Modern Architecture', 'Contemporary Trends'] },
    { id: 'ar-clim', name: 'Climatology & Sustainable Design', chapters: ['Climate Analysis', 'Passive Design', 'Green Buildings', 'Energy Codes', 'Environmental Impact'] },
  ],
  BPlan: [
    { id: 'pl-studio', name: 'Planning Studio', chapters: ['Area Survey', 'Land Use Analysis', 'Neighbourhood Planning', 'Master Plan Preparation', 'Report Writing'] },
    { id: 'pl-eco', name: 'Urban Economics & Sociology', chapters: ['Urbanisation', 'Land Markets', 'Poverty and Housing', 'Social Infrastructure', 'Urban Finance'] },
    { id: 'pl-trans', name: 'Transport Planning', chapters: ['Travel Demand Modelling', 'Public Transport', 'Road Network Planning', 'Traffic Management', 'Non-Motorised Transport'] },
    { id: 'pl-gis', name: 'GIS & Remote Sensing', chapters: ['Map Projections', 'Spatial Data Analysis', 'Satellite Imagery', 'Cartography', 'GPS Applications'] },
  ],
  BSc: [
    { id: 'u-chem', name: 'General Chemistry', chapters: ['Atomic Structure', 'Chemical Bonding', 'Thermodynamics', 'Kinetics', 'Coordination Chemistry', 'Spectroscopy', 'Electrochemistry'] },
    { id: 'u-calc', name: 'Calculus & Real Analysis', chapters: ['Limits and Continuity', 'Mean Value Theorems', 'Sequences and Series', 'Integration', 'Multivariable Calculus'] },
  ],
  MSc: [
    { id: 'ms-res', name: 'Research Methodology', chapters: ['Research Problem', 'Literature Survey', 'Experimental Design', 'Data Analysis', 'Dissertation Writing'] },
    { id: 'ms-adv', name: 'Advanced Core Topics', chapters: ['Advanced Theory', 'Recent Advances', 'Mathematical Modelling', 'Computational Methods'] },
  ],
  'BSc Nursing': [
    { id: 'nu-anat', name: 'Anatomy & Physiology', chapters: ['Skeletal System', 'Cardiovascular System', 'Respiratory System', 'Nervous System', 'Endocrine System'] },
    { id: 'nu-fund', name: 'Fundamentals of Nursing', chapters: ['Nursing Process', 'Vital Signs', 'Infection Control', 'Medication Administration', 'Patient Safety'] },
    { id: 'nu-pharm', name: 'Pharmacology', chapters: ['Drug Classification', 'Pharmacokinetics', 'Antibiotics', 'Emergency Drugs', 'Drug Calculations'] },
    { id: 'nu-comm', name: 'Community Health Nursing', chapters: ['Epidemiology', 'National Health Programmes', 'Family Health', 'Immunisation', 'Health Education'] },
  ],
  'MSc Nursing': [
    { id: 'mn-adv', name: 'Advanced Nursing Practice', chapters: ['Clinical Decision Making', 'Evidence Based Practice', 'Advanced Pathophysiology', 'Nursing Informatics'] },
    { id: 'mn-res', name: 'Nursing Research & Statistics', chapters: ['Research Design', 'Sampling', 'Biostatistics', 'Research Ethics', 'Dissertation'] },
  ],
  'BSc Agriculture': [
    { id: 'ag-agro', name: 'Agronomy', chapters: ['Crop Production', 'Soil Fertility', 'Weed Management', 'Cropping Systems', 'Irrigation Management'] },
    { id: 'ag-soil', name: 'Soil Science', chapters: ['Soil Formation', 'Soil Properties', 'Soil Classification', 'Nutrient Management'] },
    { id: 'ag-hort', name: 'Horticulture', chapters: ['Fruit Crops', 'Vegetable Crops', 'Floriculture', 'Post-Harvest Management'] },
    { id: 'ag-path', name: 'Plant Pathology & Entomology', chapters: ['Plant Diseases', 'Insect Pests', 'Integrated Pest Management', 'Biological Control'] },
  ],
  BFSc: [
    { id: 'fs-aqua', name: 'Aquaculture', chapters: ['Fish Biology', 'Pond Management', 'Fish Nutrition', 'Hatchery Management', 'Disease Management'] },
    { id: 'fs-bio', name: 'Fisheries Biology', chapters: ['Taxonomy of Fishes', 'Reproductive Biology', 'Population Dynamics', 'Limnology'] },
    { id: 'fs-proc', name: 'Fish Processing Technology', chapters: ['Preservation Methods', 'Freezing and Canning', 'Quality Control', 'By-Product Utilisation'] },
  ],
  BVSc: [
    { id: 'v-anat', name: 'Veterinary Anatomy', chapters: ['Osteology', 'Myology', 'Angiology', 'Neuroanatomy', 'Topographical Anatomy'] },
    { id: 'v-physio', name: 'Animal Physiology', chapters: ['Digestive System', 'Respiratory System', 'Reproduction', 'Endocrinology'] },
    { id: 'v-path', name: 'Veterinary Pathology', chapters: ['General Pathology', 'Systemic Pathology', 'Clinical Pathology', 'Diagnostic Techniques'] },
    { id: 'v-nutr', name: 'Animal Nutrition', chapters: ['Feedstuffs', 'Nutrient Requirements', 'Feed Formulation', 'Rumen Physiology'] },
  ],
  BCom: [
    { id: 'u-acc', name: 'Financial Accounting', chapters: ['Accounting Principles', 'Journal and Ledger', 'Depreciation', 'Final Accounts', 'Partnership Accounts', 'Company Accounts'] },
    { id: 'u-law', name: 'Business Law', chapters: ['Indian Contract Act', 'Sale of Goods Act', 'Negotiable Instruments', 'Consumer Protection', 'Company Act 2013'] },
    { id: 'u-eco', name: 'Business Economics', chapters: ['Demand and Supply', 'Elasticity', 'Production and Cost', 'Market Structures', 'Macroeconomic Indicators'] },
  ],
  MCom: [
    { id: 'mc-acc', name: 'Advanced Accounting', chapters: ['Consolidated Financial Statements', 'Accounting Standards', 'Corporate Reporting', 'International Accounting'] },
    { id: 'mc-fin', name: 'Corporate Finance', chapters: ['Capital Budgeting', 'Cost of Capital', 'Working Capital', 'Dividend Policy', 'Mergers and Acquisitions'] },
    { id: 'mc-res', name: 'Business Research Methods', chapters: ['Research Design', 'Data Collection', 'Statistical Analysis', 'Report Writing'] },
  ],
  BA: [
    { id: 'u-eng', name: 'English Literature', chapters: ['Poetry', 'Drama', 'Fiction', 'Literary Criticism', 'Indian Writing in English'] },
    { id: 'u-hist', name: 'History', chapters: ['Ancient India', 'Medieval India', 'Modern India', 'World History', 'Historiography'] },
    { id: 'u-pol', name: 'Political Science', chapters: ['Political Theory', 'Indian Constitution', 'Comparative Politics', 'International Relations', 'Public Administration'] },
  ],
  MA: [
    { id: 'ma-theory', name: 'Advanced Theory of Major Subject', chapters: ['Classical Foundations', 'Modern Movements', 'Critical Approaches', 'Regional Studies'] },
    { id: 'ma-res', name: 'Research Methodology', chapters: ['Research Design', 'Literature Review', 'Qualitative Methods', 'Dissertation Writing'] },
  ],
  BBA: [
    { id: 'u-mgmt', name: 'Principles of Management', chapters: ['Planning', 'Organising', 'Staffing', 'Leading', 'Controlling', 'Business Ethics'] },
    { id: 'u-ob', name: 'Organisational Behaviour', chapters: ['Individual Behaviour', 'Perception', 'Group Dynamics', 'Leadership', 'Conflict and Negotiation'] },
    { id: 'u-bizeco', name: 'Business Economics', chapters: ['Demand Analysis', 'Cost Analysis', 'Market Structure', 'Macroeconomics', 'Indian Economy'] },
  ],
  BBM: [
    { id: 'u-mgmt', name: 'Principles of Management', chapters: ['Planning', 'Organising', 'Staffing', 'Leading', 'Controlling'] },
    { id: 'u-mkt', name: 'Principles of Marketing', chapters: ['Marketing Environment', 'Product', 'Price', 'Place', 'Promotion'] },
  ],
  BMS: [
    { id: 'u-mgmt', name: 'Principles of Management', chapters: ['Planning', 'Organising', 'Staffing', 'Leading', 'Controlling'] },
    { id: 'u-fin', name: 'Business Finance', chapters: ['Time Value of Money', 'Working Capital', 'Capital Budgeting', 'Financial Markets'] },
  ],
  MBA: [
    { id: 'u-mkt', name: 'Marketing Management', chapters: ['Marketing Mix', 'Consumer Behaviour', 'Segmentation', 'Branding', 'Digital Marketing'] },
    { id: 'u-fin', name: 'Financial Management', chapters: ['Time Value of Money', 'Cost of Capital', 'Capital Budgeting', 'Working Capital', 'Capital Structure'] },
    { id: 'u-str', name: 'Strategic Management', chapters: ['SWOT and PESTEL', 'Porter Five Forces', 'Blue Ocean Strategy', 'Corporate Governance', 'Mergers and Acquisitions'] },
    { id: 'u-ops', name: 'Operations Management', chapters: ['Process Design', 'Capacity Planning', 'Inventory Management', 'Quality Management', 'Supply Chain Basics'] },
  ],
  PGDM: [
    { id: 'u-mkt', name: 'Marketing Management', chapters: ['Marketing Mix', 'Consumer Behaviour', 'Segmentation', 'Branding', 'Digital Marketing'] },
    { id: 'u-fin', name: 'Financial Management', chapters: ['Time Value of Money', 'Cost of Capital', 'Capital Budgeting', 'Working Capital'] },
    { id: 'u-str', name: 'Strategy & Leadership', chapters: ['Industry Analysis', 'Competitive Strategy', 'Leadership', 'Change Management'] },
  ],
  'CA Foundation': [
    { id: 'ca-acc', name: 'Principles and Practice of Accounting', chapters: ['Accounting Fundamentals', 'Journal and Ledger', 'Bank Reconciliation', 'Final Accounts', 'Partnership Accounts'] },
    { id: 'ca-law', name: 'Business Laws', chapters: ['Indian Contract Act', 'Sale of Goods Act', 'Partnership Act', 'Companies Act'] },
    { id: 'ca-math', name: 'Business Mathematics & Statistics', chapters: ['Ratio and Proportion', 'Progressions', 'Probability', 'Statistics'] },
    { id: 'ca-eco', name: 'Business Economics', chapters: ['Demand and Supply', 'Production', 'Price Determination', 'Indian Economy'] },
  ],
  'CS Foundation': [
    { id: 'cs-law', name: 'Business Law', chapters: ['Contract Act', 'Partnership Act', 'Negotiable Instruments', 'Companies Act'] },
    { id: 'cs-comm', name: 'Business Communication', chapters: ['Written Communication', 'Business Correspondence', 'Report Writing', 'Presentation Skills'] },
    { id: 'cs-eco', name: 'Business Economics', chapters: ['Microeconomics', 'Macroeconomics', 'Money and Banking', 'National Income'] },
  ],
  'CMA Foundation': [
    { id: 'cm-acc', name: 'Fundamentals of Accounting', chapters: ['Accounting Principles', 'Journal', 'Ledger', 'Final Accounts'] },
    { id: 'cm-law', name: 'Laws and Ethics', chapters: ['Indian Contract Act', 'Companies Act', 'Business Ethics'] },
    { id: 'cm-math', name: 'Fundamentals of Business Mathematics', chapters: ['Algebra', 'Calculus', 'Permutations', 'Statistics'] },
  ],
  BHM: [
    { id: 'hm-food', name: 'Food Production', chapters: ['Kitchen Hygiene', 'Basic Cuts and Methods', 'Indian Cuisine', 'Continental Cuisine', 'Cost Control'] },
    { id: 'hm-fb', name: 'Food & Beverage Service', chapters: ['Service Equipment', 'Restaurant Operations', 'Banquet Management', 'Beverage Knowledge'] },
    { id: 'hm-fo', name: 'Front Office Operations', chapters: ['Reservation Systems', 'Guest Check-In', 'Billing', 'Guest Relations'] },
    { id: 'hm-hk', name: 'Housekeeping Management', chapters: ['Cleaning Science', 'Linen Management', 'Laundry Operations', 'Safety and Security'] },
  ],
  MHM: [
    { id: 'mh-mgmt', name: 'Hospitality Management', chapters: ['Service Operations', 'Revenue Management', 'Facilities Planning', 'Strategic Management'] },
    { id: 'mh-mkt', name: 'Tourism & Hospitality Marketing', chapters: ['Destination Marketing', 'Digital Distribution', 'Customer Experience', 'Event Management'] },
  ],
  BSW: [
    { id: 'sw-prac', name: 'Social Work Practice', chapters: ['Case Work', 'Group Work', 'Community Organisation', 'Social Action'] },
    { id: 'sw-pol', name: 'Social Policy & Welfare', chapters: ['Indian Social Policy', 'Social Legislation', 'Welfare Programmes', 'Human Rights'] },
  ],
  MSW: [
    { id: 'mw-prac', name: 'Advanced Social Work Practice', chapters: ['Clinical Social Work', 'Community Development', 'Programme Planning', 'Field Work'] },
    { id: 'mw-res', name: 'Research Methods in Social Work', chapters: ['Research Design', 'Programme Evaluation', 'Qualitative Methods', 'Dissertation'] },
  ],
  BJMC: [
    { id: 'jm-report', name: 'Reporting & Editing', chapters: ['News Values', 'Interviewing', 'News Writing', 'Copy Editing', 'Headlines'] },
    { id: 'jm-law', name: 'Media Law & Ethics', chapters: ['Press Freedom', 'Defamation', 'Privacy', 'Code of Conduct', 'Regulatory Bodies'] },
    { id: 'jm-broadcast', name: 'Broadcast Journalism', chapters: ['Radio Production', 'Television Production', 'Anchoring', 'Video Editing'] },
    { id: 'jm-pr', name: 'Public Relations & Advertising', chapters: ['PR Tools', 'Campaign Planning', 'Media Buying', 'Brand Communication'] },
  ],
  BFA: [
    { id: 'fa-paint', name: 'Drawing & Painting', chapters: ['Still Life', 'Landscape', 'Portrait', 'Figure Study', 'Colour Theory'] },
    { id: 'fa-hist', name: 'History of Art', chapters: ['Indian Art', 'Western Art', 'Modern Art', 'Contemporary Art'] },
    { id: 'fa-sculpt', name: 'Sculpture & Printmaking', chapters: ['Clay Modelling', 'Casting', 'Relief', 'Etching and Screen Printing'] },
  ],
  MFA: [
    { id: 'mf-studio', name: 'Studio Practice', chapters: ['Advanced Painting', 'Advanced Sculpture', 'Printmaking', 'Portfolio Development'] },
    { id: 'mf-theory', name: 'Contemporary Art Theory', chapters: ['Art Criticism', 'Curatorial Practices', 'Aesthetics', 'Art Market'] },
  ],
  BCA: [
    { id: 'u-prog', name: 'Programming in C', chapters: ['Fundamentals', 'Control Structures', 'Arrays and Strings', 'Functions', 'Pointers', 'Structures', 'File Handling'] },
    { id: 'u-dbms', name: 'Database Management', chapters: ['ER Model', 'Relational Model', 'SQL', 'Normalisation', 'Transactions', 'Indexing'] },
    { id: 'u-web', name: 'Web Technologies', chapters: ['HTML and CSS', 'JavaScript', 'Responsive Design', 'Frameworks', 'Web Security'] },
    { id: 'u-ds', name: 'Data Structures', chapters: ['Arrays', 'Linked Lists', 'Stacks and Queues', 'Trees', 'Graphs', 'Sorting and Searching'] },
  ],
  MCA: [
    { id: 'u-ads', name: 'Advanced Data Structures', chapters: ['Trees and Heaps', 'Graphs', 'Hashing', 'Advanced Sorting', 'String Algorithms'] },
    { id: 'u-se', name: 'Software Engineering', chapters: ['SDLC Models', 'Requirement Engineering', 'Design', 'Testing', 'Project Management'] },
    { id: 'u-dbms', name: 'Advanced Database Systems', chapters: ['Query Processing', 'Transactions', 'Distributed Databases', 'NoSQL'] },
    { id: 'u-net', name: 'Computer Networks', chapters: ['OSI and TCP/IP', 'Routing', 'Network Security', 'Cloud Networking'] },
  ],
  MBBS: [
    { id: 'm-anat', name: 'Anatomy', chapters: ['General Anatomy', 'Upper Limb', 'Lower Limb', 'Thorax', 'Abdomen', 'Head and Neck', 'Neuroanatomy'] },
    { id: 'm-physio', name: 'Physiology', chapters: ['Cell Physiology', 'Nerve and Muscle', 'Cardiovascular System', 'Respiratory System', 'Renal Physiology', 'Endocrinology'] },
    { id: 'm-biochem', name: 'Biochemistry', chapters: ['Biomolecules', 'Enzymes', 'Carbohydrate Metabolism', 'Lipid Metabolism', 'Molecular Biology'] },
    { id: 'm-pharm', name: 'Pharmacology', chapters: ['General Pharmacology', 'Autonomic Drugs', 'Cardiovascular Drugs', 'Antimicrobials', 'Clinical Pharmacology'] },
    { id: 'm-path', name: 'Pathology', chapters: ['Cell Injury', 'Inflammation', 'Haematology', 'Neoplasia', 'Systemic Pathology'] },
  ],
  BDS: [
    { id: 'de-anat', name: 'Dental Anatomy & Oral Histology', chapters: ['Tooth Morphology', 'Enamel', 'Dentin', 'Pulp', 'Periodontal Tissues'] },
    { id: 'de-path', name: 'Oral Pathology', chapters: ['Oral Ulcers', 'Cysts and Tumours', 'Salivary Gland Pathology', 'Forensic Odontology'] },
    { id: 'de-cons', name: 'Conservative Dentistry & Endodontics', chapters: ['Dental Caries', 'Restorative Materials', 'Root Canal Treatment', 'Dental Traumatology'] },
    { id: 'de-surg', name: 'Oral & Maxillofacial Surgery', chapters: ['Exodontia', 'Local Anaesthesia', 'Fractures', 'Implantology Basics'] },
  ],
  'MD/MS': [
    { id: 'pg-clin', name: 'Clinical Specialty', chapters: ['Clinical Methods', 'Diagnosis and Management', 'Emergency Care', 'Recent Advances'] },
    { id: 'pg-res', name: 'Research & Thesis', chapters: ['Research Methodology', 'Biostatistics', 'Dissertation', 'Publication Ethics'] },
  ],
  MDS: [
    { id: 'mds-clin', name: 'Advanced Dental Speciality', chapters: ['Speciality Diagnosis', 'Treatment Planning', 'Advanced Procedures', 'Recent Advances'] },
    { id: 'mds-res', name: 'Research & Thesis', chapters: ['Research Methodology', 'Biostatistics', 'Dissertation', 'Ethics'] },
  ],
  BAMS: [
    { id: 'ay-anat', name: 'Rachana Sharir (Anatomy)', chapters: ['Sira and Snayu', 'Asthi Sharir', 'Marma', 'Dissection'] },
    { id: 'ay-physio', name: 'Kriya Sharir (Physiology)', chapters: ['Dosha Theory', 'Agni and Ama', 'Dhatu', 'Ojas'] },
    { id: 'ay-dravya', name: 'Dravyaguna (Pharmacology)', chapters: ['Rasa Panchaka', 'Herbs', 'Formulations', 'Toxicology'] },
  ],
  BHMS: [
    { id: 'ho-anat', name: 'Anatomy & Physiology', chapters: ['General Anatomy', 'Systemic Physiology', 'Homeostatic Mechanisms'] },
    { id: 'ho-materia', name: 'Materia Medica', chapters: ['Remedies', 'Provings', 'Drug Picture', 'Dose and Potency'] },
    { id: 'ho-philo', name: 'Organon of Medicine', chapters: ['Principles of Homeopathy', 'Case Taking', 'Repertory', 'Chronic Diseases'] },
  ],
  BUMS: [
    { id: 'un-anat', name: 'Tashreeh-ul-Badan (Anatomy)', chapters: ['Arkan-e-Badan', 'Aza', 'Aqlam', 'Mafasil'] },
    { id: 'un-physio', name: 'Munafiyat (Physiology)', chapters: ['Mizaj', 'Arkan', 'Hararat', 'Rutubat'] },
    { id: 'un-materia', name: 'Ilmul Advia (Pharmacology)', chapters: ['Advia Mufrada', 'Advia Murakkaba', 'Dose', 'Toxicology'] },
  ],
  BPharm: [
    { id: 'ph-pharm', name: 'Pharmaceutics', chapters: ['Dosage Forms', 'Formulation Design', 'Sterile Products', 'Packaging', 'Biopharmaceutics'] },
    { id: 'ph-pharmcol', name: 'Pharmacology', chapters: ['Drug Receptors', 'Autonomic Pharmacology', 'Cardiovascular Drugs', 'Chemotherapy', 'Clinical Trials'] },
    { id: 'ph-cognosy', name: 'Pharmacognosy', chapters: ['Medicinal Plants', 'Phytochemistry', 'Extraction Methods', 'Natural Products'] },
    { id: 'ph-chem', name: 'Pharmaceutical Chemistry', chapters: ['Organic Synthesis', 'Medicinal Chemistry', 'Analytical Techniques', 'Impurity Testing'] },
  ],
  PharmD: [
    { id: 'pd-clin', name: 'Clinical Pharmacy', chapters: ['Patient Assessment', 'Medication History', 'Therapeutic Drug Monitoring', 'Ward Rounds'] },
    { id: 'pd-thera', name: 'Pharmacotherapeutics', chapters: ['Cardiovascular Disorders', 'Infectious Diseases', 'Diabetes Management', 'Oncology'] },
    { id: 'pd-care', name: 'Pharmaceutical Care', chapters: ['Patient Counselling', 'Medication Adherence', 'Adverse Drug Reaction Reporting', 'Pharmacovigilance'] },
  ],
  MPharm: [
    { id: 'mp-adv', name: 'Advanced Pharmaceutics', chapters: ['Novel Drug Delivery', 'Nanotechnology', 'Formulation Optimisation', 'Regulatory Affairs'] },
    { id: 'mp-res', name: 'Research Methodology', chapters: ['Research Design', 'Statistical Analysis', 'Dissertation', 'Publication Ethics'] },
  ],
  BPT: [
    { id: 'pt-anat', name: 'Anatomy & Physiology', chapters: ['Musculoskeletal System', 'Cardiovascular System', 'Nervous System', 'Respiratory System'] },
    { id: 'pt-kine', name: 'Kinesiology & Biomechanics', chapters: ['Joint Motion', 'Muscle Actions', 'Gait Analysis', 'Ergonomics'] },
    { id: 'pt-exer', name: 'Exercise Therapy', chapters: ['Strengthening Exercises', 'Mobility Exercises', 'Hydrotherapy', 'Electrotherapy'] },
  ],
  BOT: [
    { id: 'ot-anat', name: 'Anatomy & Physiology', chapters: ['Musculoskeletal System', 'Nervous System', 'Cardiovascular System'] },
    { id: 'ot-theory', name: 'Occupational Therapy Theory', chapters: ['Occupation and Health', 'Activity Analysis', 'Functional Assessment', 'Rehabilitation'] },
    { id: 'ot-prac', name: 'Clinical Occupational Therapy', chapters: ['Paediatric Practice', 'Neurological Rehabilitation', 'Orthopaedic Practice', 'Mental Health'] },
  ],
  BMLT: [
    { id: 'ml-anat', name: 'Anatomy & Physiology', chapters: ['Body Systems', 'Tissues', 'Homeostasis', 'Clinical Correlation'] },
    { id: 'ml-hem', name: 'Haematology', chapters: ['Blood Formation', 'Anaemias', 'Coagulation', 'Haematological Tests'] },
    { id: 'ml-micro', name: 'Medical Microbiology', chapters: ['Bacteriology', 'Virology', 'Parasitology', 'Sterilisation'] },
    { id: 'ml-biochem', name: 'Clinical Biochemistry', chapters: ['Liver Function Tests', 'Renal Function Tests', 'Lipid Profile', 'Quality Control'] },
  ],
  'BSc Optometry': [
    { id: 'op-anat', name: 'Ocular Anatomy & Physiology', chapters: ['Eye Structures', 'Refractive Media', 'Visual Pathway', 'Tear Film'] },
    { id: 'op-refr', name: 'Refraction & Optics', chapters: ['Retinoscopy', 'Subjective Refraction', 'Contact Lenses', 'Low Vision Aids'] },
    { id: 'op-clin', name: 'Clinical Optometry', chapters: ['Glaucoma Screening', 'Diabetic Retinopathy', 'Paediatric Optometry', 'Binocular Vision'] },
  ],
  MPH: [
    { id: 'mp-epid', name: 'Epidemiology', chapters: ['Descriptive Epidemiology', 'Study Designs', 'Outbreak Investigation', 'Screening'] },
    { id: 'mp-bio', name: 'Biostatistics', chapters: ['Probability', 'Hypothesis Testing', 'Regression', 'Survival Analysis'] },
    { id: 'mp-policy', name: 'Health Policy & Management', chapters: ['Health Systems', 'Health Economics', 'Programme Management', 'Global Health'] },
  ],
  LLB: [
    { id: 'll-const', name: 'Constitutional Law', chapters: ['Fundamental Rights', 'Directive Principles', 'Federal Structure', 'Judicial Review'] },
    { id: 'll-contract', name: 'Law of Contracts', chapters: ['Offer and Acceptance', 'Consideration', 'Breach and Remedies', 'Special Contracts'] },
    { id: 'll-crim', name: 'Criminal Law', chapters: ['Indian Penal Code', 'Criminal Procedure', 'Evidence Act', 'Juvenile Justice'] },
    { id: 'll-family', name: 'Family Law', chapters: ['Marriage', 'Divorce', 'Maintenance', 'Succession'] },
  ],
  LLM: [
    { id: 'lm-const', name: 'Advanced Constitutional Law', chapters: ['Comparative Constitutionalism', 'Judicial Review', 'Fundamental Rights', 'Emergency Provisions'] },
    { id: 'lm-corp', name: 'Corporate & Commercial Law', chapters: ['Company Law', 'Securities Law', 'Insolvency', 'Competition Law'] },
    { id: 'lm-res', name: 'Legal Research Methodology', chapters: ['Doctrinal Research', 'Empirical Research', 'Legal Writing', 'Dissertation'] },
  ],
  BEd: [
    { id: 'ed-psy', name: 'Childhood & Growing Up', chapters: ['Development Stages', 'Learning Theories', 'Motivation', 'Inclusive Education'] },
    { id: 'ed-ped', name: 'Pedagogy of School Subjects', chapters: ['Lesson Planning', 'Teaching Methods', 'Teaching Aids', 'Assessment'] },
    { id: 'ed-cur', name: 'Curriculum & School Organisation', chapters: ['Curriculum Design', 'School Management', 'Guidance and Counselling', 'Action Research'] },
  ],
  MEd: [
    { id: 'me-res', name: 'Educational Research', chapters: ['Research Methods', 'Data Analysis', 'Action Research', 'Dissertation'] },
    { id: 'me-ped', name: 'Advanced Pedagogy & Leadership', chapters: ['Curriculum Reform', 'Educational Leadership', 'Teacher Education', 'Policy Analysis'] },
  ],
  DElEd: [
    { id: 'de-child', name: 'Child Development & Learning', chapters: ['Early Childhood', 'Learning Processes', 'Play and Creativity', 'Inclusive Classrooms'] },
    { id: 'de-method', name: 'Teaching Methodology', chapters: ['Language Teaching', 'Mathematics Teaching', 'EVS Teaching', 'Assessment'] },
  ],
  BElEd: [
    { id: 'be-child', name: 'Child Development & Cognition', chapters: ['Development Stages', 'Learning Theories', 'Language Acquisition', 'Inclusive Education'] },
    { id: 'be-ped', name: 'Pedagogy & Curriculum', chapters: ['Subject Pedagogy', 'Assessment for Learning', 'School Internship', 'Reflective Practice'] },
  ],
  BPEd: [
    { id: 'bp-physio', name: 'Exercise Physiology', chapters: ['Muscle Physiology', 'Energy Systems', 'Cardiorespiratory Response', 'Training Adaptation'] },
    { id: 'bp-kine', name: 'Kinesiology & Biomechanics', chapters: ['Body Mechanics', 'Movement Analysis', 'Sports Biomechanics', 'Injury Prevention'] },
    { id: 'bp-train', name: 'Sports Training', chapters: ['Training Principles', 'Periodisation', 'Strength and Conditioning', 'Sports Psychology'] },
  ],
  BDes: [
    { id: 'bd-found', name: 'Design Foundation', chapters: ['Elements of Design', 'Colour Theory', 'Drawing and Form', 'Design History'] },
    { id: 'bd-think', name: 'Design Thinking', chapters: ['Empathy', 'Problem Definition', 'Ideation', 'Prototyping', 'User Testing'] },
    { id: 'bd-vis', name: 'Visualisation & Tools', chapters: ['Typography', 'Layout', 'Digital Illustration', '3D Modelling', 'Portfolio'] },
  ],
  MDes: [
    { id: 'md-res', name: 'Design Research', chapters: ['Research Methods', 'User Studies', 'Cultural Probes', 'Insight Synthesis'] },
    { id: 'md-studio', name: 'Advanced Design Studio', chapters: ['Systems Design', 'Service Design', 'Design Strategy', 'Capstone Project'] },
  ],
  BVoc: [
    { id: 'bv-skill', name: 'Vocational Skills', chapters: ['Trade Fundamentals', 'Tools and Materials', 'Process Practice', 'Quality Standards'] },
    { id: 'bv-ent', name: 'Entrepreneurship', chapters: ['Business Planning', 'Costing', 'Marketing Basics', 'Digital Payments'] },
    { id: 'bv-comm', name: 'Communication & Digital Skills', chapters: ['Workplace English', 'Computer Basics', 'Safety', 'Customer Service'] },
  ],
  MPhil: [
    { id: 'phil-method', name: 'Research Methodology', chapters: ['Research Problem', 'Literature Review', 'Research Design', 'Publication Ethics'] },
    { id: 'phil-diss', name: 'Dissertation', chapters: ['Synopsis', 'Data Collection', 'Analysis', 'Oral Defence'] },
  ],
  PhD: [
    { id: 'phd-method', name: 'Research Methodology', chapters: ['Research Philosophy', 'Literature Review', 'Research Design', 'Ethics and Plagiarism'] },
    { id: 'phd-core', name: 'Advanced Electives', chapters: ['Current Research Trends', 'Theoretical Foundations', 'Interdisciplinary Perspectives'] },
    { id: 'phd-thesis', name: 'Thesis & Publication', chapters: ['Journal Writing', 'Publication Process', 'Thesis Structure', 'Viva Voce'] },
  ],
  General: [
    { id: 'gen-comm', name: 'Communication Skills', chapters: ['Language Skills', 'Academic Writing', 'Presentation Skills', 'Digital Literacy'] },
    { id: 'gen-res', name: 'Research & Study Skills', chapters: ['Study Methods', 'Information Literacy', 'Data Handling', 'Project Work'] },
    { id: 'gen-env', name: 'General Studies', chapters: ['Indian Society', 'Environment', 'Current Affairs', 'Ethics'] },
  ],
};

const BRANCH_SUBJECTS: Record<string, SyllabusSubject[]> = {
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
    { id: 'b-ec', name: 'Electrical Circuits', chapters: ['Kirchhoff Laws', 'Network Theorems', 'AC Circuits', 'Three Phase Systems', 'Transients'] },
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
  Automobile: [
    { id: 'b-auto', name: 'Automotive Engines', chapters: ['Engine Construction', 'Fuel Systems', 'Cooling and Lubrication', 'Emission Control'] },
    { id: 'b-chassis', name: 'Chassis & Transmission', chapters: ['Clutches', 'Gearboxes', 'Differential', 'Braking Systems', 'Suspension'] },
  ],
  Mechatronics: [
    { id: 'b-mecha', name: 'Mechatronics Systems', chapters: ['Sensors and Actuators', 'Microcontrollers', 'PLC Programming', 'Robotics', 'Automation'] },
    { id: 'b-cad', name: 'CAD/CAM', chapters: ['Geometric Modelling', 'CNC Machining', 'Rapid Prototyping', 'Integrated Manufacturing'] },
  ],
  Mining: [
    { id: 'b-mining', name: 'Mining Technology', chapters: ['Mine Development', 'Drilling and Blasting', 'Mine Ventilation', 'Mine Surveying', 'Mine Safety'] },
    { id: 'b-mineral', name: 'Mineral Processing', chapters: ['Comminution', 'Gravity Separation', 'Flotation', 'Magnetic Separation'] },
  ],
  Petroleum: [
    { id: 'b-drill', name: 'Drilling Engineering', chapters: ['Drilling Fluids', 'Casing Design', 'Well Control', 'Directional Drilling'] },
    { id: 'b-reservoir', name: 'Reservoir Engineering', chapters: ['Rock Properties', 'Fluid Flow', 'Reservoir Simulation', 'Enhanced Recovery'] },
  ],
  'Marine Engineering': [
    { id: 'b-marine', name: 'Marine Propulsion Systems', chapters: ['Marine Diesel Engines', 'Steam Turbines', 'Propellers', 'Fuel Systems'] },
    { id: 'b-ship', name: 'Ship Construction & Stability', chapters: ['Hull Structure', 'Stability', 'Trim', 'Corrosion Protection'] },
  ],
  Textile: [
    { id: 'b-yarn', name: 'Textile Science', chapters: ['Fibres', 'Yarn Manufacture', 'Fabric Manufacture', 'Dyeing and Printing'] },
    { id: 'b-apparel', name: 'Apparel Technology', chapters: ['Pattern Making', 'Garment Construction', 'Fashion Merchandising', 'Quality Control'] },
  ],
  'AI & Data Science': [
    { id: 'b-ml', name: 'Machine Learning', chapters: ['Supervised Learning', 'Unsupervised Learning', 'Model Evaluation', 'Feature Engineering'] },
    { id: 'b-dl', name: 'Deep Learning', chapters: ['Neural Networks', 'CNNs', 'RNNs', 'Transformers'] },
    { id: 'b-big', name: 'Big Data Analytics', chapters: ['Data Warehousing', 'Spark', 'Streaming Data', 'Data Visualisation'] },
  ],
  'VLSI Design': [
    { id: 'b-vlsi', name: 'VLSI Design', chapters: ['MOS Transistor', 'CMOS Logic', 'Layout Design', 'Timing Analysis', 'Low Power Design'] },
    { id: 'b-asic', name: 'ASIC & FPGA Design', chapters: ['HDL Coding', 'Synthesis', 'FPGA Architecture', 'Verification'] },
  ],
  Structural: [
    { id: 'b-struct', name: 'Structural Analysis', chapters: ['Determinate Structures', 'Indeterminate Structures', 'Matrix Methods', 'Earthquake Analysis'] },
    { id: 'b-rc', name: 'Reinforced Concrete Design', chapters: ['Limit State Design', 'Beams', 'Slabs', 'Columns and Footings'] },
  ],
  Thermal: [
    { id: 'b-heat', name: 'Heat Transfer', chapters: ['Conduction', 'Convection', 'Radiation', 'Heat Exchangers'] },
    { id: 'b-hvac', name: 'Refrigeration & Air Conditioning', chapters: ['Vapour Compression', 'Psychrometry', 'Cooling Load', 'Duct Design'] },
  ],
  Design: [
    { id: 'b-machdesign', name: 'Machine Design', chapters: ['Design for Strength', 'Fatigue', 'Shafts and Bearings', 'Gears'] },
    { id: 'b-cad', name: 'CAD/CAM', chapters: ['Solid Modelling', 'Finite Element Analysis', 'CNC Programming', 'Product Design'] },
  ],
  Physics: [
    { id: 'b-phy1', name: 'Mathematical Physics', chapters: ['Vector Calculus', 'Fourier Analysis', 'Complex Analysis', 'Differential Equations'] },
    { id: 'b-phy2', name: 'Classical & Quantum Mechanics', chapters: ['Lagrangian Formulation', 'Central Force Motion', 'Schrodinger Equation', 'Angular Momentum'] },
    { id: 'b-phy3', name: 'Electromagnetic Theory', chapters: ['Electrostatics', 'Maxwell Equations', 'Electromagnetic Waves', 'Radiation'] },
  ],
  Chemistry: [
    { id: 'b-ch1', name: 'Physical Chemistry', chapters: ['Thermodynamics', 'Chemical Kinetics', 'Electrochemistry', 'Surface Chemistry'] },
    { id: 'b-ch2', name: 'Organic Chemistry', chapters: ['Stereochemistry', 'Reaction Mechanisms', 'Named Reactions', 'Spectroscopy'] },
    { id: 'b-ch3', name: 'Inorganic Chemistry', chapters: ['Periodic Trends', 'Coordination Chemistry', 'Organometallics', 'Bioinorganic Chemistry'] },
  ],
  Mathematics: [
    { id: 'b-mat1', name: 'Algebra', chapters: ['Groups', 'Rings', 'Fields', 'Linear Algebra', 'Vector Spaces'] },
    { id: 'b-mat2', name: 'Real & Complex Analysis', chapters: ['Sequences and Series', 'Riemann Integration', 'Metric Spaces', 'Complex Functions'] },
    { id: 'b-mat3', name: 'Differential Equations', chapters: ['First Order ODEs', 'Higher Order ODEs', 'Partial Differential Equations', 'Laplace Transforms'] },
  ],
  Botany: [
    { id: 'b-bot1', name: 'Plant Diversity', chapters: ['Algae', 'Fungi', 'Bryophytes', 'Pteridophytes', 'Gymnosperms'] },
    { id: 'b-bot2', name: 'Plant Anatomy & Physiology', chapters: ['Tissues', 'Photosynthesis', 'Respiration', 'Plant Hormones'] },
    { id: 'b-bot3', name: 'Genetics & Plant Breeding', chapters: ['Mendelian Genetics', 'Plant Breeding Methods', 'Biotechnology', 'Plant Tissue Culture'] },
  ],
  Zoology: [
    { id: 'b-zoo1', name: 'Animal Diversity', chapters: ['Invertebrates', 'Chordates', 'Comparative Anatomy', 'Taxonomy'] },
    { id: 'b-zoo2', name: 'Animal Physiology', chapters: ['Digestion', 'Circulation', 'Respiration', 'Nervous System'] },
    { id: 'b-zoo3', name: 'Genetics & Evolution', chapters: ['Mendelian Genetics', 'Molecular Genetics', 'Evolutionary Theories', 'Population Genetics'] },
  ],
  'Computer Science': [
    { id: 'b-cs1', name: 'Programming & Data Structures', chapters: ['C and Python', 'Arrays and Lists', 'Stacks and Queues', 'Trees', 'Graphs'] },
    { id: 'b-cs2', name: 'Database Systems', chapters: ['ER Model', 'SQL', 'Normalisation', 'Transactions'] },
    { id: 'b-cs3', name: 'Computer Networks', chapters: ['OSI Model', 'TCP/IP', 'Routing', 'Network Security'] },
  ],
  Statistics: [
    { id: 'b-sta1', name: 'Probability Theory', chapters: ['Random Variables', 'Distributions', 'Expectation', 'Limit Theorems'] },
    { id: 'b-sta2', name: 'Statistical Inference', chapters: ['Estimation', 'Hypothesis Testing', 'Confidence Intervals', 'Non-Parametric Tests'] },
    { id: 'b-sta3', name: 'Applied Statistics', chapters: ['Regression', 'Time Series', 'Design of Experiments', 'Sampling'] },
  ],
  Microbiology: [
    { id: 'b-mic1', name: 'General Microbiology', chapters: ['Cell Structure', 'Microbial Growth', 'Sterilisation', 'Culture Techniques'] },
    { id: 'b-mic2', name: 'Medical & Industrial Microbiology', chapters: ['Pathogenic Bacteria', 'Immunology', 'Fermentation', 'Industrial Microbes'] },
  ],
  Biochemistry: [
    { id: 'b-bio1', name: 'Metabolic Biochemistry', chapters: ['Carbohydrate Metabolism', 'Lipid Metabolism', 'Amino Acid Metabolism', 'Bioenergetics'] },
    { id: 'b-bio2', name: 'Molecular Biology & Enzymology', chapters: ['Enzyme Kinetics', 'DNA Replication', 'Protein Synthesis', 'Gene Expression'] },
  ],
  Electronics: [
    { id: 'b-el1', name: 'Analog Electronics', chapters: ['Diodes', 'Transistor Amplifiers', 'Op-Amps', 'Oscillators'] },
    { id: 'b-el2', name: 'Digital Electronics', chapters: ['Logic Gates', 'Combinational Circuits', 'Sequential Circuits', 'Microcontrollers'] },
  ],
  'Accounting & Finance': [
    { id: 'b-af1', name: 'Financial Accounting', chapters: ['Accounting Standards', 'Final Accounts', 'Depreciation', 'Partnership and Company Accounts'] },
    { id: 'b-af2', name: 'Corporate Finance', chapters: ['Capital Budgeting', 'Cost of Capital', 'Working Capital', 'Financial Analysis'] },
  ],
  Taxation: [
    { id: 'b-tax1', name: 'Income Tax Law', chapters: ['Residential Status', 'Heads of Income', 'Deductions', 'Filing Returns'] },
    { id: 'b-tax2', name: 'GST & Indirect Tax', chapters: ['Supply', 'Input Tax Credit', 'Returns', 'Assessment'] },
  ],
  'Banking & Insurance': [
    { id: 'b-bank1', name: 'Banking Operations', chapters: ['Banking System', 'Deposits and Advances', 'Digital Banking', 'Risk Management'] },
    { id: 'b-bank2', name: 'Insurance Principles', chapters: ['Risk and Insurance', 'Life Insurance', 'General Insurance', 'Claims Management'] },
  ],
  'Computer Applications': [
    { id: 'b-ca1', name: 'Office Automation', chapters: ['Word Processing', 'Spreadsheets', 'Presentations', 'Databases'] },
    { id: 'b-ca2', name: 'Web & Data Management', chapters: ['Web Design', 'E-Commerce', 'Data Security', 'Cloud Tools'] },
  ],
  English: [
    { id: 'b-eng1', name: 'British & American Literature', chapters: ['Shakespeare', 'Romantic Poets', 'Victorian Novel', 'American Literature'] },
    { id: 'b-eng2', name: 'Literary Theory & Criticism', chapters: ['Classical Criticism', 'Structuralism', 'Postcolonialism', 'Feminist Criticism'] },
  ],
  History: [
    { id: 'b-his1', name: 'Ancient & Medieval India', chapters: ['Indus Valley', 'Mauryas', 'Guptas', 'Delhi Sultanate', 'Mughals'] },
    { id: 'b-his2', name: 'Modern India & World History', chapters: ['Colonialism', 'National Movement', 'World Wars', 'Cold War'] },
  ],
  'Political Science': [
    { id: 'b-pol1', name: 'Political Theory', chapters: ['State', 'Sovereignty', 'Democracy', 'Justice', 'Ideologies'] },
    { id: 'b-pol2', name: 'Indian Government & International Relations', chapters: ['Constitution', 'Union and State Polity', 'Foreign Policy', 'International Organisations'] },
  ],
  Economics: [
    { id: 'b-eco1', name: 'Microeconomics', chapters: ['Consumer Theory', 'Producer Theory', 'Market Structures', 'Welfare Economics'] },
    { id: 'b-eco2', name: 'Macroeconomics & Development', chapters: ['National Income', 'Money and Inflation', 'Fiscal Policy', 'Growth and Development'] },
  ],
  Psychology: [
    { id: 'b-psy1', name: 'Core Psychology', chapters: ['Cognitive Processes', 'Learning and Memory', 'Motivation and Emotion', 'Personality'] },
    { id: 'b-psy2', name: 'Applied Psychology', chapters: ['Clinical Assessment', 'Counselling Skills', 'Organisational Psychology', 'Research Methods'] },
  ],
  Sociology: [
    { id: 'b-soc1', name: 'Sociological Theory', chapters: ['Classical Thinkers', 'Functionalism', 'Conflict Theory', 'Symbolic Interactionism'] },
    { id: 'b-soc2', name: 'Indian Society & Research', chapters: ['Caste and Class', 'Family and Kinship', 'Social Change', 'Research Methods'] },
  ],
  'Journalism & Mass Communication': [
    { id: 'b-jmc1', name: 'Reporting & Writing', chapters: ['News Writing', 'Feature Writing', 'Interviewing', 'Editing'] },
    { id: 'b-jmc2', name: 'Media Production & Ethics', chapters: ['Radio and TV', 'Digital Media', 'Media Law', 'Public Relations'] },
  ],
  Finance: [
    { id: 'b-fin1', name: 'Financial Analysis & Markets', chapters: ['Financial Statements', 'Ratio Analysis', 'Equity Markets', 'Derivatives'] },
    { id: 'b-fin2', name: 'Investment Management', chapters: ['Portfolio Theory', 'Asset Pricing', 'Risk Management', 'Behavioural Finance'] },
  ],
  Marketing: [
    { id: 'b-mkt1', name: 'Strategic Marketing', chapters: ['Market Segmentation', 'Product Strategy', 'Pricing', 'Distribution'] },
    { id: 'b-mkt2', name: 'Digital & Brand Marketing', chapters: ['Brand Equity', 'SEO and Content', 'Social Media', 'Marketing Analytics'] },
  ],
  'Human Resource': [
    { id: 'b-hr1', name: 'Human Resource Management', chapters: ['Recruitment', 'Training and Development', 'Performance Appraisal', 'Compensation'] },
    { id: 'b-hr2', name: 'Employment Law & Relations', chapters: ['Labour Laws', 'Industrial Relations', 'Grievance Handling', 'HR Analytics'] },
  ],
  Operations: [
    { id: 'b-op1', name: 'Operations & Supply Chain', chapters: ['Process Analysis', 'Forecasting', 'Inventory', 'Logistics'] },
    { id: 'b-op2', name: 'Quality & Project Management', chapters: ['Lean and Six Sigma', 'Total Quality Management', 'Project Scheduling', 'Risk Management'] },
  ],
  'Business Analytics': [
    { id: 'b-ba1', name: 'Data Analysis for Business', chapters: ['Descriptive Analytics', 'SQL for Business', 'Dashboarding', 'Forecasting'] },
    { id: 'b-ba2', name: 'Predictive Modelling', chapters: ['Regression', 'Classification', 'Decision Optimisation', 'Storytelling with Data'] },
  ],
  'Information Technology': [
    { id: 'b-it1', name: 'Enterprise IT Systems', chapters: ['ERP Systems', 'Cloud Fundamentals', 'IT Service Management', 'Cybersecurity Basics'] },
    { id: 'b-it2', name: 'Digital Transformation', chapters: ['Business Process Automation', 'Data Management', 'IT Governance', 'Emerging Technologies'] },
  ],
  'International Business': [
    { id: 'b-ib1', name: 'Global Business Environment', chapters: ['Trade Theories', 'Global Institutions', 'Exchange Rates', 'Cross-Cultural Management'] },
    { id: 'b-ib2', name: 'Export-Import Management', chapters: ['Documentation', 'Logistics', 'Trade Finance', 'Export Marketing'] },
  ],
  Entrepreneurship: [
    { id: 'b-ent1', name: 'Venture Creation', chapters: ['Opportunity Recognition', 'Business Model Canvas', 'Market Validation', 'Startup Finance'] },
    { id: 'b-ent2', name: 'Scaling & Fundraising', chapters: ['Investor Pitching', 'Valuation', 'Team Building', 'Growth Strategy'] },
  ],
  'Data Science': [
    { id: 'b-ds1', name: 'Data Science Foundations', chapters: ['Data Cleaning', 'Exploratory Analysis', 'Statistical Inference', 'Feature Engineering', 'Visualisation'] },
    { id: 'b-ds2', name: 'Machine Learning & Big Data', chapters: ['Supervised Learning', 'Unsupervised Learning', 'Spark', 'Streaming Data'] },
  ],
  'Cyber Security': [
    { id: 'b-sec1', name: 'Network Security', chapters: ['Cryptography Basics', 'TLS and PKI', 'Firewalls', 'IDS/IPS', 'Web Security'] },
    { id: 'b-sec2', name: 'Digital Forensics & Ethical Hacking', chapters: ['Evidence Handling', 'Disk Forensics', 'Penetration Testing', 'Incident Response'] },
  ],
  'Cloud Computing': [
    { id: 'b-cloud1', name: 'Cloud Architecture', chapters: ['Virtualisation', 'Containers', 'Serverless', 'Storage Models', 'Cloud Security'] },
    { id: 'b-cloud2', name: 'Cloud DevOps', chapters: ['CI/CD Pipelines', 'Infrastructure as Code', 'Monitoring', 'Cost Optimisation'] },
  ],
  'AI & Machine Learning': [
    { id: 'b-aiml1', name: 'Machine Learning', chapters: ['Regression', 'Classification', 'Decision Trees', 'Ensemble Methods'] },
    { id: 'b-aiml2', name: 'Deep Learning & Deployment', chapters: ['Neural Networks', 'CNNs and RNNs', 'Transformers', 'MLOps'] },
  ],
  'Full Stack Development': [
    { id: 'b-fs1', name: 'Frontend Development', chapters: ['React', 'State Management', 'Responsive UI', 'Accessibility'] },
    { id: 'b-fs2', name: 'Backend & DevOps', chapters: ['Node and APIs', 'Databases', 'Authentication', 'Deployment'] },
  ],
  'Communication Design': [
    { id: 'b-cd1', name: 'Visual Communication', chapters: ['Typography', 'Layout Systems', 'Brand Identity', 'Poster Design'] },
    { id: 'b-cd2', name: 'Digital Design', chapters: ['UI Design', 'Motion Graphics', 'Illustration', 'Portfolio'] },
  ],
  'Product Design': [
    { id: 'b-pd1', name: 'Industrial Design', chapters: ['Form and Function', 'Materials and Manufacturing', 'Ergonomics', 'Design for Sustainability'] },
    { id: 'b-pd2', name: 'Design Research & Prototyping', chapters: ['User Research', 'Ideation', 'Physical Prototyping', 'Usability Testing'] },
  ],
  'Fashion Design': [
    { id: 'b-fd1', name: 'Fashion Studies', chapters: ['Fashion History', 'Textile Science', 'Pattern Making', 'Garment Construction'] },
    { id: 'b-fd2', name: 'Fashion Business', chapters: ['Fashion Illustration', 'Merchandising', 'Fashion Marketing', 'Portfolio Development'] },
  ],
  'Interaction Design': [
    { id: 'b-id1', name: 'UX & Interaction Design', chapters: ['User Research', 'Information Architecture', 'Wireframing', 'Usability Testing'] },
    { id: 'b-id2', name: 'Interface Design', chapters: ['Visual Hierarchy', 'Interaction Patterns', 'Motion Design', 'Design Systems'] },
  ],
  'Interior Design': [
    { id: 'b-int1', name: 'Space Planning', chapters: ['Residential Interiors', 'Commercial Interiors', 'Ergonomics', 'Lighting Design'] },
    { id: 'b-int2', name: 'Materials & Detailing', chapters: ['Building Materials', 'Furniture Design', 'Working Drawings', 'Project Costing'] },
  ],
  'Game Design': [
    { id: 'b-gd1', name: 'Game Design Fundamentals', chapters: ['Game Mechanics', 'Level Design', 'Storytelling', 'Player Psychology'] },
    { id: 'b-gd2', name: 'Game Production', chapters: ['Game Engines', '3D Assets', 'Playtesting', 'Game Business'] },
  ],
};

const SPECIALISATION_SUBJECTS: Record<string, SyllabusSubject[]> = {
  AIML: [
    { id: 'x-ml', name: 'Machine Learning', chapters: ['Regression', 'Classification', 'Decision Trees', 'Support Vector Machines', 'Clustering', 'Model Evaluation'] },
    { id: 'x-dl', name: 'Deep Learning', chapters: ['Neural Networks', 'CNNs', 'RNNs and LSTM', 'Transformers', 'Regularisation'] },
    { id: 'x-ai', name: 'Artificial Intelligence', chapters: ['Search Algorithms', 'Adversarial Search', 'Knowledge Representation', 'Probabilistic Reasoning', 'NLP Basics'] },
  ],
  'Machine Learning': [
    { id: 'x-ml', name: 'Machine Learning', chapters: ['Regression', 'Classification', 'Decision Trees', 'Support Vector Machines', 'Clustering', 'Model Evaluation'] },
    { id: 'x-dl', name: 'Deep Learning', chapters: ['Neural Networks', 'CNNs', 'RNNs and LSTM', 'Transformers', 'Regularisation'] },
  ],
  'Deep Learning': [
    { id: 'x-dl', name: 'Deep Learning', chapters: ['Neural Networks', 'CNNs', 'RNNs and LSTM', 'Transformers', 'Regularisation'] },
    { id: 'x-cv', name: 'Computer Vision & NLP', chapters: ['Image Classification', 'Object Detection', 'Text Processing', 'Attention Models'] },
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
  'Electric Vehicles': [{ id: 'x-ev', name: 'Electric Vehicle Technology', chapters: ['EV Architecture', 'Battery Management', 'Motor Drives', 'Charging Infrastructure'] }],
  'Embedded Control': [{ id: 'x-emb', name: 'Embedded Control', chapters: ['Microcontrollers', 'Control Loops', 'Real-Time Systems', 'Interfacing'] }],
  Robotics: [{ id: 'x-rob', name: 'Robotics', chapters: ['Kinematics', 'Sensors and Actuators', 'Path Planning', 'Robot Programming'] }],
  'Industrial Automation': [{ id: 'x-auto', name: 'Industrial Automation', chapters: ['PLC', 'SCADA', 'Instrumentation', 'Industry 4.0'] }],
  'Digital VLSI': [{ id: 'x-dvlsi', name: 'Digital VLSI', chapters: ['CMOS Logic', 'Datapath Design', 'Memory Design', 'Verification'] }],
  'Physical Design': [{ id: 'x-pd', name: 'Physical Design', chapters: ['Floorplanning', 'Placement', 'Routing', 'Timing Closure'] }],
  Astrophysics: [{ id: 'x-astro', name: 'Astrophysics', chapters: ['Stellar Structure', 'Galaxies', 'Cosmology', 'Observational Astronomy'] }],
  'Nuclear Physics': [{ id: 'x-nuc', name: 'Nuclear Physics', chapters: ['Nuclear Structure', 'Radioactivity', 'Nuclear Reactions', 'Particle Physics'] }],
  'Materials Science': [{ id: 'x-mat', name: 'Materials Science', chapters: ['Crystal Structure', 'Materials Properties', 'Nanomaterials', 'Characterisation'] }],
  Analytical: [{ id: 'x-ana', name: 'Analytical Chemistry', chapters: ['Chromatography', 'Spectroscopy', 'Titrimetry', 'Electroanalytical Methods'] }],
  Organic: [{ id: 'x-org', name: 'Organic Chemistry', chapters: ['Reaction Mechanisms', 'Stereochemistry', 'Synthesis', 'Named Reactions'] }],
  Inorganic: [{ id: 'x-inorg', name: 'Inorganic Chemistry', chapters: ['Coordination Compounds', 'Periodic Trends', 'Solid State', 'Organometallics'] }],
  Physical: [{ id: 'x-phychem', name: 'Physical Chemistry', chapters: ['Thermodynamics', 'Kinetics', 'Quantum Chemistry', 'Electrochemistry'] }],
  Pure: [{ id: 'x-pure', name: 'Pure Mathematics', chapters: ['Algebra', 'Topology', 'Real Analysis', 'Number Theory'] }],
  Applied: [{ id: 'x-applied', name: 'Applied Mathematics', chapters: ['Numerical Methods', 'Optimisation', 'Mathematical Modelling', 'Probability'] }],
  Statistics: [{ id: 'x-stat', name: 'Statistics', chapters: ['Probability', 'Inference', 'Regression', 'Design of Experiments'] }],
  Genetics: [{ id: 'x-gen', name: 'Genetics', chapters: ['Mendelian Genetics', 'Molecular Genetics', 'Population Genetics', 'Genetic Engineering'] }],
  Botany: [],
  'Investment Banking': [{ id: 'x-ib', name: 'Investment Banking', chapters: ['Valuation', 'Mergers and Acquisitions', 'IPOs', 'Financial Modelling'] }],
  'FinTech': [{ id: 'x-fintech', name: 'FinTech', chapters: ['Digital Payments', 'Blockchain', 'Financial Inclusion', 'RegTech'] }],
  'Digital Marketing': [{ id: 'x-dm', name: 'Digital Marketing', chapters: ['SEO', 'Content Marketing', 'Social Media', 'Analytics'] }],
  'Ethical Hacking': [{ id: 'x-eh', name: 'Ethical Hacking', chapters: ['Reconnaissance', 'Vulnerability Assessment', 'Exploitation', 'Reporting'] }],
  'UI/UX': [{ id: 'x-uiux', name: 'UI/UX Design', chapters: ['User Research', 'Wireframing', 'Visual Design', 'Usability Testing'] }],
  'Clinical Psychology': [{ id: 'x-clin', name: 'Clinical Psychology', chapters: ['Psychopathology', 'Assessment', 'Psychotherapy', 'Case Formulation'] }],
  'Counselling': [{ id: 'x-couns', name: 'Counselling Skills', chapters: ['Counselling Process', 'Listening Skills', 'Ethics', 'Crisis Intervention'] }],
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

/** Map any programme name to the base subject family that fits it. */
export function programmeFamily(programme: string): string {
  const name = (programme || '').trim();
  if (!name) return 'General';
  if (UNIVERSITY_BASE[name]) return name;
  const p = name.toLowerCase().replace(/[.\-_]/g, ' ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();

  if (/\b(btech|b tech|bachelor of technology|bachelor of engineering|mtech|m tech|master of technology|master of engineering)\b/.test(p)) {
    return /m\s?tech|master of technology|\bm tech\b|\bme\b|master of engineering/.test(p) ? 'MTech' : 'BTech';
  }
  if (/^(b\s?e|m\s?e)\b/.test(p)) return p.startsWith('m') ? 'MTech' : 'BE';
  if (/polytechnic|diploma/.test(p)) return 'Diploma';
  if (/\biti\b|industrial training/.test(p)) return 'ITI';
  if (/bachelor of medicine|mbbs|bams|bhms|bums|bachelor of dental|bds/.test(p)) {
    if (/bds|dental/.test(p)) return 'BDS';
    if (/bams/.test(p)) return 'BAMS';
    if (/bhms/.test(p)) return 'BHMS';
    if (/bums/.test(p)) return 'BUMS';
    return 'MBBS';
  }
  if (/^(md|ms|dm|mch)\b|doctor of medicine|master of surgery/.test(p)) return 'MD/MS';
  if (/mds|master of dental/.test(p)) return 'MDS';
  if (/pharm\s?d|doctor of pharmacy/.test(p)) return 'PharmD';
  if (/mpharm|master of pharmacy/.test(p)) return 'MPharm';
  if (/bpharm|bachelor of pharmacy/.test(p)) return 'BPharm';
  if (/mbbs|medicine/.test(p)) return 'MBBS';
  if (/nursing/.test(p)) return /msc|m sc|master/.test(p) ? 'MSc Nursing' : 'BSc Nursing';
  if (/bpt|physiotherapy/.test(p)) return 'BPT';
  if (/bot\b|occupational therapy/.test(p)) return 'BOT';
  if (/bmlt|medical lab|lab technology/.test(p)) return 'BMLT';
  if (/optometry/.test(p)) return 'BSc Optometry';
  if (/mph|master of public health/.test(p)) return 'MPH';
  if (/veterinary|bvsc/.test(p)) return 'BVSc';
  if (/bfsc|fisheries/.test(p)) return 'BFSc';
  if (/agriculture|bsc ag|horticulture/.test(p)) return 'BSc Agriculture';
  if (/barch|bachelor of architecture/.test(p)) return 'BArch';
  if (/bplan|bachelor of planning/.test(p)) return 'BPlan';
  if (/llb|bachelor of law|law/.test(p) && !/llm/.test(p)) return 'LLB';
  if (/llm|master of law/.test(p)) return 'LLM';
  if (/b ed|bachelor of education|deled|d el ed|beled|b el ed/.test(p)) {
    if (/deled|d el ed/.test(p)) return 'DElEd';
    if (/beled|b el ed/.test(p)) return 'BElEd';
    return 'BEd';
  }
  if (/bped|b p ed|physical education/.test(p)) return 'BPEd';
  if (/m ed|master of education/.test(p)) return 'MEd';
  if (/bvoc|b vue|bachelor of vocation/.test(p)) return 'BVoc';
  if (/mdes|master of design/.test(p)) return 'MDes';
  if (/bdes|bachelor of design|design/.test(p)) return 'BDes';
  if (/mfa|master of fine arts/.test(p)) return 'MFA';
  if (/bfa|bachelor of fine arts|fine arts|visual arts/.test(p)) return 'BFA';
  if (/msw|master of social work/.test(p)) return 'MSW';
  if (/bsw|bachelor of social work/.test(p)) return 'BSW';
  if (/bjmc|mjmc|journalism|mass comm|media/.test(p)) return 'BJMC';
  if (/bhm|bachelor of hotel|hotel management/.test(p)) return 'BHM';
  if (/mhm|master of hotel/.test(p)) return 'MHM';
  if (/mba|master of business administration|pgdm|pgp\b|post graduate diploma/.test(p)) {
    return /pgdm|pgp|post graduate diploma/.test(p) ? 'PGDM' : 'MBA';
  }
  if (/bba|bbm|bms|bachelor of business|management studies|business administration/.test(p)) {
    if (/bbm/.test(p)) return 'BBM';
    if (/bms|management studies/.test(p)) return 'BMS';
    return 'BBA';
  }
  if (/bcom|b com|bachelor of commerce/.test(p)) return 'BCom';
  if (/mcom|m com|master of commerce/.test(p)) {
    if (/ca foundation/.test(p)) return 'CA Foundation';
    return 'MCom';
  }
  if (/ca foundation|chartered accountancy/.test(p)) return 'CA Foundation';
  if (/cs foundation|company secretary/.test(p)) return 'CS Foundation';
  if (/cma foundation|cost accountancy/.test(p)) return 'CMA Foundation';
  if (/mca|master of computer applications/.test(p)) return 'MCA';
  if (/bca|bachelor of computer applications/.test(p)) return 'BCA';
  if (/bsc|b sc|bachelor of science/.test(p)) return 'BSc';
  if (/msc|m sc|master of science/.test(p)) return 'MSc';
  if (/mphil|master of philosophy/.test(p)) return 'MPhil';
  if (/phd|ph d|doctor of philosophy|doctorate/.test(p)) return 'PhD';
  if (/^(ba|ma)\b|bachelor of arts|master of arts|english|history|political science|economics|psychology|sociology|geography|philosophy|hindi|sanskrit|urdu|public administration/.test(p)) {
    return /^(ma|m a)\b|master of arts/.test(p) ? 'MA' : 'BA';
  }
  return 'General';
}

function baseForProgramme(programme: string): SyllabusSubject[] {
  const family = programmeFamily(programme);
  return UNIVERSITY_BASE[family] || UNIVERSITY_BASE.General;
}

const FAMILY_BRANCH_SOURCE: Record<string, string> = {
  BTech: 'BTech',
  BE: 'BE',
  MTech: 'MTech',
  ME: 'ME',
  Diploma: 'Diploma',
  Polytechnic: 'Diploma',
  BSc: 'BSc',
  MSc: 'BSc',
  BCom: 'BCom',
  MCom: 'BCom',
  BA: 'BA',
  MA: 'BA',
  BBA: 'BBA',
  BBM: 'BBA',
  BMS: 'BBA',
  MBA: 'MBA',
  PGDM: 'MBA',
  BCA: 'BCA',
  MCA: 'MCA',
  BDes: 'BDes',
  MDes: 'BDes',
};

/** Years or semesters a programme usually runs for. */
export function yearsForProgramme(programme: string): string[] {
  const family = programmeFamily(programme);
  if (family === 'MBBS' || family === 'BDS' || /mbbs|bds/.test(programme.toLowerCase())) {
    return ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Internship'];
  }
  if (family === 'PharmD') return ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'];
  if (family === 'ITI') return ['Year 1', 'Year 2'];
  if (family === 'Diploma') return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6'];
  if (family === 'BArch' || /llb/.test(programme.toLowerCase()) && /ba\b/.test(programme.toLowerCase())) {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8', 'Semester 9', 'Semester 10'];
  }
  if (family === 'PhD') return ['Coursework', 'Year 1', 'Year 2', 'Year 3'];
  if (family === 'MPhil') return ['Year 1', 'Dissertation'];
  if (['MSc', 'MA', 'MCom', 'MBA', 'PGDM', 'MCA', 'MTech', 'MEd', 'MSW', 'MPharm', 'MDes', 'MFA', 'LLM', 'MDS', 'MD/MS', 'MHM', 'MSc Nursing', 'MPH'].includes(family)) {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4'];
  }
  if (['BEd', 'DElEd', 'BElEd', 'BPEd', 'BPlan'].includes(family)) {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4'];
  }
  if (['BSc', 'BCom', 'BA', 'BBA', 'BBM', 'BMS', 'BCA', 'BSW', 'BJMC'].includes(family)) {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6'];
  }
  if (family === 'LLB') return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6'];
  if (['BSc Nursing', 'BPharm', 'BSc Agriculture', 'BPT', 'BOT', 'BMLT', 'BSc Optometry'].includes(family)) {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'];
  }
  if (['BVSc', 'BFSc'].includes(family)) {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'];
  }
  if (family === 'BTech' || family === 'BE' || family === 'BDes') {
    return ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8'];
  }
  if (['BAMS', 'BHMS', 'BUMS'].includes(family)) {
    return ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Internship'];
  }
  if (family === 'General') return UNIVERSITY_YEARS.slice(0, 8);
  return UNIVERSITY_YEARS.slice(0, 8);
}

export function branchesFor(programme: string) {
  if (BRANCHES[programme]) return BRANCHES[programme];
  const family = programmeFamily(programme);
  const source = FAMILY_BRANCH_SOURCE[family];
  return source ? BRANCHES[source] || [] : [];
}

export function specialisationsFor(branch: string) {
  return SPECIALISATIONS[branch] || [];
}

export function programmeKind(programme: string) {
  const family = programmeFamily(programme);
  return BRANCH_PROGRAMMES.includes(family) || family === 'BArch' || family === 'BPlan' ? 'engineering' : 'general';
}

/** The built-in syllabus for a track. Always returns at least one subject. */
export function buildDefaultSyllabus(track: Track): SyllabusSubject[] {
  const subjects: SyllabusSubject[] = [];
  const push = (list: SyllabusSubject[]) => list.forEach((s) => subjects.push(withId(s, subjects.length)));

  if (track.level === 'school') {
    const grade = SCHOOL_GRADES.includes(track.year) ? track.year : 'Grade 10';
    push(SCHOOL_BASE[grade]);

    const board = track.programme || '';
    const isSenior = grade === 'Grade 11' || grade === 'Grade 12';
    if (board && board !== 'CBSE') {
      push(SCHOOL_LANGUAGE_ADD_ON);
    }

    if (isSenior) {
      const stream = track.stream || '';
      if (stream.includes('PCB') || stream.includes('PCMB')) {
        push(PCB_ADD_ON);
        push(SCHOOL_BASE['Grade 11'].filter((s) => s.id === 's-math' || s.id === 's-phy' || s.id === 's-chem'));
      }
      if (stream.includes('Commerce')) {
        push(COMMERCE_ADD_ON);
        if (stream.includes('Maths')) push(COMMERCE_MATHS_ADD_ON);
      }
      if (stream.includes('Arts')) push(ARTS_ADD_ON);
      if (stream.includes('Fine Arts')) push(FINE_ARTS_ADD_ON);
      if (stream.includes('Vocational')) push(VOCATIONAL_ADD_ON);
      if (stream.includes('Computer Science')) push(CS_SCHOOL_ADD_ON);
      push(SCHOOL_LANGUAGE_ADD_ON.slice(0, 1));
    } else {
      // Keep the junior school list short and readable.
      return subjects.slice(0, 7);
    }
    return subjects;
  }

  const programme = track.programme || 'BTech';
  push(baseForProgramme(programme));

  if (track.branch && track.branch !== 'Core' && track.branch !== 'General') {
    const branchSubjects = BRANCH_SUBJECTS[track.branch];
    if (branchSubjects) push(branchSubjects);
  }

  if (track.specialisation && track.specialisation !== 'Core' && track.specialisation !== 'General') {
    const specs = SPECIALISATION_SUBJECTS[track.specialisation];
    if (specs && specs.length) push(specs);
  }

  // A university term should still get a full, varied list.
  if (subjects.length < 3) {
    push(UNIVERSITY_BASE.General.slice(0, 1));
  }
  return subjects;
}

export function syllabusToSubjects(syllabus: SyllabusSubject[] | undefined) {
  if (!syllabus || syllabus.length === 0) {
    return buildDefaultSyllabus(DEFAULT_TRACK).map((s) => ({ name: s.name, chapters: s.chapters }));
  }
  return syllabus.map((s) => ({ name: s.name, chapters: s.chapters }));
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

const toCatalogueProgramme = (name: string): CatalogueProgramme => ({
  name,
  branches: branchesFor(name),
  years: yearsForProgramme(name),
});

const PROGRAMME_BUNDLES: Record<string, string[]> = {
  engineering: ['BTech', 'BE', 'MTech', 'ME', 'BCA', 'MCA', 'MBA', 'BDes'],
  polytechnic: ['Diploma', 'Polytechnic', 'ITI', 'BVoc'],
  medical: ['MBBS', 'BDS', 'BSc Nursing', 'BPharm', 'PharmD', 'BPT', 'BMLT', 'BSc Optometry', 'MD', 'MS', 'MDS', 'MPharm', 'MSc Nursing', 'MPH'],
  nursing: ['BSc Nursing', 'MSc Nursing', 'BPT', 'BMLT'],
  pharmacy: ['BPharm', 'PharmD', 'MPharm'],
  ayush: ['BAMS', 'BHMS', 'BUMS', 'MBBS', 'BDS'],
  dental: ['BDS', 'MDS', 'MBBS'],
  management: ['MBA', 'PGDM', 'BBA', 'BBM', 'BMS', 'BCom', 'CA Foundation', 'CS Foundation', 'CMA Foundation', 'PhD'],
  commerce: ['BCom', 'MCom', 'BBA', 'BBM', 'BMS', 'BCA', 'BA', 'BSc', 'CA Foundation', 'CS Foundation', 'CMA Foundation', 'MCom'],
  law: ['BA LLB', 'LLB', 'LLM', 'PhD'],
  agriculture: ['BSc Agriculture', 'BFSc', 'BVSc', 'MSc'],
  design: ['BDes', 'MDes', 'BFA', 'MFA', 'BArch'],
  hospitality: ['BHM', 'MHM', 'BBA', 'BCom'],
  education: ['BEd', 'MEd', 'DElEd', 'BElEd', 'BPEd', 'BVoc'],
  arts: ['BA', 'MA', 'BSW', 'MSW', 'BJMC', 'BFA', 'MFA', 'BCom', 'BSc', 'BCA', 'BBA', 'MPhil', 'PhD'],
  science: ['BSc', 'MSc', 'BCA', 'MCA', 'BSc Agriculture', 'BSc Nursing', 'MPhil', 'PhD'],
  general: ['BTech', 'BE', 'BSc', 'BCom', 'BA', 'BBA', 'BCA', 'MCA', 'MBA', 'BSc Nursing', 'BEd', 'LLB', 'MCom', 'MA', 'MSc', 'MPhil', 'PhD', 'Diploma', 'BVoc'],
  college: ['BSc', 'BCom', 'BA', 'BBA', 'BCA', 'MCom', 'MA', 'MSc', 'BEd', 'BSW', 'BJMC', 'PhD'],
  broad: ['BTech', 'BE', 'BSc', 'BCom', 'BA', 'BBA', 'BCA', 'MCA', 'MBA', 'BSc Nursing', 'BEd', 'LLB', 'PhD'],
};

const INSTITUTE_RULES: Array<{ key: string; pattern: RegExp }> = [
  { key: 'engineering', pattern: /\b(iit|nit|iiit|bits pilani|vit|srm|manipal|thapar|dtu|nsut|jadavpur|anna university|pes university|rv college|engineering|technological|technology|technical university|technical institute)\b/i },
  { key: 'polytechnic', pattern: /\b(polytechnic|iti|industrial training)\b/i },
  { key: 'law', pattern: /\b(nlsu|nalsar|nlu|national law|law college|law university|law school)\b/i },
  { key: 'management', pattern: /\b(iim|xlri|ximb|management|business school|institute of management)\b/i },
  { key: 'dental', pattern: /\b(dental|dental college|dental institute)\b/i },
  { key: 'ayush', pattern: /\b(ayurved|homoeopath|homeopath|unani|bams|bhms|bums)\b/i },
  { key: 'pharmacy', pattern: /\b(pharmacy|pharmaceutical|b pharm)\b/i },
  { key: 'nursing', pattern: /\b(nursing|nurses)\b/i },
  { key: 'medical', pattern: /\b(aiims|cmc|jipmer|nimhans|medical|health sciences|health university|tata memorial)\b/i },
  { key: 'agriculture', pattern: /\b(agricultur|fisheries|veterinary|horticultur|dairy)\b/i },
  { key: 'design', pattern: /\b(design|fashion|nid|nift|fine arts|architecture|planning)\b/i },
  { key: 'hospitality', pattern: /\b(hotel|hospitality|catering|culinary|tourism)\b/i },
  { key: 'education', pattern: /\b(education|b ed|teacher training|pedagog)\b/i },
  { key: 'commerce', pattern: /\b(commerce|accountancy|st\.? xavier|hindu college|loyola college|christ university)\b/i },
];

const STATE_BOARD_HINTS: Array<{ pattern: RegExp; board: string }> = [
  { pattern: /maharashtra/, board: 'Maharashtra State Board' },
  { pattern: /tamil nadu|tamilnadu/, board: 'Tamil Nadu State Board' },
  { pattern: /uttar pradesh|\bup board\b/, board: 'Uttar Pradesh Board' },
  { pattern: /karnataka/, board: 'Karnataka State Board' },
  { pattern: /kerala/, board: 'Kerala State Board' },
  { pattern: /gujarat/, board: 'Gujarat Board' },
  { pattern: /rajasthan/, board: 'Rajasthan Board' },
  { pattern: /west bengal/, board: 'West Bengal Board' },
  { pattern: /telangana/, board: 'Telangana Board' },
  { pattern: /andhra/, board: 'Andhra Pradesh Board' },
  { pattern: /madhya pradesh|\bmp board\b/, board: 'Madhya Pradesh Board' },
  { pattern: /bihar/, board: 'Bihar Board' },
  { pattern: /punjab/, board: 'Punjab Board' },
  { pattern: /haryana/, board: 'Haryana Board' },
];

/**
 * Built-in catalogue used when the live institute lookup cannot be reached.
 * It picks a sensible list of boards/programmes from the institute name.
 */
export function catalogueOfferings(institute: string, country = 'India', levelHint?: Level): CatalogueOfferings {
  const name = (institute || '').trim();
  const lower = name.toLowerCase();

  const isSchool = /school|vidyalaya|vidya mandir|convent|high school|higher secondary|secondary school|public school|international school|montessori|gurukul|kendriya|navodaya|sainik|academy/.test(lower);
  if (isSchool || (levelHint === 'school' && !/\b(college|university|institute|iit|nit|iim|aiims)\b/.test(lower))) {
    const boards: string[] = [];
    if (/cbse|kendriya|navodaya|central board/.test(lower)) boards.push('CBSE');
    if (/icse|cisce/.test(lower)) boards.push('ICSE (CISCE)');
    if (/\bib\b|international baccalaureate/.test(lower)) boards.push('IB (International Baccalaureate)');
    if (/igcse|cambridge/.test(lower)) boards.push('IGCSE (Cambridge)');
    if (/\bnios\b|open school/.test(lower)) boards.push('NIOS');
    for (const hint of STATE_BOARD_HINTS) {
      if (hint.pattern.test(lower)) boards.push(hint.board);
    }
    if (boards.length === 0) {
      boards.push('CBSE', 'ICSE (CISCE)', 'State Board', 'IB (International Baccalaureate)', 'IGCSE (Cambridge)', 'NIOS');
    }
    return { kind: 'school', boards, grades: SCHOOL_GRADES.slice(), programmes: [], source: 'catalogue' };
  }

  if (!name || levelHint === 'university' || /\b(college|university|institute|polytechnic|iit|nit|iim|aiims|cmc|jipmer|school of)\b/.test(lower)) {
    let bundle: string[] = [];
    for (const rule of INSTITUTE_RULES) {
      if (rule.pattern.test(lower)) {
        bundle = PROGRAMME_BUNDLES[rule.key] || [];
        break;
      }
    }
    if (bundle.length === 0) {
      if (/\bcollege\b/.test(lower)) bundle = PROGRAMME_BUNDLES.college;
      else if (/\b(university|institute|deemed)\b/.test(lower)) bundle = PROGRAMME_BUNDLES.general;
      else bundle = PROGRAMME_BUNDLES.broad;
    }
    return {
      kind: 'university',
      boards: [],
      grades: [],
      programmes: bundle.map(toCatalogueProgramme),
      source: 'catalogue',
    };
  }

  return {
    kind: 'university',
    boards: [],
    grades: [],
    programmes: PROGRAMME_BUNDLES.broad.map(toCatalogueProgramme),
    source: 'catalogue',
  };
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
    if (!prefs.programme) {
      const boardMap: Record<string, string> = { IB: 'IB (International Baccalaureate)', ICSE: 'ICSE (CISCE)' };
      const known = ['CBSE', ...SCHOOL_BOARDS];
      prefs.programme = known.includes(prefs.board) ? boardMap[prefs.board] || prefs.board : 'CBSE';
    }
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
