const { SimHubClient, PROPERTIES } = require('./lib/simhub-client');
const {
  COLORS,
  formatLapTime,
  formatDelta,
  getDeltaColor,
  formatGear,
  getTireTempColor,
  getBrakeTempColor,
  getTireWearColor,
  calculateRpmLeds,
  getFuelColor,
  getFlagLeds,
  throttle
} = require('./lib/telemetry');

/**
 * SimHub Integration Plugin for Modue
 * Displays racing telemetry and provides car controls
 */
const simhubPlugin = (configuration, storage, log) => {
  // Shared state
  let simhub = null;
  const instances = {
    displays: {},
    leds: {},
    keys: {}
  };

  // Update interval for displays (throttled to reduce load)
  let updateInterval = null;
  const UPDATE_RATE = 33; // ~30fps

  /**
   * Initialize SimHub connection
   */
  function initializeSimHub(config) {
    if (simhub) {
      simhub.disconnect();
    }

    simhub = new SimHubClient({
      host: config.host || '127.0.0.1',
      port: config.port || 18082,
      autoReconnect: true,
      reconnectInterval: 5000
    });

    simhub.on('connected', () => {
      log.info('Connected to SimHub');
      updateConnectionStatus(true);
    });

    simhub.on('disconnected', () => {
      log.info('Disconnected from SimHub');
      updateConnectionStatus(false);
    });

    simhub.on('error', (err) => {
      log.error('SimHub connection error:', err.message);
    });

    simhub.on('reconnecting', () => {
      log.info('Reconnecting to SimHub...');
    });

    // Subscribe to all needed properties
    simhub.subscribeMany(Object.values(PROPERTIES));

    // Start update loop
    if (updateInterval) clearInterval(updateInterval);
    updateInterval = setInterval(updateDisplays, UPDATE_RATE);

    simhub.connect();
  }

  /**
   * Update connection status display
   */
  function updateConnectionStatus(connected) {
    // Update any status indicators
  }

  /**
   * Update all display widgets with current telemetry
   */
  const updateDisplays = throttle(() => {
    if (!simhub) return;

    const data = simhub.getAll();

    // Update main dashboard
    if (instances.displays.mainDashboard) {
      updateMainDashboard(instances.displays.mainDashboard, data);
    }

    // Update timing display
    if (instances.displays.timing) {
      updateTimingDisplay(instances.displays.timing, data);
    }

    // Update fuel display
    if (instances.displays.fuel) {
      updateFuelDisplay(instances.displays.fuel, data);
    }

    // Update tire temps
    if (instances.displays.tireTemps) {
      updateTireTempsDisplay(instances.displays.tireTemps, data);
    }

    // Update RPM LEDs
    if (instances.leds.rpm) {
      updateRpmLeds(instances.leds.rpm, data);
    }

    // Update tire wear LEDs
    if (instances.leds.tireWear) {
      updateTireWearLeds(instances.leds.tireWear, data);
    }

    // Update flag LEDs
    if (instances.leds.flags) {
      updateFlagLeds(instances.leds.flags, data);
    }
  }, UPDATE_RATE);

  // ============================================================
  // DISPLAY WIDGET UPDATERS
  // ============================================================

  function updateMainDashboard(instance, data) {
    const speed = Math.round(data[PROPERTIES.SPEED_KMH] || 0);
    const gear = formatGear(data[PROPERTIES.GEAR]);
    const delta = data[PROPERTIES.DELTA_TO_BEST];
    const deltaText = formatDelta(delta);
    const deltaColor = getDeltaColor(delta);

    // Update display elements
    try {
      instance.speed?.setText(`${speed}`);
      instance.gear?.setText(gear);
      instance.delta?.setText(deltaText);
      instance.delta?.setColor(deltaColor);
    } catch (e) {
      // Display may not be fully initialized
    }
  }

  function updateTimingDisplay(instance, data) {
    const currentLap = formatLapTime(data[PROPERTIES.CURRENT_LAP_TIME]);
    const bestLap = formatLapTime(data[PROPERTIES.BEST_LAP_TIME]);
    const position = data[PROPERTIES.POSITION] || '-';
    const totalCars = data[PROPERTIES.TOTAL_CARS] || '-';

    try {
      instance.currentLap?.setText(currentLap);
      instance.bestLap?.setText(bestLap);
      instance.position?.setText(`P${position}/${totalCars}`);
    } catch (e) {}
  }

  function updateFuelDisplay(instance, data) {
    const fuel = data[PROPERTIES.FUEL] || 0;
    const fuelPercent = data[PROPERTIES.FUEL_PERCENT] || 0;
    const remainingLaps = data[PROPERTIES.FUEL_REMAINING_LAPS];
    const fuelColor = getFuelColor(remainingLaps);

    try {
      instance.fuel?.setText(`${fuel.toFixed(1)}L`);
      instance.laps?.setText(remainingLaps ? `${remainingLaps.toFixed(1)} laps` : '--');
      instance.laps?.setColor(fuelColor);
    } catch (e) {}
  }

  function updateTireTempsDisplay(instance, data) {
    const temps = {
      fl: data[PROPERTIES.TIRE_TEMP_FL],
      fr: data[PROPERTIES.TIRE_TEMP_FR],
      rl: data[PROPERTIES.TIRE_TEMP_RL],
      rr: data[PROPERTIES.TIRE_TEMP_RR]
    };

    try {
      for (const [key, temp] of Object.entries(temps)) {
        const color = getTireTempColor(temp);
        instance[key]?.setText(temp ? `${Math.round(temp)}` : '--');
        instance[key]?.setBackgroundColor(color);
      }
    } catch (e) {}
  }

  // ============================================================
  // LED UPDATERS
  // ============================================================

  function updateRpmLeds(instance, data) {
    const rpm = data[PROPERTIES.RPM] || 0;
    const maxRpm = data[PROPERTIES.MAX_RPM] || 8000;
    const redlineRpm = data[PROPERTIES.REDLINE_RPM] || maxRpm * 0.9;

    const colors = calculateRpmLeds(rpm, maxRpm, redlineRpm, instance.numberOfLeds, true);
    instance.set(colors);
  }

  function updateTireWearLeds(instance, data) {
    const wear = [
      data[PROPERTIES.TIRE_WEAR_FL],
      data[PROPERTIES.TIRE_WEAR_FR],
      data[PROPERTIES.TIRE_WEAR_RL],
      data[PROPERTIES.TIRE_WEAR_RR]
    ];

    const colors = wear.map(w => getTireWearColor(w));
    instance.set(colors);
  }

  function updateFlagLeds(instance, data) {
    const flags = {
      yellow: data[PROPERTIES.FLAG_YELLOW],
      blue: data[PROPERTIES.FLAG_BLUE],
      white: data[PROPERTIES.FLAG_WHITE],
      green: data[PROPERTIES.FLAG_GREEN],
      checkered: data[PROPERTIES.FLAG_CHECKERED]
    };

    const colors = getFlagLeds(flags);
    instance.set(colors);
  }

  // ============================================================
  // CONFIGURATION UI
  // ============================================================

  configuration
    .useConfiguration()
    .addInput(
      {
        key: 'host',
        name: 'SimHub Host',
        description: 'SimHubPropertyServer IP address (usually 127.0.0.1)'
      },
      'string'
    )
    .addInput(
      {
        key: 'port',
        name: 'SimHub Port',
        description: 'SimHubPropertyServer port (default: 18082)'
      },
      'number',
      { min: 1, max: 65535 }
    )
    .addDropdown({
      key: 'speedUnit',
      name: 'Speed Unit',
      description: 'Display speed in km/h or mph',
      source: () => [
        { label: 'km/h', value: 'kmh' },
        { label: 'mph', value: 'mph' }
      ]
    })
    .addInput(
      {
        key: 'shiftPoint',
        name: 'Shift Light RPM %',
        description: 'RPM percentage at which shift light flashes (0-100)'
      },
      'number',
      { min: 50, max: 100 }
    )
    .addButton({
      key: 'connectBtn',
      name: 'Connect',
      description: 'Connect to SimHub',
      renderer: () => simhub?.connected ? 'Connected' : 'Connect',
      handler: async () => {
        const config = {
          host: storage.get('host') || '127.0.0.1',
          port: storage.get('port') || 18082
        };
        initializeSimHub(config);
      }
    });

  // ============================================================
  // MAIN DASHBOARD DISPLAY (2x2)
  // ============================================================

  configuration
    .registerDisplay({ name: 'SimHub - Dashboard' })
    .setSize(2, 2)
    .registerOnInitializeHandler((instance) => {
      instances.displays.mainDashboard = instance;
      log.info('Main dashboard initialized');
    })
    .registerOnDeactivateHandler(() => {
      instances.displays.mainDashboard = null;
    })
    .addLayer((layer) =>
      layer
        .setMargin(4, 4, 4, 4)
        .setBorderRadius(8, 8, 8, 8)
        .setBackgroundColor('#1a1a1a')
        // Top row: Speed + Gear
        .addRow((row) =>
          row
            .setSize(112, 56)
            // Speed
            .addColumn((col) =>
              col
                .setSize(70, 56)
                .addDisplayText('speed', (text) =>
                  text
                    .setMargin('auto', 'auto', 'auto', 'auto')
                    .setFontSize(36)
                    .setFontWeight('bold')
                    .setColor('#FFFFFF')
                    .setText('---')
                )
            )
            // Gear
            .addColumn((col) =>
              col
                .setSize(42, 56)
                .setBackgroundColor('#333333')
                .setBorderRadius(4, 4, 4, 4)
                .addDisplayText('gear', (text) =>
                  text
                    .setMargin('auto', 'auto', 'auto', 'auto')
                    .setFontSize(42)
                    .setFontWeight('bold')
                    .setColor('#00FF00')
                    .setText('-')
                )
            )
        )
        // Bottom row: Delta
        .addRow((row) =>
          row
            .setSize(112, 40)
            .setBackgroundColor('#262626')
            .addDisplayText('delta', (text) =>
              text
                .setMargin('auto', 'auto', 'auto', 'auto')
                .setFontSize(28)
                .setFontWeight('bold')
                .setColor('#FFFFFF')
                .setText('-.---')
            )
        )
    );

  // ============================================================
  // TIMING DISPLAY (2x1)
  // ============================================================

  configuration
    .registerDisplay({ name: 'SimHub - Timing' })
    .setSize(2, 1)
    .registerOnInitializeHandler((instance) => {
      instances.displays.timing = instance;
    })
    .registerOnDeactivateHandler(() => {
      instances.displays.timing = null;
    })
    .addLayer((layer) =>
      layer
        .setMargin(2, 2, 2, 2)
        .setBackgroundColor('#1a1a1a')
        .addRow((row) =>
          row
            .setSize(116, 52)
            // Current lap
            .addColumn((col) =>
              col
                .setSize(50, 52)
                .addDisplayText('label1', (text) =>
                  text.setFontSize(10).setColor('#888888').setText('CURRENT')
                )
                .addDisplayText('currentLap', (text) =>
                  text.setFontSize(16).setColor('#FFFFFF').setText('--:--.---')
                )
            )
            // Best lap
            .addColumn((col) =>
              col
                .setSize(50, 52)
                .addDisplayText('label2', (text) =>
                  text.setFontSize(10).setColor('#888888').setText('BEST')
                )
                .addDisplayText('bestLap', (text) =>
                  text.setFontSize(16).setColor('#00FF00').setText('--:--.---')
                )
            )
            // Position
            .addColumn((col) =>
              col
                .setSize(36, 52)
                .setBackgroundColor('#333333')
                .addDisplayText('position', (text) =>
                  text
                    .setMargin('auto', 'auto', 'auto', 'auto')
                    .setFontSize(18)
                    .setFontWeight('bold')
                    .setColor('#FFFF00')
                    .setText('P-/-')
                )
            )
        )
    );

  // ============================================================
  // FUEL DISPLAY (1x1)
  // ============================================================

  configuration
    .registerDisplay({ name: 'SimHub - Fuel' })
    .setSize(1, 1)
    .registerOnInitializeHandler((instance) => {
      instances.displays.fuel = instance;
    })
    .registerOnDeactivateHandler(() => {
      instances.displays.fuel = null;
    })
    .addLayer((layer) =>
      layer
        .setMargin(2, 2, 2, 2)
        .setBackgroundColor('#1a1a1a')
        .addColumn((col) =>
          col
            .setSize(54, 54)
            .addDisplayText('fuelIcon', (text) =>
              text.setFontSize(16).setColor('#FF6600').setText('local_gas_station').setIsIcon(true)
            )
            .addDisplayText('fuel', (text) =>
              text.setFontSize(14).setFontWeight('bold').setColor('#FFFFFF').setText('--L')
            )
            .addDisplayText('laps', (text) =>
              text.setFontSize(12).setColor('#888888').setText('-- laps')
            )
        )
    );

  // ============================================================
  // TIRE TEMPS DISPLAY (2x1)
  // ============================================================

  configuration
    .registerDisplay({ name: 'SimHub - Tire Temps' })
    .setSize(2, 1)
    .registerOnInitializeHandler((instance) => {
      instances.displays.tireTemps = instance;
    })
    .registerOnDeactivateHandler(() => {
      instances.displays.tireTemps = null;
    })
    .addLayer((layer) =>
      layer
        .setMargin(2, 2, 2, 2)
        .setBackgroundColor('#1a1a1a')
        // Front tires
        .addRow((row) =>
          row
            .setSize(116, 26)
            .addColumn((col) =>
              col
                .setSize(56, 26)
                .setBorderRadius(4, 4, 4, 4)
                .setBackgroundColor('#333333')
                .addDisplayText('fl', (text) =>
                  text.setFontSize(14).setFontWeight('bold').setColor('#FFFFFF').setText('--')
                )
            )
            .addColumn((col) =>
              col
                .setSize(56, 26)
                .setBorderRadius(4, 4, 4, 4)
                .setBackgroundColor('#333333')
                .addDisplayText('fr', (text) =>
                  text.setFontSize(14).setFontWeight('bold').setColor('#FFFFFF').setText('--')
                )
            )
        )
        // Rear tires
        .addRow((row) =>
          row
            .setSize(116, 26)
            .addColumn((col) =>
              col
                .setSize(56, 26)
                .setBorderRadius(4, 4, 4, 4)
                .setBackgroundColor('#333333')
                .addDisplayText('rl', (text) =>
                  text.setFontSize(14).setFontWeight('bold').setColor('#FFFFFF').setText('--')
                )
            )
            .addColumn((col) =>
              col
                .setSize(56, 26)
                .setBorderRadius(4, 4, 4, 4)
                .setBackgroundColor('#333333')
                .addDisplayText('rr', (text) =>
                  text.setFontSize(14).setFontWeight('bold').setColor('#FFFFFF').setText('--')
                )
            )
        )
    );

  // ============================================================
  // RPM LED CLUSTER
  // ============================================================

  configuration
    .registerLedCluster({ name: 'SimHub - RPM Bar' })
    .registerOnInitializeHandler((instance) => {
      instances.leds.rpm = instance;
      // Initialize with all LEDs off
      const colors = Array(instance.numberOfLeds).fill(COLORS.OFF);
      instance.set(colors);
      log.info(`RPM LED cluster initialized with ${instance.numberOfLeds} LEDs`);
    })
    .registerOnDeactivateHandler(() => {
      instances.leds.rpm = null;
    });

  // ============================================================
  // TIRE WEAR LED CLUSTER (4 LEDs)
  // ============================================================

  configuration
    .registerLedCluster({ name: 'SimHub - Tire Wear' })
    .registerOnInitializeHandler((instance) => {
      instances.leds.tireWear = instance;
      instance.set([COLORS.OFF, COLORS.OFF, COLORS.OFF, COLORS.OFF]);
    })
    .registerOnDeactivateHandler(() => {
      instances.leds.tireWear = null;
    });

  // ============================================================
  // FLAG LED CLUSTER (3 LEDs: Yellow, Blue, White/Green)
  // ============================================================

  configuration
    .registerLedCluster({ name: 'SimHub - Flags' })
    .registerOnInitializeHandler((instance) => {
      instances.leds.flags = instance;
      instance.set([COLORS.OFF, COLORS.OFF, COLORS.OFF]);
    })
    .registerOnDeactivateHandler(() => {
      instances.leds.flags = null;
    });

  // ============================================================
  // CONTROL KEYS
  // ============================================================

  // Helper to create keystroke config
  const createKeyConfig = (key, name, defaultKeystroke) => {
    configuration.addInput(
      {
        key: `key_${key}`,
        name: `${name} Keystroke`,
        description: `Keystroke to send for ${name}`
      },
      'keystroke'
    );
  };

  // Pit Request
  configuration
    .registerKey({ name: 'SimHub - Pit Request' })
    .addInput(
      { key: 'keystroke', name: 'Pit Request Key', description: 'Key to toggle pit request' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('Pit request key pressed');
      }
    });

  // Headlights
  configuration
    .registerKey({ name: 'SimHub - Lights' })
    .addInput(
      { key: 'keystroke', name: 'Lights Key', description: 'Key to cycle headlights' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('Lights key pressed');
      }
    });

  // Flash Lights
  configuration
    .registerKey({ name: 'SimHub - Flash Lights' })
    .addInput(
      { key: 'keystroke', name: 'Flash Key', description: 'Key to flash headlights' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
      }
    })
    .registerOnKeyUpHandler((instance) => {
      // Could release the key here for "hold to flash"
    });

  // Wipers
  configuration
    .registerKey({ name: 'SimHub - Wipers' })
    .addInput(
      { key: 'keystroke', name: 'Wipers Key', description: 'Key to toggle wipers' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('Wipers key pressed');
      }
    });

  // Ignition
  configuration
    .registerKey({ name: 'SimHub - Ignition' })
    .addInput(
      { key: 'keystroke', name: 'Ignition Key', description: 'Key to start/stop engine' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('Ignition key pressed');
      }
    });

  // TC+
  configuration
    .registerKey({ name: 'SimHub - TC+' })
    .addInput(
      { key: 'keystroke', name: 'TC+ Key', description: 'Key to increase traction control' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('TC+ pressed');
      }
    });

  // TC-
  configuration
    .registerKey({ name: 'SimHub - TC-' })
    .addInput(
      { key: 'keystroke', name: 'TC- Key', description: 'Key to decrease traction control' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('TC- pressed');
      }
    });

  // ABS+
  configuration
    .registerKey({ name: 'SimHub - ABS+' })
    .addInput(
      { key: 'keystroke', name: 'ABS+ Key', description: 'Key to increase ABS' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('ABS+ pressed');
      }
    });

  // ABS-
  configuration
    .registerKey({ name: 'SimHub - ABS-' })
    .addInput(
      { key: 'keystroke', name: 'ABS- Key', description: 'Key to decrease ABS' },
      'keystroke'
    )
    .registerOnKeyDownHandler((instance) => {
      const keystroke = instance.configuration.keystroke;
      if (keystroke) {
        instance.pressKeystrokes([keystroke]);
        log.info('ABS- pressed');
      }
    });

  // ============================================================
  // KNOBS
  // ============================================================

  // Brake Bias Knob
  configuration
    .registerKnob({ name: 'SimHub - Brake Bias' })
    .addInput(
      { key: 'keystrokeUp', name: 'Bias Forward Key', description: 'Key to move brake bias forward' },
      'keystroke'
    )
    .addInput(
      { key: 'keystrokeDown', name: 'Bias Rear Key', description: 'Key to move brake bias rearward' },
      'keystroke'
    )
    .registerOnChangeHandler((value, instance) => {
      const keystrokeUp = instance.configuration.keystrokeUp;
      const keystrokeDown = instance.configuration.keystrokeDown;

      if (value > 0 && keystrokeUp) {
        instance.pressKeystrokes([keystrokeUp]);
        log.info('Brake bias forward');
      } else if (value < 0 && keystrokeDown) {
        instance.pressKeystrokes([keystrokeDown]);
        log.info('Brake bias rearward');
      }
    });

  // TC Knob
  configuration
    .registerKnob({ name: 'SimHub - TC Adjust' })
    .addInput(
      { key: 'keystrokeUp', name: 'TC+ Key', description: 'Key to increase TC' },
      'keystroke'
    )
    .addInput(
      { key: 'keystrokeDown', name: 'TC- Key', description: 'Key to decrease TC' },
      'keystroke'
    )
    .registerOnChangeHandler((value, instance) => {
      const keystrokeUp = instance.configuration.keystrokeUp;
      const keystrokeDown = instance.configuration.keystrokeDown;

      if (value > 0 && keystrokeUp) {
        instance.pressKeystrokes([keystrokeUp]);
      } else if (value < 0 && keystrokeDown) {
        instance.pressKeystrokes([keystrokeDown]);
      }
    });

  // ABS Knob
  configuration
    .registerKnob({ name: 'SimHub - ABS Adjust' })
    .addInput(
      { key: 'keystrokeUp', name: 'ABS+ Key', description: 'Key to increase ABS' },
      'keystroke'
    )
    .addInput(
      { key: 'keystrokeDown', name: 'ABS- Key', description: 'Key to decrease ABS' },
      'keystroke'
    )
    .registerOnChangeHandler((value, instance) => {
      const keystrokeUp = instance.configuration.keystrokeUp;
      const keystrokeDown = instance.configuration.keystrokeDown;

      if (value > 0 && keystrokeUp) {
        instance.pressKeystrokes([keystrokeUp]);
      } else if (value < 0 && keystrokeDown) {
        instance.pressKeystrokes([keystrokeDown]);
      }
    });

  // ============================================================
  // CLEANUP
  // ============================================================

  // Note: Modue doesn't have a global cleanup hook, but widgets have deactivate handlers
  // The SimHub client will auto-reconnect if connection is lost
};

module.exports = simhubPlugin;
