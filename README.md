# Chaupar Royale

**Chaupar Royale** is a modern, modular web implementation of royal dual-dice **Pachisi** (*Chaupar*), built with vanilla ES Modules, a responsive 15×15 CSS Grid cruciform board, tactical AI opponents, synthesized Web Audio feedback, and a pure DOM-free game engine verified by deterministic unit and full-match simulation tests.

![Chaupar Royale Command Arena](assets/gameplay-preview.svg)

## Features

- **2 to 4 Houses (Human or AI Bot):** Play opposite-diagonal duels (2P), 3-house skirmishes, or full 4-house matches across **Ruby**, **Amber**, **Emerald**, and **Sapphire** — with any seat configurable as Human or AI.
- **Dual-Dice Tactical Splitting & Combining:** Roll two 6-sided dice each turn. Spend Die A and Die B on separate tokens, deploy on a 6 and advance with the second die, or combine both dice onto a single token for a rapid burst.
- **Interactive Hover Previews & Direct Board Play:** Hover over any move card to preview exact destination tiles (gold highlight for normal moves, crimson crosshair for captures, crown glow for Charkoni finishes), or click glowing tokens directly on the board.
- **Complete Pachisi Mechanics:**
  - **8 Safe Sanctuaries (`★` / `✦`):** Four faction start squares plus four symmetric mid-arm castles protect occupants from capture and support multi-token stacking.
  - **Captures & Bonus Rolls (`⚔`):** Landing on an opponent's unprotected token returns it to their Sanctuary and awards an extra turn.
  - **Private 5-Square Home Lanes & Exact Charkoni Crown (`♛`):** Tokens turn into their colored home corridor after step 50 and require an exact roll to enter the central Charkoni.
  - **Doubles & Three-Doubles Cap:** Rolling doubles grants a bonus turn; rolling three consecutive doubles forfeits the turn.
- **Heuristic AI Engine:** Evaluates legal moves across crown finishes, captures, home-lane entry, safe-sanctuary positioning, trailing threat avoidance (1–12 squares behind), and tempo.
- **Synthesized Web Audio & Keyboard Controls:** Zero-asset Web Audio API sound effects (toggleable via `M`) and full keyboard play (`Space` to roll, `1–9` to pick moves, `N` for new match).

## Architecture

The codebase separates immutable board topology, pure game rules, tactical AI, and browser presentation so the entire engine runs identically in both the browser and Node.js without any build step or bundler.

![Chaupar Royale Architecture](assets/architecture.svg)

### Board Topology & 56-Step Token Lifecycle

Each token progresses cleanly through four mutually exclusive zones (`base` → `track` → `homeLane` → `finished`) across a symmetric 15×15 cruciform grid:

![15x15 Cruciform Board Topology](assets/board-topology.svg)

| Zone | `stepsTaken` Range | Behavior |
| :--- | :--- | :--- |
| **Base Sanctuary** | `-1` | Waiting in corner yard; deploys onto faction `startIndex` on rolling a `6`. |
| **Outer Track** | `0 .. 50` | Clockwise 52-square perimeter (`(startIndex + stepsTaken) % 52`). Captures active outside the 8 Safe Sanctuaries. |
| **Home Lane** | `51 .. 55` | Private 5-tile colored corridor (`homeLaneIndex = stepsTaken - 51`). Immune to captures. |
| **Charkoni Crown** | `56` | Exact roll required. Awards a bonus turn; crowning all 4 tokens wins the match. |

## Project Structure

```text
chaupar-royale/
├── index.html                   # Semantic 3-column Command Arena shell
├── favicon.svg                  # Custom cruciform jewel SVG favicon
├── package.json                 # ES module metadata & Node test/serve scripts
├── LICENSE                      # MIT License
├── assets/
│   ├── architecture.svg         # Modular event-driven architecture diagram
│   ├── board-topology.svg       # 15×15 cruciform geometry & lifecycle diagram
│   └── gameplay-preview.svg     # Arena UI showcase graphic
├── css/
│   ├── tokens.css               # Obsidian, burnished gold & faction color tokens
│   ├── layout.css               # Responsive 3-column arena & mobile breakpoints
│   ├── board.css                # 15×15 CSS Grid board, sanctuaries, Charkoni & tokens
│   └── components.css           # 3D pip dice, move cards, HUD, chronicle & modals
├── src/
│   ├── main.js                  # Application entry point
│   ├── config/
│   │   └── boardConfig.js       # Immutable coordinates, safe castles & faction themes
│   ├── engine/
│   │   ├── Piece.js             # Token state machine & snapshot serializer
│   │   ├── Player.js            # House model, progress metrics & match stats
│   │   ├── Dice.js              # Dual-die roller with injectable RNG
│   │   ├── MoveValidator.js     # Split/combined legal move & capture generator
│   │   ├── HeuristicAI.js       # Threat-aware tactical move evaluator
│   │   └── GameEngine.js        # Pure DOM-free FSM & event emitter
│   └── ui/
│       ├── BoardRenderer.js     # 15×15 grid renderer, multi-token stacking & previews
│       ├── SoundEffects.js      # Zero-dependency Web Audio synthesizer
│       └── UIController.js      # DOM bindings, AI pacing, shortcuts & modals
├── tests/
│   └── engine.test.js           # Node.js native test suite (rules, edge cases & 4P AI sim)
└── .github/workflows/
    ├── ci.yml                   # Cross-platform Node 20/22 syntax & unit test CI
    └── pages.yml                # Automated GitHub Pages deployment
```

## Quick Start

### 1. Run Locally in Browser

Because Chaupar Royale uses native ES Modules (`<script type="module">`), serve the directory over any local static HTTP server:

```bash
cd chaupar-royale
python3 -m http.server 8080
```

Then open `http://localhost:8080` in any modern browser.

### 2. Run the Automated Test Suite

Requires Node.js 18+ (zero `npm install` needed):

```bash
npm test
```

The suite verifies board geometry invariants, deployment on 6, split and combined dual-dice movement, capture + bonus-roll rules, safe sanctuary protection, exact Charkoni finishes, the 3-doubles forfeit rule, heuristic AI priorities, and a full deterministic 4-player AI-vs-AI match to completion.

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Roll dice on your turn |
| `1` – `9` | Execute the corresponding Tactical Move card |
| `M` | Toggle Web Audio sound effects |
| `N` | Open New Match configuration |
| `Esc` | Close active modal |

## Author

**Rajath Gadagkar**  
Email: `rajathgadagkar@gmail.com`  
GitHub: `@rajathgadagkar`

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
