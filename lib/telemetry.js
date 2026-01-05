/**
 * Telemetry data formatting and processing utilities
 */

// Color constants (RGBA hex format for Modue LEDs)
const COLORS = {
  OFF: '#1f1f1fFF',
  GREEN: '#00FF00FF',
  YELLOW: '#FFFF00FF',
  RED: '#FF0000FF',
  BLUE: '#0066FFFF',
  WHITE: '#FFFFFFFF',
  ORANGE: '#FF6600FF',
  PURPLE: '#9900FFFF',
  CYAN: '#00FFFFFF'
};

/**
 * Format lap time from seconds/milliseconds to mm:ss.xxx
 * @param {number} time - Time in seconds or TimeSpan ticks
 * @returns {string} Formatted time string
 */
function formatLapTime(time) {
  if (time == null || time <= 0) return '--:--.---';

  // Handle TimeSpan format (ticks) - 10,000,000 ticks per second
  if (time > 100000) {
    time = time / 10000000;
  }

  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60);
  const millis = Math.floor((time % 1) * 1000);

  return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
}

/**
 * Format delta time with + or - prefix
 * @param {number} delta - Delta in seconds
 * @returns {string} Formatted delta string
 */
function formatDelta(delta) {
  if (delta == null) return '-.---';

  // Handle TimeSpan format
  if (Math.abs(delta) > 100000) {
    delta = delta / 10000000;
  }

  const sign = delta >= 0 ? '+' : '-';
  const absValue = Math.abs(delta);
  const seconds = Math.floor(absValue);
  const millis = Math.floor((absValue % 1) * 1000);

  return `${sign}${seconds}.${millis.toString().padStart(3, '0')}`;
}

/**
 * Get color for delta display
 * @param {number} delta - Delta value
 * @returns {string} Hex color code
 */
function getDeltaColor(delta) {
  if (delta == null) return '#FFFFFFFF';
  if (delta < 0) return '#00FF00FF'; // Green - faster
  if (delta > 0) return '#FF0000FF'; // Red - slower
  return '#FFFFFFFF'; // White - even
}

/**
 * Format gear display
 * @param {string|number} gear - Gear value
 * @returns {string} Formatted gear
 */
function formatGear(gear) {
  if (gear == null) return '-';
  if (gear === 'R' || gear === -1) return 'R';
  if (gear === 'N' || gear === 0) return 'N';
  return gear.toString();
}

/**
 * Get color for tire temperature
 * @param {number} temp - Temperature in Celsius
 * @param {Object} options - Optional temp ranges
 * @returns {string} Hex color code
 */
function getTireTempColor(temp, options = {}) {
  const { cold = 60, optimal = 85, hot = 100 } = options;

  if (temp == null) return COLORS.OFF;
  if (temp < cold) return '#00AAFFFF'; // Blue - too cold
  if (temp < optimal) return COLORS.GREEN; // Green - warming up
  if (temp < hot) return COLORS.YELLOW; // Yellow - optimal range
  return COLORS.RED; // Red - too hot
}

/**
 * Get color for brake temperature
 * @param {number} temp - Temperature in Celsius
 * @returns {string} Hex color code
 */
function getBrakeTempColor(temp) {
  if (temp == null) return COLORS.OFF;
  if (temp < 200) return '#00AAFFFF'; // Cold
  if (temp < 400) return COLORS.GREEN; // Good
  if (temp < 600) return COLORS.YELLOW; // Warm
  if (temp < 800) return COLORS.ORANGE; // Hot
  return COLORS.RED; // Overheating
}

/**
 * Get color for tire wear percentage
 * @param {number} wear - Wear percentage (100 = new, 0 = worn)
 * @returns {string} Hex color code
 */
function getTireWearColor(wear) {
  if (wear == null) return COLORS.OFF;
  if (wear > 80) return COLORS.GREEN; // Good
  if (wear > 50) return COLORS.YELLOW; // Moderate
  if (wear > 25) return COLORS.ORANGE; // Worn
  return COLORS.RED; // Critical
}

