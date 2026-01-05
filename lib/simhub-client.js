const net = require('net');
const EventEmitter = require('events');

/**
 * SimHub Property Server TCP Client
 * Connects to SimHubPropertyServer plugin to receive telemetry data
 *
 * Protocol:
 * - Send: "subscribe PropertyName\n" to subscribe
 * - Send: "unsubscribe PropertyName\n" to unsubscribe
 * - Receive: "PropertyName=Value\n" on property changes
 */
class SimHubClient extends EventEmitter {
  constructor(options = {}) {
    super();

    this.host = options.host || '127.0.0.1';
    this.port = options.port || 18082;
    this.reconnectInterval = options.reconnectInterval || 5000;
    this.autoReconnect = options.autoReconnect !== false;

    this.client = null;
    this.connected = false;
    this.subscriptions = new Set();
    this.properties = {};
    this.buffer = '';
    this.reconnectTimer = null;
  }

  /**
   * Connect to SimHubPropertyServer
   */
  connect() {
    if (this.client) {
      this.client.destroy();
    }

    this.client = new net.Socket();

    this.client.on('connect', () => {
      this.connected = true;
      this.emit('connected');

      // Resubscribe to all properties after reconnect
      for (const prop of this.subscriptions) {
        this._sendSubscribe(prop);
      }
    });

    this.client.on('data', (data) => {
      this._handleData(data.toString());
    });

    this.client.on('close', () => {
      const wasConnected = this.connected;
      this.connected = false;

      if (wasConnected) {
        this.emit('disconnected');
      }

      if (this.autoReconnect) {
        this._scheduleReconnect();
      }
    });

    this.client.on('error', (err) => {
      this.emit('error', err);
    });

    this.client.connect(this.port, this.host);
  }

  /**
   * Disconnect from server
   */
  disconnect() {
    this.autoReconnect = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.client) {
      this.client.destroy();
      this.client = null;
    }

    this.connected = false;
  }

  /**
   * Subscribe to a SimHub property
   * @param {string} propertyName - Full property path (e.g., 'DataCorePlugin.GameData.NewData.SpeedKmh')
   */
  subscribe(propertyName) {
    this.subscriptions.add(propertyName);

    if (this.connected) {
      this._sendSubscribe(propertyName);
    }
  }

  /**
   * Subscribe to multiple properties at once
   * @param {string[]} propertyNames - Array of property paths
   */
  subscribeMany(propertyNames) {
    for (const prop of propertyNames) {
      this.subscribe(prop);
    }
  }

  /**
   * Unsubscribe from a property
   * @param {string} propertyName - Property to unsubscribe from
   */
  unsubscribe(propertyName) {
    this.subscriptions.delete(propertyName);

    if (this.connected) {
      this.client.write(`unsubscribe ${propertyName}\n`);
    }
  }

  /**
   * Get current value of a property
   * @param {string} propertyName - Property path
   * @returns {any} Current value or undefined
   */
  get(propertyName) {
    return this.properties[propertyName];
  }

  /**
   * Get all current property values
   * @returns {Object} All properties
   */
  getAll() {
    return { ...this.properties };
  }

  // Private methods

  _sendSubscribe(propertyName) {
    this.client.write(`subscribe ${propertyName}\n`);
  }

  _handleData(data) {
    this.buffer += data;

    // Process complete lines
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop(); // Keep incomplete line in buffer

    for (const line of lines) {
      if (!line.trim()) continue;

      const eqIndex = line.indexOf('=');
      if (eqIndex === -1) continue;

      const propertyName = line.substring(0, eqIndex);
      const rawValue = line.substring(eqIndex + 1);
      const value = this._parseValue(rawValue);

      const oldValue = this.properties[propertyName];
      this.properties[propertyName] = value;

      // Emit property-specific event
      this.emit(`property:${propertyName}`, value, oldValue);

      // Emit generic update event
      this.emit('property', propertyName, value, oldValue);
    }
  }

  _parseValue(rawValue) {
    // Try to parse as number
    if (/^-?\d+(\.\d+)?$/.test(rawValue)) {
      return parseFloat(rawValue);
    }

    // Boolean
    if (rawValue === 'True' || rawValue === 'true') return true;
    if (rawValue === 'False' || rawValue === 'false') return false;

    // Null
    if (rawValue === 'null' || rawValue === '') return null;

    // Return as string
    return rawValue;
  }

  _scheduleReconnect() {
    if (this.reconnectTimer) return;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.emit('reconnecting');
      this.connect();
    }, this.reconnectInterval);
  }
}

