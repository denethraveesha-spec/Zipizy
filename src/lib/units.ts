/** Unit conversion tables. Each unit is defined by its size in the base unit. */

export interface Unit {
  id: string;
  name: string;
  symbol: string;
  /** How many base units one of this unit is. */
  factor?: number;
  /** For units that are not a plain multiple (temperature). */
  toBase?: (v: number) => number;
  fromBase?: (v: number) => number;
}

export interface Quantity {
  id: string;
  name: string;
  units: Unit[];
}

export const quantities: Quantity[] = [
  {
    id: "length",
    name: "Length",
    units: [
      { id: "mm", name: "Millimetre", symbol: "mm", factor: 0.001 },
      { id: "cm", name: "Centimetre", symbol: "cm", factor: 0.01 },
      { id: "m", name: "Metre", symbol: "m", factor: 1 },
      { id: "km", name: "Kilometre", symbol: "km", factor: 1000 },
      { id: "in", name: "Inch", symbol: "in", factor: 0.0254 },
      { id: "ft", name: "Foot", symbol: "ft", factor: 0.3048 },
      { id: "yd", name: "Yard", symbol: "yd", factor: 0.9144 },
      { id: "mi", name: "Mile", symbol: "mi", factor: 1609.344 },
      { id: "nmi", name: "Nautical mile", symbol: "nmi", factor: 1852 },
    ],
  },
  {
    id: "mass",
    name: "Weight",
    units: [
      { id: "mg", name: "Milligram", symbol: "mg", factor: 1e-6 },
      { id: "g", name: "Gram", symbol: "g", factor: 0.001 },
      { id: "kg", name: "Kilogram", symbol: "kg", factor: 1 },
      { id: "t", name: "Tonne", symbol: "t", factor: 1000 },
      { id: "oz", name: "Ounce", symbol: "oz", factor: 0.028349523125 },
      { id: "lb", name: "Pound", symbol: "lb", factor: 0.45359237 },
      { id: "st", name: "Stone", symbol: "st", factor: 6.35029318 },
    ],
  },
  {
    id: "temperature",
    name: "Temperature",
    units: [
      { id: "c", name: "Celsius", symbol: "°C", toBase: (v) => v, fromBase: (v) => v },
      { id: "f", name: "Fahrenheit", symbol: "°F", toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: "k", name: "Kelvin", symbol: "K", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  {
    id: "volume",
    name: "Volume",
    units: [
      { id: "ml", name: "Millilitre", symbol: "ml", factor: 0.001 },
      { id: "l", name: "Litre", symbol: "l", factor: 1 },
      { id: "m3", name: "Cubic metre", symbol: "m³", factor: 1000 },
      { id: "tsp", name: "Teaspoon (US)", symbol: "tsp", factor: 0.00492892159375 },
      { id: "tbsp", name: "Tablespoon (US)", symbol: "tbsp", factor: 0.01478676478125 },
      { id: "cup", name: "Cup (US)", symbol: "cup", factor: 0.2365882365 },
      { id: "floz", name: "Fluid ounce (US)", symbol: "fl oz", factor: 0.0295735295625 },
      { id: "gal", name: "Gallon (US)", symbol: "gal", factor: 3.785411784 },
      { id: "galuk", name: "Gallon (UK)", symbol: "gal (UK)", factor: 4.54609 },
    ],
  },
  {
    id: "area",
    name: "Area",
    units: [
      { id: "cm2", name: "Square centimetre", symbol: "cm²", factor: 1e-4 },
      { id: "m2", name: "Square metre", symbol: "m²", factor: 1 },
      { id: "ha", name: "Hectare", symbol: "ha", factor: 10000 },
      { id: "km2", name: "Square kilometre", symbol: "km²", factor: 1e6 },
      { id: "ft2", name: "Square foot", symbol: "ft²", factor: 0.09290304 },
      { id: "ac", name: "Acre", symbol: "ac", factor: 4046.8564224 },
      { id: "perch", name: "Perch", symbol: "perch", factor: 25.29285264 },
      { id: "mi2", name: "Square mile", symbol: "mi²", factor: 2589988.110336 },
    ],
  },
  {
    id: "speed",
    name: "Speed",
    units: [
      { id: "mps", name: "Metres per second", symbol: "m/s", factor: 1 },
      { id: "kmh", name: "Kilometres per hour", symbol: "km/h", factor: 1 / 3.6 },
      { id: "mph", name: "Miles per hour", symbol: "mph", factor: 0.44704 },
      { id: "kn", name: "Knot", symbol: "kn", factor: 1852 / 3600 },
    ],
  },
  {
    id: "time",
    name: "Time",
    units: [
      { id: "s", name: "Second", symbol: "s", factor: 1 },
      { id: "min", name: "Minute", symbol: "min", factor: 60 },
      { id: "h", name: "Hour", symbol: "h", factor: 3600 },
      { id: "d", name: "Day", symbol: "d", factor: 86400 },
      { id: "wk", name: "Week", symbol: "wk", factor: 604800 },
      { id: "yr", name: "Year (365 days)", symbol: "yr", factor: 31536000 },
    ],
  },
  {
    id: "data",
    name: "Data",
    units: [
      { id: "b", name: "Byte", symbol: "B", factor: 1 },
      { id: "kb", name: "Kilobyte", symbol: "kB", factor: 1e3 },
      { id: "mb", name: "Megabyte", symbol: "MB", factor: 1e6 },
      { id: "gb", name: "Gigabyte", symbol: "GB", factor: 1e9 },
      { id: "tb", name: "Terabyte", symbol: "TB", factor: 1e12 },
      { id: "kib", name: "Kibibyte", symbol: "KiB", factor: 1024 },
      { id: "mib", name: "Mebibyte", symbol: "MiB", factor: 1024 ** 2 },
      { id: "gib", name: "Gibibyte", symbol: "GiB", factor: 1024 ** 3 },
      { id: "bit", name: "Bit", symbol: "bit", factor: 0.125 },
    ],
  },
  {
    id: "pressure",
    name: "Pressure",
    units: [
      { id: "pa", name: "Pascal", symbol: "Pa", factor: 1 },
      { id: "kpa", name: "Kilopascal", symbol: "kPa", factor: 1000 },
      { id: "bar", name: "Bar", symbol: "bar", factor: 100000 },
      { id: "psi", name: "Pound per square inch", symbol: "psi", factor: 6894.757293168 },
      { id: "atm", name: "Atmosphere", symbol: "atm", factor: 101325 },
    ],
  },
  {
    id: "energy",
    name: "Energy",
    units: [
      { id: "j", name: "Joule", symbol: "J", factor: 1 },
      { id: "kj", name: "Kilojoule", symbol: "kJ", factor: 1000 },
      { id: "cal", name: "Calorie", symbol: "cal", factor: 4.184 },
      { id: "kcal", name: "Kilocalorie", symbol: "kcal", factor: 4184 },
      { id: "wh", name: "Watt-hour", symbol: "Wh", factor: 3600 },
      { id: "kwh", name: "Kilowatt-hour", symbol: "kWh", factor: 3.6e6 },
    ],
  },
];

export function findQuantity(id: string): Quantity {
  const q = quantities.find((x) => x.id === id);
  if (!q) throw new Error("Unknown quantity: " + id);
  return q;
}

export function convert(value: number, quantityId: string, from: string, to: string): number {
  const q = findQuantity(quantityId);
  const a = q.units.find((u) => u.id === from);
  const b = q.units.find((u) => u.id === to);
  if (!a || !b) throw new Error("Unknown unit");
  const base = a.toBase ? a.toBase(value) : value * (a.factor as number);
  return b.fromBase ? b.fromBase(base) : base / (b.factor as number);
}

/** Round for display without trailing zeros or floating point noise. */
export function formatNumber(value: number, digits = 10): string {
  if (!Number.isFinite(value)) return "";
  if (value !== 0 && (Math.abs(value) >= 1e15 || Math.abs(value) < 1e-9)) return value.toExponential(6);
  return String(Number(value.toPrecision(digits)));
}
