# Modue SimHub Plugin

A Modue plugin that displays live racing telemetry from SimHub and provides physical controls for car functions.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-Windows-lightgrey.svg)

## Features

- **Real-time telemetry displays** - Speed, gear, lap times, delta, fuel, tire temps
- **LED indicators** - RPM bar with shift light, tire wear, race flags
- **Physical controls** - Buttons and knobs for pit request, lights, TC, ABS, brake bias
- **Multi-sim support** - Works with any sim that SimHub supports (ACC, iRacing, rFactor 2, etc.)
- **Configurable keybindings** - Map each control to your in-game bindings

## Requirements

- [SimHub](https://www.simhubdash.com/) (free)
- [SimHubPropertyServer](https://github.com/pre-martin/SimHubPropertyServer) plugin for SimHub
- Modue device and app

## Installation

### 1. Install SimHubPropertyServer

1. Download the latest release from [SimHubPropertyServer releases](https://github.com/pre-martin/SimHubPropertyServer/releases)
2. Extract the `.dll` file to your SimHub installation folder (usually `C:\Program Files (x86)\SimHub`)
3. Restart SimHub
4. The property server will start automatically on port `18082`

### 2. Install the Modue Plugin

1. Copy the `modue-simhub` folder to your Modue plugins directory
2. Restart the Modue app
3. The SimHub widgets will appear in your widget library

## Configuration

### Connection Settings

In the Modue app, configure the SimHub connection:

| Setting | Default | Description |
|---------|---------|-------------|
| **SimHub Host** | `127.0.0.1` | IP address of the SimHub PC |
| **SimHub Port** | `18082` | SimHubPropertyServer port |
| **Speed Unit** | `km/h` | Display speed in km/h or mph |

### Keybindings

Each control widget has configurable keybindings. Set these to match your in-game control bindings:

| Control | Description |
|---------|-------------|
| Pit Request | Toggle pit request |
| Lights | Cycle headlights (off/low/high) |
| Flash Lights | Flash headlights |
| Wipers | Toggle windshield wipers |
| Ignition | Start/stop engine |
| TC+/- | Adjust traction control |
| ABS+/- | Adjust ABS |
| Brake Bias | Adjust brake bias (knob) |

## Widgets Reference

### Display Widgets

#### Dashboard (2x2)
The main telemetry display showing:
- **Speed** - Current speed in large text
- **Gear** - Current gear with color coding (green)
- **Delta** - Time delta to your best lap (green = faster, red = slower)

#### Timing (2x1)
Lap timing information:
- **Current** - Current lap time
- **Best** - Session best lap time
- **Position** - Race position (P1/20)

#### Fuel (1x1)
Fuel status:
- **Fuel level** - Current fuel in liters
- **Laps remaining** - Estimated laps of fuel (color-coded)

#### Tire Temps (2x1)
Four-corner tire temperature display:
- Color-coded backgrounds (blue=cold, green=optimal, yellow=warm, red=hot)
- Shows temperature in Celsius

### LED Clusters

#### RPM Bar
- Fills from left to right as RPM increases
- **Green** (0-60%) → **Yellow** (60-80%) → **Red** (80-100%)
- Flashes at redline to indicate shift point

#### Tire Wear (4 LEDs)
- One LED per tire (FL, FR, RL, RR)
- **Green** = Good (>80%)
- **Yellow** = Moderate (50-80%)
- **Orange** = Worn (25-50%)
- **Red** = Critical (<25%)

#### Flags (3 LEDs)
- LED 1: Yellow flag
- LED 2: Blue flag
- LED 3: White/Green/Checkered flag

### Control Keys

| Key | Function |
|-----|----------|
| **Pit Request** | Toggle pit request on/off |
| **Lights** | Cycle through headlight modes |
| **Flash Lights** | Flash headlights (hold) |
| **Wipers** | Toggle windshield wipers |
| **Ignition** | Start or stop the engine |
| **TC+** | Increase traction control level |
| **TC-** | Decrease traction control level |
| **ABS+** | Increase ABS level |
| **ABS-** | Decrease ABS level |

### Control Knobs

| Knob | Function |
|------|----------|
| **Brake Bias** | Rotate to adjust brake bias forward/rearward |
| **TC Adjust** | Fine-tune traction control |
| **ABS Adjust** | Fine-tune ABS level |

## Supported Racing Sims

This plugin works with any sim that SimHub supports, including:

- Assetto Corsa Competizione (ACC)
- Assetto Corsa
- iRacing
- rFactor 2
- Automobilista 2
- Project CARS 2
- F1 series
- Dirt Rally 2.0
- BeamNG.drive
- Euro Truck Simulator 2
- American Truck Simulator
- And many more...

## Telemetry Properties

The plugin subscribes to these SimHub properties:

<details>
<summary>Click to expand full property list</summary>

### Speed & Engine
- `SpeedKmh` / `SpeedMph`
- `Rpms` / `MaxRpm` / `RedLineRpm`
- `Gear`
- `Throttle` / `Brake` / `Clutch`

### Timing
- `CurrentLapTime`
- `LastLapTime`
- `BestLapTime`
- `DeltaToBestLap`
- `Position`
- `CurrentLap` / `TotalLaps`

### Fuel
- `Fuel` / `FuelPercent`
- `FuelPerLap`
- `RemainingFuelLaps`

### Tires
- `TyreTempFrontLeft/Right` / `TyreTempRearLeft/Right`
- `TyreWearFrontLeft/Right` / `TyreWearRearLeft/Right`

### Brakes
- `BrakeTempFrontLeft/Right` / `BrakeTempRearLeft/Right`

### Car Settings
- `TCLevel` / `ABSLevel` / `BrakeBias`

### Flags
- `Flag_Yellow` / `Flag_Blue` / `Flag_White` / `Flag_Green` / `Flag_Checkered`

### Status
- `IsInPit` / `IsInPitLane` / `PitLimiterOn`
- `Lights` / `EngineStarted`
- `GameName` / `GameRunning` / `CarModel` / `TrackName`

</details>

## Troubleshooting

### Plugin not connecting to SimHub

1. **Check SimHubPropertyServer is running**
   - Open SimHub → Settings → Plugins
   - Verify "Property Server" is listed and enabled

2. **Check the port**
   - Default is `18082`
   - Make sure no firewall is blocking the port

3. **Check the host IP**
   - Use `127.0.0.1` if SimHub is on the same PC
   - Use the PC's network IP if connecting from another device

### No telemetry data showing

1. **Ensure a game is running** - SimHub only provides data when a supported game is active
2. **Check SimHub is receiving data** - Open SimHub and verify telemetry is displaying
3. **Verify property names** - Some sims may use different property names

### Controls not working in-game

1. **Check keybindings** - Ensure the keystroke configured matches your in-game binding
2. **Game must be focused** - The game window needs to be in focus to receive keystrokes

## Development

### Project Structure

```
modue-simhub/
├── package.json           # Plugin manifest
├── index.js               # Main plugin entry point
└── lib/
    ├── simhub-client.js   # TCP client for SimHubPropertyServer
    └── telemetry.js       # Data formatting utilities
```

### SimHub Client API

```javascript
const { SimHubClient, PROPERTIES } = require('./lib/simhub-client');

const client = new SimHubClient({
  host: '127.0.0.1',
  port: 18082,
  autoReconnect: true
});

client.on('connected', () => console.log('Connected'));
client.on('property', (name, value) => console.log(name, value));

client.subscribe(PROPERTIES.SPEED_KMH);
client.connect();
```

### Adding Custom Properties

To subscribe to additional SimHub properties, add them to the `PROPERTIES` object in `lib/simhub-client.js`:

```javascript
const PROPERTIES = {
  // Add your custom property
  MY_PROPERTY: 'DataCorePlugin.GameData.NewData.MyProperty',
  // ...
};
```

## License

MIT License - see [LICENSE](LICENSE) for details.

## Credits

- [SimHub](https://www.simhubdash.com/) by SHWotever
- [SimHubPropertyServer](https://github.com/pre-martin/SimHubPropertyServer) by pre-martin
- [Modue](https://modue.io/) hardware platform