// Common SimHub property paths
const PROPERTIES = {
  // Speed & RPM
  SPEED_KMH: 'DataCorePlugin.GameData.NewData.SpeedKmh',
  SPEED_MPH: 'DataCorePlugin.GameData.NewData.SpeedMph',
  RPM: 'DataCorePlugin.GameData.NewData.Rpms',
  MAX_RPM: 'DataCorePlugin.GameData.NewData.MaxRpm',
  REDLINE_RPM: 'DataCorePlugin.GameData.NewData.RedLineRpm',

  // Gear & Inputs
  GEAR: 'DataCorePlugin.GameData.NewData.Gear',
  THROTTLE: 'DataCorePlugin.GameData.NewData.Throttle',
  BRAKE: 'DataCorePlugin.GameData.NewData.Brake',
  CLUTCH: 'DataCorePlugin.GameData.NewData.Clutch',

  // Timing
  CURRENT_LAP_TIME: 'DataCorePlugin.GameData.NewData.CurrentLapTime',
  LAST_LAP_TIME: 'DataCorePlugin.GameData.NewData.LastLapTime',
  BEST_LAP_TIME: 'DataCorePlugin.GameData.NewData.BestLapTime',
  DELTA_TO_BEST: 'DataCorePlugin.GameData.NewData.DeltaToBestLap',
  DELTA_TO_SESSION_BEST: 'DataCorePlugin.GameData.NewData.DeltaToSessionBest',

  // Position & Laps
  POSITION: 'DataCorePlugin.GameData.NewData.Position',
  TOTAL_CARS: 'DataCorePlugin.GameData.NewData.OpponentsCount',
  CURRENT_LAP: 'DataCorePlugin.GameData.NewData.CurrentLap',
  TOTAL_LAPS: 'DataCorePlugin.GameData.NewData.TotalLaps',

  // Fuel
  FUEL: 'DataCorePlugin.GameData.NewData.Fuel',
  FUEL_PERCENT: 'DataCorePlugin.GameData.NewData.FuelPercent',
  FUEL_PER_LAP: 'DataCorePlugin.GameData.NewData.FuelPerLap',
  FUEL_REMAINING_LAPS: 'DataCorePlugin.GameData.NewData.RemainingFuelLaps',

  // Tire Temps
  TIRE_TEMP_FL: 'DataCorePlugin.GameData.NewData.TyreTempFrontLeft',
  TIRE_TEMP_FR: 'DataCorePlugin.GameData.NewData.TyreTempFrontRight',
  TIRE_TEMP_RL: 'DataCorePlugin.GameData.NewData.TyreTempRearLeft',
  TIRE_TEMP_RR: 'DataCorePlugin.GameData.NewData.TyreTempRearRight',

  // Tire Wear
  TIRE_WEAR_FL: 'DataCorePlugin.GameData.NewData.TyreWearFrontLeft',
  TIRE_WEAR_FR: 'DataCorePlugin.GameData.NewData.TyreWearFrontRight',
  TIRE_WEAR_RL: 'DataCorePlugin.GameData.NewData.TyreWearRearLeft',
  TIRE_WEAR_RR: 'DataCorePlugin.GameData.NewData.TyreWearRearRight',

  // Brake Temps
  BRAKE_TEMP_FL: 'DataCorePlugin.GameData.NewData.BrakeTempFrontLeft',
  BRAKE_TEMP_FR: 'DataCorePlugin.GameData.NewData.BrakeTempFrontRight',
  BRAKE_TEMP_RL: 'DataCorePlugin.GameData.NewData.BrakeTempRearLeft',
  BRAKE_TEMP_RR: 'DataCorePlugin.GameData.NewData.BrakeTempRearRight',

  // Car Settings
  TC_LEVEL: 'DataCorePlugin.GameData.NewData.TCLevel',
  ABS_LEVEL: 'DataCorePlugin.GameData.NewData.ABSLevel',
  BRAKE_BIAS: 'DataCorePlugin.GameData.NewData.BrakeBias',

  // Flags
  FLAG_YELLOW: 'DataCorePlugin.GameData.NewData.Flag_Yellow',
  FLAG_BLUE: 'DataCorePlugin.GameData.NewData.Flag_Blue',
  FLAG_WHITE: 'DataCorePlugin.GameData.NewData.Flag_White',
  FLAG_GREEN: 'DataCorePlugin.GameData.NewData.Flag_Green',
  FLAG_CHECKERED: 'DataCorePlugin.GameData.NewData.Flag_Checkered',

  // Pit
  IS_IN_PIT: 'DataCorePlugin.GameData.NewData.IsInPit',
  IS_IN_PIT_LANE: 'DataCorePlugin.GameData.NewData.IsInPitLane',
  PIT_LIMITER_ON: 'DataCorePlugin.GameData.NewData.PitLimiterOn',

  // Lights & Status
  LIGHTS_ON: 'DataCorePlugin.GameData.NewData.Lights',
  ENGINE_RUNNING: 'DataCorePlugin.GameData.NewData.EngineStarted',

  // Game Info
  GAME_NAME: 'DataCorePlugin.GameData.NewData.GameName',
  GAME_RUNNING: 'DataCorePlugin.GameData.NewData.GameRunning',
  CAR_MODEL: 'DataCorePlugin.GameData.NewData.CarModel',
  TRACK_NAME: 'DataCorePlugin.GameData.NewData.TrackName'
};

module.exports = { SimHubClient, PROPERTIES };
