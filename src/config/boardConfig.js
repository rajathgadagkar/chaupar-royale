/**
 * @fileoverview Immutable board topology, coordinate mapping, and faction themes
 * for Chaupar Royale (15x15 royal cruciform Pachisi board).
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

export const BOARD_SIZE = 15;
export const TRACK_LENGTH = 52;
export const HOME_LANE_LENGTH = 5;
export const MAX_STEPS = 56; // 0..50 outer track, 51..55 home lane, 56 = Charkoni (finished)
export const TOKENS_PER_PLAYER = 4;
export const MAX_CONSECUTIVE_DOUBLES = 3;

/**
 * 52-square clockwise perimeter track coordinates [row, col] on the 15x15 grid.
 * Each quadrant spans exactly 13 squares with symmetric Safe Castles at +0 and +8.
 */
export const TRACK_COORDS = Object.freeze([
  // Left arm top row (Ruby start at index 0)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // Top arm left column (going up)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // Top arm turn (index 11 = Amber home turn)
  [0, 7], [0, 8],
  // Top arm right column (Amber start at index 13)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // Right arm top row (going right)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // Right arm turn (index 24 = Emerald home turn)
  [7, 14], [8, 14],
  // Right arm bottom row (Emerald start at index 26)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // Bottom arm right column (going down)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // Bottom arm turn (index 37 = Sapphire home turn)
  [14, 7], [14, 6],
  // Bottom arm left column (Sapphire start at index 39)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // Left arm bottom row (going left)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // Left arm turn (index 50 = Ruby home turn)
  [7, 0], [6, 0]
]);

/**
 * 8 symmetric Safe Sanctuary (Castle) track indices where tokens cannot be captured.
 * Includes all 4 faction start squares (0, 13, 26, 39) and 4 mid-arm star squares (8, 21, 34, 47).
 */
export const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

/**
 * Faction definitions in clockwise turn order around the cruciform board.
 */
export const FACTIONS = Object.freeze({
  ruby: {
    id: 'ruby',
    name: 'Ruby',
    emblem: '♦',
    hex: '#e63946',
    accent: '#ff6b78',
    startIndex: 0,
    homeTurnIndex: 50,
    baseArea: { rowStart: 1, rowEnd: 7, colStart: 1, colEnd: 7 },
    homeLaneCoords: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    charkoniSlot: { x: '24%', y: '50%' }
  },
  amber: {
    id: 'amber',
    name: 'Amber',
    emblem: '▲',
    hex: '#f4a261',
    accent: '#ffd166',
    startIndex: 13,
    homeTurnIndex: 11,
    baseArea: { rowStart: 1, rowEnd: 7, colStart: 10, colEnd: 16 },
    homeLaneCoords: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    charkoniSlot: { x: '50%', y: '24%' }
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    emblem: '●',
    hex: '#2a9d8f',
    accent: '#52e0c4',
    startIndex: 26,
    homeTurnIndex: 24,
    baseArea: { rowStart: 10, rowEnd: 16, colStart: 10, colEnd: 16 },
    homeLaneCoords: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    charkoniSlot: { x: '76%', y: '50%' }
  },
  sapphire: {
    id: 'sapphire',
    name: 'Sapphire',
    emblem: '■',
    hex: '#3a86ff',
    accent: '#7cb2ff',
    startIndex: 39,
    homeTurnIndex: 37,
    baseArea: { rowStart: 10, rowEnd: 16, colStart: 1, colEnd: 7 },
    homeLaneCoords: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    charkoniSlot: { x: '50%', y: '76%' }
  }
});

/**
 * Default faction seating orders by player count (2-player seats opposite diagonals).
 */
export const SEAT_PRESETS = Object.freeze({
  2: ['ruby', 'emerald'],
  3: ['ruby', 'amber', 'emerald'],
  4: ['ruby', 'amber', 'emerald', 'sapphire']
});

/**
 * Computes the global outer-track index for a piece given its faction start and steps taken.
 * Returns null if the piece is in base, inside the home lane, or finished.
 *
 * @param {number} startIndex - Faction's entry index on the 52-square outer track.
 * @param {number} stepsTaken - Steps moved from startIndex (0..50 are on the outer track).
 * @returns {number|null}
 */
export function getTrackIndex(startIndex, stepsTaken) {
  if (stepsTaken < 0 || stepsTaken > 50) return null;
  return (startIndex + stepsTaken) % TRACK_LENGTH;
}

/**
 * Returns the 0-based home lane slot (0..4) for a piece in its home lane, or null otherwise.
 *
 * @param {number} stepsTaken
 * @returns {number|null}
 */
export function getHomeLaneIndex(stepsTaken) {
  if (stepsTaken >= 51 && stepsTaken <= 55) {
    return stepsTaken - 51;
  }
  return null;
}
