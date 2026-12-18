# STREET RUSH 3D

<p align="center">
  <strong>A 3D arcade street-racing game built for the browser.</strong><br />
  Dodge traffic, chain near misses, hit the nitro, complete missions, and build your dream garage.
</p>

<p align="center">
  <a href="https://moiz-exe.github.io/street-rush-3d/"><strong>▶ Play STREET RUSH 3D</strong></a>
  ·
  <a href="https://github.com/moiz-exe/street-rush-3d/issues">Report a bug</a>
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white" />
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-WebGL-black?logo=threedotjs&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white" />
</p>

---

## About the game

**STREET RUSH 3D** is a browser-based 3D highway racer powered by React, TypeScript, and Three.js. Race through traffic, collect coins, earn XP, improve your vehicles, and take on different challenges across multiple environments.

The game includes a 3D showroom and garage, an in-game HUD, progression systems, and keyboard and touch-friendly controls. Player progress is saved locally in the browser.

## 3D Graphics Showcase

STREET RUSH 3D uses a stylized, low-poly 3D art direction rendered with **Three.js**. The visuals focus on a readable road, a sense of speed, and a clean arcade-racing presentation.

### Highway gameplay

<!-- Add the supplied mobile gameplay screenshot at docs/screenshots/gameplay-mobile.webp -->
<p align="center">
  <img src="docs/screenshots/gameplay-mobile.webp" alt="STREET RUSH 3D mobile highway gameplay with city skyline, road, player car, nitro meter, and touch controls" width="320" />
</p>

### 3D garage and main menu

<!-- Add the supplied desktop garage screenshot at docs/screenshots/garage-desktop.webp -->
<p align="center">
  <img src="docs/screenshots/garage-desktop.webp" alt="STREET RUSH 3D 3D garage showing the starter car, city environment, and main menu" width="100%" />
</p>

### Visual highlights

- **3D city environments** with high-rise buildings, road markings, barriers, and highway scenery.
- **Third-person driving view** with the player's car centered on the road.
- **3D vehicle showroom** with an inspectable car displayed in the garage.
- **Arcade HUD** for score, distance, coins, speed, health, and nitro.
- **Desktop and mobile layouts** with dedicated touch driving controls.

> Screenshot paths are ready in the README. Add the two supplied images to `docs/screenshots/` using the filenames shown above to make the gallery render on GitHub.

## Features

- **Five game modes** — Endless Highway, Time Trial, Traffic Challenge, Free Drive, and Mission Mode.
- **Eight vehicle classes** — from a starter hatchback to a hypercar, with unlockable cars.
- **Five environments** — City Highway, Desert Road, Mountain Road, Night City, and Coastal Highway.
- **Garage and customization** — preview and select vehicles, customize their appearance, and purchase performance upgrades.
- **Missions and progression** — complete contracts, earn coins and XP, level up, and unlock content.
- **Daily rewards and achievements** — return for rewards and claim achievement bonuses.
- **Arcade racing mechanics** — nitro boost, traffic dodging, near-miss bonuses, collisions, checkpoints, and score tracking.
- **Personal settings** — graphics quality, sound and volume, steering mode, camera mode, and control sensitivity.
- **Responsive controls** — keyboard controls on desktop and on-screen controls for touch devices, with optional tilt steering where supported.
- **Persistent progress** — game data is stored locally in your browser.

## Play online

Play the latest deployed version:

**[Launch STREET RUSH 3D](https://moiz-exe.github.io/street-rush-3d/)**

For the best experience, use an up-to-date browser with WebGL enabled. Hardware acceleration is recommended.

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate | `W` or `↑` |
| Brake | `S` or `↓` |
| Steer left | `A` or `←` |
| Steer right | `D` or `→` |
| Nitro | `Space` |
| Change camera | `C` |
| Toggle sound | `M` |
| Pause / resume | `Esc` or `P` |

On mobile and touch devices, use the on-screen driving controls. Tilt steering can be enabled in Settings on supported devices.

## Run locally

### Requirements

- [Node.js](https://nodejs.org/) (a current LTS release is recommended)
- npm

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/moiz-exe/street-rush-3d.git
   cd street-rush-3d
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open **http://localhost:3000** in your browser.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port 3000. |
| `npm run build` | Build the production game. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run the TypeScript check (`tsc --noEmit`). |
| `npm run clean` | Remove the generated `dist` directory. |
| `npm run build:crazygames` | Build the CrazyGames-targeted package and create `street-rush-3d-crazygames.zip`. |

## Built with

- **[React](https://react.dev/)** — user interface and game menus.
- **[TypeScript](https://www.typescriptlang.org/)** — typed application and game logic.
- **[Three.js](https://threejs.org/)** — 3D rendering and the racing world.
- **[Vite](https://vite.dev/)** — development server and production builds.
- **[Tailwind CSS](https://tailwindcss.com/)** — interface styling.
- **[Motion](https://motion.dev/)** — interface animations.
- **[Lucide](https://lucide.dev/)** — interface icons.

## Project structure

```text
street-rush-3d/
├── src/
│   ├── components/   # Menus, garage, HUD, modals, and interface
│   ├── game/         # Three.js engine, vehicles, world, rules, and data
│   ├── App.tsx       # Main application and game-state integration
│   ├── index.css     # Global styles
│   └── main.tsx      # Application entry point
├── index.html
├── package.json
└── vite.config.ts
```

## Progress and saved data

Your coins, XP, unlocked content, selected vehicle, settings, and race records are saved in your browser's local storage. This means progress is tied to the browser and device you play on; it does not automatically sync between devices. Clearing site data may erase your local save.

## Contributing

Suggestions, bug reports, and improvements are welcome.

1. Fork the repository.
2. Create a branch for your change.
3. Make and test your changes.
4. Open a pull request with a clear description.

For bugs or feature suggestions, [open an issue](https://github.com/moiz-exe/street-rush-3d/issues).

---

<p align="center">
  Built with passion for speed, 3D graphics, and web game development.
  <br />
  <strong>STREET RUSH 3D</strong> · <a href="https://github.com/moiz-exe">moiz-exe</a>
</p>