/**
 * Calculate RPM LED colors for a given RPM value
 * @param {number} rpm - Current RPM
 * @param {number} maxRpm - Maximum RPM
 * @param {number} redlineRpm - Redline RPM
 * @param {number} ledCount - Number of LEDs in cluster
 * @param {boolean} flash - Whether to flash at redline
 * @returns {string[]} Array of LED colors
 */
function calculateRpmLeds(rpm, maxRpm, redlineRpm, ledCount, flash = false) {
  const colors = [];
  const effectiveMax = redlineRpm || maxRpm || 8000;
  const rpmPercent = Math.min((rpm || 0) / effectiveMax, 1);
  const litLeds = Math.floor(rpmPercent * ledCount);

  // Flash all LEDs at/above redline
  if (redlineRpm && rpm >= redlineRpm && flash) {
    const flashOn = (Date.now() % 200) < 100;
    return Array(ledCount).fill(flashOn ? COLORS.RED : COLORS.OFF);
  }

  for (let i = 0; i < ledCount; i++) {
    if (i >= litLeds) {
      colors.push(COLORS.OFF);
    } else {
      const ledPercent = i / ledCount;
      if (ledPercent < 0.6) {
        colors.push(COLORS.GREEN);
      } else if (ledPercent < 0.8) {
        colors.push(COLORS.YELLOW);
      } else {
        colors.push(COLORS.RED);
      }
    }
  }

  return colors;
}

/**
 * Calculate fuel laps remaining
 * @param {number} fuel - Current fuel amount
 * @param {number} fuelPerLap - Fuel consumption per lap
 * @returns {number} Estimated laps remaining
 */
function calculateFuelLaps(fuel, fuelPerLap) {
  if (!fuel || !fuelPerLap || fuelPerLap <= 0) return null;
  return fuel / fuelPerLap;
}

/**
 * Get color for fuel level based on laps remaining
 * @param {number} lapsRemaining - Estimated laps of fuel
 * @returns {string} Hex color code
 */
function getFuelColor(lapsRemaining) {
  if (lapsRemaining == null) return COLORS.WHITE;
  if (lapsRemaining <= 1) return COLORS.RED;
  if (lapsRemaining <= 3) return COLORS.ORANGE;
  if (lapsRemaining <= 5) return COLORS.YELLOW;
  return COLORS.GREEN;
}

/**
 * Get flag LED colors
 * @param {Object} flags - Flag states { yellow, blue, white, green, checkered }
 * @returns {string[]} Array of 3 LED colors [yellow, blue, white/green/checkered]
 */
function getFlagLeds(flags = {}) {
  return [
    flags.yellow ? COLORS.YELLOW : COLORS.OFF,
    flags.blue ? COLORS.BLUE : COLORS.OFF,
    flags.white ? COLORS.WHITE :
    flags.green ? COLORS.GREEN :
    flags.checkered ? COLORS.WHITE : COLORS.OFF
  ];
}

/**
 * Clamp a value between min and max
 * @param {number} value - Value to clamp
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Clamped value
 */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Map a value from one range to another
 * @param {number} value - Input value
 * @param {number} inMin - Input range min
 * @param {number} inMax - Input range max
 * @param {number} outMin - Output range min
 * @param {number} outMax - Output range max
 * @returns {number} Mapped value
 */
function mapRange(value, inMin, inMax, outMin, outMax) {
  return ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
}

/**
 * Throttle function calls
 * @param {Function} fn - Function to throttle
 * @param {number} delay - Throttle delay in ms
 * @returns {Function} Throttled function
 */
function throttle(fn, delay) {
  let lastCall = 0;
  return function (...args) {
    const now = Date.now();
    if (now - lastCall >= delay) {
      lastCall = now;
      return fn.apply(this, args);
    }
  };
}

module.exports = {
  COLORS,
  formatLapTime,
  formatDelta,
  getDeltaColor,
  formatGear,
  getTireTempColor,
  getBrakeTempColor,
  getTireWearColor,
  calculateRpmLeds,
  calculateFuelLaps,
  getFuelColor,
  getFlagLeds,
  clamp,
  mapRange,
  throttle
};
