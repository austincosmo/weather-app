export type TemperatureUnit = 'celsius' | 'fahrenheit';

// Convert a Celsius temperature to the requested unit. Returns null (not 32F)
// when the input is null, so imperial exports never fabricate a freezing value
// from missing data (B2-02).
export const convertTemp = (c: number | null, unit: TemperatureUnit): number | null => {
  if (c === null || c === undefined) return null;
  return unit === 'fahrenheit' ? c * 9 / 5 + 32 : c;
};

// Convert a km/h wind speed to the requested unit. Returns null when the input
// is null.
export const convertWind = (kmh: number | null, unit: TemperatureUnit): number | null => {
  if (kmh === null || kmh === undefined) return null;
  return unit === 'fahrenheit' ? kmh * 0.621371 : kmh;
};

export const unitSymbol = (unit: TemperatureUnit): 'C' | 'F' => (unit === 'fahrenheit' ? 'F' : 'C');
