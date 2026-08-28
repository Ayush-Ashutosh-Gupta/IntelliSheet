export interface ElementData {
  z: number;
  symbol: string;
  name: string;
  category: string;
  standardNeutrons: number;
  mass: number;
  period: number;
  group: number;
}

const ELEMENT_LIST: Array<Omit<ElementData, 'mass' | 'standardNeutrons'> & { n?: number; m?: number }> = [
  { z: 1, symbol: 'H', name: 'Hydrogen', category: 'Reactive Nonmetal', period: 1, group: 1, n: 0, m: 1.008 },
  { z: 2, symbol: 'He', name: 'Helium', category: 'Noble Gas', period: 1, group: 18, n: 2, m: 4.0026 },
  { z: 3, symbol: 'Li', name: 'Lithium', category: 'Alkali Metal', period: 2, group: 1, n: 4, m: 6.94 },
  { z: 4, symbol: 'Be', name: 'Beryllium', category: 'Alkaline Earth Metal', period: 2, group: 2, n: 5, m: 9.0122 },
  { z: 5, symbol: 'B', name: 'Boron', category: 'Metalloid', period: 2, group: 13, n: 6, m: 10.81 },
  { z: 6, symbol: 'C', name: 'Carbon', category: 'Reactive Nonmetal', period: 2, group: 14, n: 6, m: 12.011 },
  { z: 7, symbol: 'N', name: 'Nitrogen', category: 'Reactive Nonmetal', period: 2, group: 15, n: 7, m: 14.007 },
  { z: 8, symbol: 'O', name: 'Oxygen', category: 'Reactive Nonmetal', period: 2, group: 16, n: 8, m: 15.999 },
  { z: 9, symbol: 'F', name: 'Fluorine', category: 'Reactive Nonmetal', period: 2, group: 17, n: 10, m: 18.998 },
  { z: 10, symbol: 'Ne', name: 'Neon', category: 'Noble Gas', period: 2, group: 18, n: 10, m: 20.180 },
  { z: 11, symbol: 'Na', name: 'Sodium', category: 'Alkali Metal', period: 3, group: 1, n: 12, m: 22.990 },
  { z: 12, symbol: 'Mg', name: 'Magnesium', category: 'Alkaline Earth Metal', period: 3, group: 2, n: 12, m: 24.305 },
  { z: 13, symbol: 'Al', name: 'Aluminum', category: 'Post-Transition Metal', period: 3, group: 13, n: 14, m: 26.982 },
  { z: 14, symbol: 'Si', name: 'Silicon', category: 'Metalloid', period: 3, group: 14, n: 14, m: 28.085 },
  { z: 15, symbol: 'P', name: 'Phosphorus', category: 'Reactive Nonmetal', period: 3, group: 15, n: 16, m: 30.974 },
  { z: 16, symbol: 'S', name: 'Sulfur', category: 'Reactive Nonmetal', period: 3, group: 16, n: 16, m: 32.06 },
  { z: 17, symbol: 'Cl', name: 'Chlorine', category: 'Reactive Nonmetal', period: 3, group: 17, n: 18, m: 35.45 },
  { z: 18, symbol: 'Ar', name: 'Argon', category: 'Noble Gas', period: 3, group: 18, n: 22, m: 39.948 },
  { z: 19, symbol: 'K', name: 'Potassium', category: 'Alkali Metal', period: 4, group: 1, n: 20, m: 39.098 },
  { z: 20, symbol: 'Ca', name: 'Calcium', category: 'Alkaline Earth Metal', period: 4, group: 2, n: 20, m: 40.078 },
  { z: 21, symbol: 'Sc', name: 'Scandium', category: 'Transition Metal', period: 4, group: 3, n: 24, m: 44.956 },
  { z: 22, symbol: 'Ti', name: 'Titanium', category: 'Transition Metal', period: 4, group: 4, n: 26, m: 47.867 },
  { z: 23, symbol: 'V', name: 'Vanadium', category: 'Transition Metal', period: 4, group: 5, n: 28, m: 50.942 },
  { z: 24, symbol: 'Cr', name: 'Chromium', category: 'Transition Metal', period: 4, group: 6, n: 28, m: 51.996 },
  { z: 25, symbol: 'Mn', name: 'Manganese', category: 'Transition Metal', period: 4, group: 7, n: 30, m: 54.938 },
  { z: 26, symbol: 'Fe', name: 'Iron', category: 'Transition Metal', period: 4, group: 8, n: 30, m: 55.845 },
  { z: 27, symbol: 'Co', name: 'Cobalt', category: 'Transition Metal', period: 4, group: 9, n: 32, m: 58.933 },
  { z: 28, symbol: 'Ni', name: 'Nickel', category: 'Transition Metal', period: 4, group: 10, n: 31, m: 58.693 },
  { z: 29, symbol: 'Cu', name: 'Copper', category: 'Transition Metal', period: 4, group: 11, n: 35, m: 63.546 },
  { z: 30, symbol: 'Zn', name: 'Zinc', category: 'Transition Metal', period: 4, group: 12, n: 35, m: 65.38 },
  { z: 31, symbol: 'Ga', name: 'Gallium', category: 'Post-Transition Metal', period: 4, group: 13, n: 39, m: 69.723 },
  { z: 32, symbol: 'Ge', name: 'Germanium', category: 'Metalloid', period: 4, group: 14, n: 41, m: 72.630 },
  { z: 33, symbol: 'As', name: 'Arsenic', category: 'Metalloid', period: 4, group: 15, n: 42, m: 74.922 },
  { z: 34, symbol: 'Se', name: 'Selenium', category: 'Reactive Nonmetal', period: 4, group: 16, n: 45, m: 78.971 },
  { z: 35, symbol: 'Br', name: 'Bromine', category: 'Reactive Nonmetal', period: 4, group: 17, n: 45, m: 79.904 },
  { z: 36, symbol: 'Kr', name: 'Krypton', category: 'Noble Gas', period: 4, group: 18, n: 48, m: 83.798 },
  { z: 37, symbol: 'Rb', name: 'Rubidium', category: 'Alkali Metal', period: 5, group: 1, n: 48, m: 85.468 },
  { z: 38, symbol: 'Sr', name: 'Strontium', category: 'Alkaline Earth Metal', period: 5, group: 2, n: 50, m: 87.62 },
  { z: 39, symbol: 'Y', name: 'Yttrium', category: 'Transition Metal', period: 5, group: 3, n: 50, m: 88.906 },
  { z: 40, symbol: 'Zr', name: 'Zirconium', category: 'Transition Metal', period: 5, group: 4, n: 51, m: 91.224 },
  { z: 41, symbol: 'Nb', name: 'Niobium', category: 'Transition Metal', period: 5, group: 5, n: 52, m: 92.906 },
  { z: 42, symbol: 'Mo', name: 'Molybdenum', category: 'Transition Metal', period: 5, group: 6, n: 54, m: 95.95 },
  { z: 43, symbol: 'Tc', name: 'Technetium', category: 'Transition Metal', period: 5, group: 7, n: 55, m: 98 },
  { z: 44, symbol: 'Ru', name: 'Ruthenium', category: 'Transition Metal', period: 5, group: 8, n: 57, m: 101.07 },
  { z: 45, symbol: 'Rh', name: 'Rhodium', category: 'Transition Metal', period: 5, group: 9, n: 58, m: 102.91 },
  { z: 46, symbol: 'Pd', name: 'Palladium', category: 'Transition Metal', period: 5, group: 10, n: 60, m: 106.42 },
  { z: 47, symbol: 'Ag', name: 'Silver', category: 'Transition Metal', period: 5, group: 11, n: 61, m: 107.87 },
  { z: 48, symbol: 'Cd', name: 'Cadmium', category: 'Transition Metal', period: 5, group: 12, n: 64, m: 112.41 },
  { z: 49, symbol: 'In', name: 'Indium', category: 'Post-Transition Metal', period: 5, group: 13, n: 66, m: 114.82 },
  { z: 50, symbol: 'Sn', name: 'Tin', category: 'Post-Transition Metal', period: 5, group: 14, n: 69, m: 118.71 },
  { z: 51, symbol: 'Sb', name: 'Antimony', category: 'Metalloid', period: 5, group: 15, n: 71, m: 121.76 },
  { z: 52, symbol: 'Te', name: 'Tellurium', category: 'Metalloid', period: 5, group: 16, n: 76, m: 127.60 },
  { z: 53, symbol: 'I', name: 'Iodine', category: 'Reactive Nonmetal', period: 5, group: 17, n: 74, m: 126.90 },
  { z: 54, symbol: 'Xe', name: 'Xenon', category: 'Noble Gas', period: 5, group: 18, n: 77, m: 131.29 },
  { z: 55, symbol: 'Cs', name: 'Cesium', category: 'Alkali Metal', period: 6, group: 1, n: 78, m: 132.91 },
  { z: 56, symbol: 'Ba', name: 'Barium', category: 'Alkaline Earth Metal', period: 6, group: 2, n: 81, m: 137.33 },
  { z: 57, symbol: 'La', name: 'Lanthanum', category: 'Lanthanide', period: 6, group: 3, n: 82, m: 138.91 },
  { z: 58, symbol: 'Ce', name: 'Cerium', category: 'Lanthanide', period: 6, group: 3, n: 82, m: 140.12 },
  { z: 59, symbol: 'Pr', name: 'Praseodymium', category: 'Lanthanide', period: 6, group: 3, n: 82, m: 140.91 },
  { z: 60, symbol: 'Nd', name: 'Neodymium', category: 'Lanthanide', period: 6, group: 3, n: 84, m: 144.24 },
  { z: 61, symbol: 'Pm', name: 'Promethium', category: 'Lanthanide', period: 6, group: 3, n: 84, m: 145 },
  { z: 62, symbol: 'Sm', name: 'Samarium', category: 'Lanthanide', period: 6, group: 3, n: 88, m: 150.36 },
  { z: 63, symbol: 'Eu', name: 'Europium', category: 'Lanthanide', period: 6, group: 3, n: 89, m: 151.96 },
  { z: 64, symbol: 'Gd', name: 'Gadolinium', category: 'Lanthanide', period: 6, group: 3, n: 93, m: 157.25 },
  { z: 65, symbol: 'Tb', name: 'Terbium', category: 'Lanthanide', period: 6, group: 3, n: 94, m: 158.93 },
  { z: 66, symbol: 'Dy', name: 'Dysprosium', category: 'Lanthanide', period: 6, group: 3, n: 97, m: 162.50 },
  { z: 67, symbol: 'Ho', name: 'Holmium', category: 'Lanthanide', period: 6, group: 3, n: 98, m: 164.93 },
  { z: 68, symbol: 'Er', name: 'Erbium', category: 'Lanthanide', period: 6, group: 3, n: 99, m: 167.26 },
  { z: 69, symbol: 'Tm', name: 'Thulium', category: 'Lanthanide', period: 6, group: 3, n: 100, m: 168.93 },
  { z: 70, symbol: 'Yb', name: 'Ytterbium', category: 'Lanthanide', period: 6, group: 3, n: 103, m: 173.05 },
  { z: 71, symbol: 'Lu', name: 'Lutetium', category: 'Lanthanide', period: 6, group: 3, n: 104, m: 174.97 },
  { z: 72, symbol: 'Hf', name: 'Hafnium', category: 'Transition Metal', period: 6, group: 4, n: 106, m: 178.49 },
  { z: 73, symbol: 'Ta', name: 'Tantalum', category: 'Transition Metal', period: 6, group: 5, n: 108, m: 180.95 },
  { z: 74, symbol: 'W', name: 'Tungsten', category: 'Transition Metal', period: 6, group: 6, n: 110, m: 183.84 },
  { z: 75, symbol: 'Re', name: 'Rhenium', category: 'Transition Metal', period: 6, group: 7, n: 111, m: 186.21 },
  { z: 76, symbol: 'Os', name: 'Osmium', category: 'Transition Metal', period: 6, group: 8, n: 114, m: 190.23 },
  { z: 77, symbol: 'Ir', name: 'Iridium', category: 'Transition Metal', period: 6, group: 9, n: 115, m: 192.22 },
  { z: 78, symbol: 'Pt', name: 'Platinum', category: 'Transition Metal', period: 6, group: 10, n: 117, m: 195.08 },
  { z: 79, symbol: 'Au', name: 'Gold', category: 'Transition Metal', period: 6, group: 11, n: 118, m: 196.97 },
  { z: 80, symbol: 'Hg', name: 'Mercury', category: 'Transition Metal', period: 6, group: 12, n: 121, m: 200.59 },
  { z: 81, symbol: 'Tl', name: 'Thallium', category: 'Post-Transition Metal', period: 6, group: 13, n: 123, m: 204.38 },
  { z: 82, symbol: 'Pb', name: 'Lead', category: 'Post-Transition Metal', period: 6, group: 14, n: 125, m: 207.2 },
  { z: 83, symbol: 'Bi', name: 'Bismuth', category: 'Post-Transition Metal', period: 6, group: 15, n: 126, m: 208.98 },
  { z: 84, symbol: 'Po', name: 'Polonium', category: 'Post-Transition Metal', period: 6, group: 16, n: 125, m: 209 },
  { z: 85, symbol: 'At', name: 'Astatine', category: 'Metalloid', period: 6, group: 17, n: 125, m: 210 },
  { z: 86, symbol: 'Rn', name: 'Radon', category: 'Noble Gas', period: 6, group: 18, n: 136, m: 222 },
  { z: 87, symbol: 'Fr', name: 'Francium', category: 'Alkali Metal', period: 7, group: 1, n: 136, m: 223 },
  { z: 88, symbol: 'Ra', name: 'Radium', category: 'Alkaline Earth Metal', period: 7, group: 2, n: 138, m: 226 },
  { z: 89, symbol: 'Ac', name: 'Actinium', category: 'Actinide', period: 7, group: 3, n: 138, m: 227 },
  { z: 90, symbol: 'Th', name: 'Thorium', category: 'Actinide', period: 7, group: 3, n: 142, m: 232.04 },
  { z: 91, symbol: 'Pa', name: 'Protactinium', category: 'Actinide', period: 7, group: 3, n: 140, m: 231.04 },
  { z: 92, symbol: 'U', name: 'Uranium', category: 'Actinide', period: 7, group: 3, n: 146, m: 238.03 },
  { z: 93, symbol: 'Np', name: 'Neptunium', category: 'Actinide', period: 7, group: 3, n: 144, m: 237 },
  { z: 94, symbol: 'Pu', name: 'Plutonium', category: 'Actinide', period: 7, group: 3, n: 150, m: 244 },
  { z: 95, symbol: 'Am', name: 'Americium', category: 'Actinide', period: 7, group: 3, n: 148, m: 243 },
  { z: 96, symbol: 'Cm', name: 'Curium', category: 'Actinide', period: 7, group: 3, n: 151, m: 247 },
  { z: 97, symbol: 'Bk', name: 'Berkelium', category: 'Actinide', period: 7, group: 3, n: 150, m: 247 },
  { z: 98, symbol: 'Cf', name: 'Californium', category: 'Actinide', period: 7, group: 3, n: 153, m: 251 },
  { z: 99, symbol: 'Es', name: 'Einsteinium', category: 'Actinide', period: 7, group: 3, n: 153, m: 252 },
  { z: 100, symbol: 'Fm', name: 'Fermium', category: 'Actinide', period: 7, group: 3, n: 157, m: 257 },
  { z: 101, symbol: 'Md', name: 'Mendelevium', category: 'Actinide', period: 7, group: 3, n: 157, m: 258 },
  { z: 102, symbol: 'No', name: 'Nobelium', category: 'Actinide', period: 7, group: 3, n: 157, m: 259 },
  { z: 103, symbol: 'Lr', name: 'Lawrencium', category: 'Actinide', period: 7, group: 3, n: 159, m: 266 },
  { z: 104, symbol: 'Rf', name: 'Rutherfordium', category: 'Transition Metal', period: 7, group: 4, n: 163, m: 267 },
  { z: 105, symbol: 'Db', name: 'Dubnium', category: 'Transition Metal', period: 7, group: 5, n: 163, m: 268 },
  { z: 106, symbol: 'Sg', name: 'Seaborgium', category: 'Transition Metal', period: 7, group: 6, n: 163, m: 269 },
  { z: 107, symbol: 'Bh', name: 'Bohrium', category: 'Transition Metal', period: 7, group: 7, n: 163, m: 270 },
  { z: 108, symbol: 'Hs', name: 'Hassium', category: 'Transition Metal', period: 7, group: 8, n: 161, m: 269 },
  { z: 109, symbol: 'Mt', name: 'Meitnerium', category: 'Unknown Category', period: 7, group: 9, n: 169, m: 278 },
  { z: 110, symbol: 'Ds', name: 'Darmstadtium', category: 'Unknown Category', period: 7, group: 10, n: 171, m: 281 },
  { z: 111, symbol: 'Rg', name: 'Roentgenium', category: 'Unknown Category', period: 7, group: 11, n: 171, m: 282 },
  { z: 112, symbol: 'Cn', name: 'Copernicium', category: 'Post-Transition Metal', period: 7, group: 12, n: 173, m: 285 },
  { z: 113, symbol: 'Nh', name: 'Nihonium', category: 'Unknown Category', period: 7, group: 13, n: 173, m: 286 },
  { z: 114, symbol: 'Fl', name: 'Flerovium', category: 'Post-Transition Metal', period: 7, group: 14, n: 175, m: 289 },
  { z: 115, symbol: 'Mc', name: 'Moscovium', category: 'Unknown Category', period: 7, group: 15, n: 175, m: 290 },
  { z: 116, symbol: 'Lv', name: 'Livermorium', category: 'Unknown Category', period: 7, group: 16, n: 177, m: 293 },
  { z: 117, symbol: 'Ts', name: 'Tennessine', category: 'Unknown Category', period: 7, group: 17, n: 177, m: 294 },
  { z: 118, symbol: 'Og', name: 'Oganesson', category: 'Noble Gas', period: 7, group: 18, n: 176, m: 294 },
];

export const ALL_ELEMENTS_118: Record<number, ElementData> = {};

ELEMENT_LIST.forEach(item => {
  const stdNeutrons = item.n !== undefined ? item.n : Math.round(item.z * 1.3);
  const stdMass = item.m !== undefined ? item.m : item.z + stdNeutrons;
  ALL_ELEMENTS_118[item.z] = {
    z: item.z,
    symbol: item.symbol,
    name: item.name,
    category: item.category,
    standardNeutrons: stdNeutrons,
    mass: stdMass,
    period: item.period,
    group: item.group
  };
});

// Calculate full electron shell capacity (K=2, L=8, M=18, N=32, O=32, P=18, Q=8)
export const getFullElectronShells = (electronsCount: number): number[] => {
  const shellCapacities = [2, 8, 18, 32, 32, 18, 8];
  const result: number[] = [];
  let remaining = electronsCount;

  for (const capacity of shellCapacities) {
    if (remaining <= 0) break;
    const count = Math.min(remaining, capacity);
    result.push(count);
    remaining -= count;
  }
  return result;
};
