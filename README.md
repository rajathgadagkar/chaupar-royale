# Chaupar Royale

A browser implementation of dual-dice **Pachisi** (*Chaupar*) written in plain ES Modules, CSS Grid, and Web Audio, with a DOM-free rules engine tested under Node.js.

![Chaupar Royale tabletop preview](assets/gameplay-preview.svg)

## Overview

- **2–4 players (Human or Bot):** Play opposite-corner 2-player matches, 3-player games, or full 4-player boards across Ruby, Amber, Emerald, and Sapphire. Any seat can be human or computer-controlled.
- **Dual-dice splitting and combining:** Each turn rolls two six-sided dice. Spend them on separate pieces, enter a piece on a 6 and move with the second die, or combine both dice on a single piece.
- **Standard Pachisi rules:**
  - **Safe castles (`✕`):** 8 marked squares (4 start squares + 4 mid-arm squares) protect pieces from capture and allow multi-piece stacking.
  - **Captures:** Landing on an opponent's unprotected piece returns it to their yard and grants a bonus roll.
  - **Home lanes & exact finish:** After step 50, pieces enter their private 5-square home column and need an exact roll to reach the center Charkoni.
  - **Doubles:** Rolling doubles awards a bonus roll; three consecutive doubles forfeit the turn.
- **Heuristic bot:** Scores candidate moves by finish availability, captures, home-lane entry, safe-castle landings, and exposure to opposing pieces within 1–12 squares behind.
- **Hover previews & keyboard play:** Hover a move to highlight its destination on the board, click pieces directly, or use `Space` to roll and `1`–`9` to pick a move.

## Architecture

The rules engine (`src/engine/`) has no DOM dependencies and emits state snapshots to the UI layer (`src/ui/`), allowing the same code to run in the browser and in Node.js unit tests without a build step.

![Module architecture](assets/architecture.svg)

### Board Geometry & Piece Lifecycle

![Board geometry and 56-step lifecycle](assets/board-topology.svg)

| Zone | `stepsTaken` | Rules |
| :--- | :--- | :--- |
| Base yard | `-1` | Waiting in corner yard; enters on rolling a `6`. |
| Outer perimeter | `0 .. 50` | Clockwise 52-square ring: `(startIndex + stepsTaken) % 52`. Captures apply outside the 8 safe castles. |
| Home column | `51 .. 55` | Private 5-square lane (`stepsTaken - 51`), immune to capture. |
| Charkoni center | `56` | Exact roll required; grants a bonus roll. First player with 4 finished pieces wins. |

## Project Layout

```text
chaupar-royale/
├── index.html                  # Two-column tabletop page
├── favicon.svg                 # Cruciform board icon
├── package.json                # ES module config and test/serve scripts
├── LICENSE                     # MIT License
├── assets/
│   ├── architecture.svg        # Module diagram
│   ├── board-topology.svg      # 15×15 board & 56-step lifecycle
│   └── gameplay-preview.svg    # Tabletop UI preview
├── css/
│   ├── tokens.css              # Warm linen, walnut, and mineral pigment tokens
│   ├── layout.css              # Responsive two-column layout
│   ├── board.css               # 15×15 CSS Grid board, castles, Charkoni & pawns
│   └── components.css          # Ivory dice, move list, player list, log & modals
├── src/
│   ├── main.js                 # Entry point
│   ├── config/boardConfig.js   # Track coordinates, safe castles & faction presets
│   ├── engine/
│   │   ├── Piece.js            # Piece state & zone transitions
│   │   ├── Player.js           # Player state, progress & stats
│   │   ├── Dice.js             # Dual-die roller with injectable RNG
│   │   ├── MoveValidator.js    # Legal split/combined move & capture generation
│   │   ├── HeuristicAI.js      # Move scoring for bot players
│   │   └── GameEngine.js       # Turn state machine & event emitter
│   └── ui/
│       ├── BoardRenderer.js    # 15×15 board renderer & destination highlights
│       ├── SoundEffects.js     # Web Audio API feedback
│       └── UIController.js     # Controls, keyboard shortcuts & bot pacing
├── tests/
│   └── engine.test.js          # Node.js native test suite
└── .github/workflows/
    ├── ci.yml                  # Ubuntu & macOS Node 20/22 test workflow
    └── pages.yml               # GitHub Pages build & deploy workflow
```

## Running Locally

Serve the directory over HTTP (required for native ES Modules):

```bash
cd chaupar-royale
python3 -m http.server 8080
```

Open `http://localhost:8080` in your browser.

### Running Tests

Requires Node.js 18+ (no external packages required):

```bash
npm test
```

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Roll dice |
| `1` – `9` | Execute move from the list |
| `M` | Toggle sound |
| `N` | Open New Game dialog |
| `Esc` | Close dialog |

## Author

**Rajath Gadagkar** — `rajathgadagkar@gmail.com`

## License

MIT — see [LICENSE](LICENSE).
