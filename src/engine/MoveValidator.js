/**
 * @fileoverview Pure legal-move generator for dual-dice Chaupar Royale rules.
 * Supports deploying on a 6, single-die movement, combined dual-die movement,
 * safe sanctuary checks, capture detection, and exact Charkoni crown finishes.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import {
  MAX_STEPS,
  SAFE_TRACK_INDICES,
  getTrackIndex,
  getHomeLaneIndex
} from '../config/boardConfig.js';

/**
 * Finds capturable opponent pieces standing on a given outer-track square.
 * Safe sanctuaries (castles) protect all occupants from capture.
 *
 * @param {import('./Player.js').Player[]} players
 * @param {string} activeFactionId
 * @param {number|null} trackIndex
 * @returns {Array<{ factionId: string, pieceId: string, label: number }>}
 */
export function findCapturableOpponents(players, activeFactionId, trackIndex) {
  if (trackIndex === null || SAFE_TRACK_INDICES.has(trackIndex)) {
    return [];
  }

  const targets = [];
  for (const opponent of players) {
    if (opponent.factionId === activeFactionId) continue;
    for (const piece of opponent.pieces) {
      if (piece.onTrack && piece.trackIndex === trackIndex) {
        targets.push({
          factionId: opponent.factionId,
          pieceId: piece.id,
          label: piece.label
        });
      }
    }
  }
  return targets;
}

/**
 * Builds a single candidate move descriptor for an active piece advancing by `distance`.
 *
 * @param {import('./Piece.js').Piece} piece
 * @param {number} distance
 * @param {number[]} diceIndices
 * @param {number[]} diceValues
 * @param {import('./Player.js').Player[]} players
 */
function buildAdvanceMove(piece, distance, diceIndices, diceValues, players) {
  const nextSteps = piece.stepsTaken + distance;
  if (nextSteps > MAX_STEPS) return null;

  const targetZone =
    nextSteps <= 50 ? 'track' : nextSteps < MAX_STEPS ? 'homeLane' : 'finished';
  const targetTrackIndex = getTrackIndex(piece.startIndex, nextSteps);
  const targetHomeLaneIndex = getHomeLaneIndex(nextSteps);
  const captures =
    targetZone === 'track'
      ? findCapturableOpponents(players, piece.factionId, targetTrackIndex)
      : [];

  return {
    id: `adv-${piece.id}-${diceIndices.join('_')}`,
    type: 'advance',
    pieceId: piece.id,
    pieceLabel: piece.label,
    diceIndices,
    diceValues,
    distance,
    fromSteps: piece.stepsTaken,
    toSteps: nextSteps,
    targetZone,
    targetTrackIndex,
    targetHomeLaneIndex,
    isSafeLanding: targetZone !== 'track' || SAFE_TRACK_INDICES.has(targetTrackIndex),
    entersHomeLane: piece.onTrack && targetZone === 'homeLane',
    finishesPiece: targetZone === 'finished',
    captures
  };
}

/**
 * Generates all legal moves for `activePlayer` given the currently unspent `remainingDice`.
 *
 * @param {import('./Player.js').Player} activePlayer
 * @param {import('./Player.js').Player[]} players
 * @param {number[]} remainingDice
 * @returns {Array<object>}
 */
export function generateLegalMoves(activePlayer, players, remainingDice) {
  if (!remainingDice || remainingDice.length === 0) return [];

  const moves = [];
  const seenDieValues = new Set();

  // 1. Single-die moves (deduplicated when both remaining dice show the same pip value)
  remainingDice.forEach((dieVal, idx) => {
    if (seenDieValues.has(dieVal)) return;
    seenDieValues.add(dieVal);

    // Deploy from base on a 6 (offer first available base token to keep UI uncluttered)
    if (dieVal === 6) {
      const basePieces = activePlayer.getPiecesInZone('base');
      if (basePieces.length > 0) {
        const piece = basePieces[0];
        const startTrackIdx = activePlayer.faction.startIndex;
        moves.push({
          id: `dep-${piece.id}-${idx}`,
          type: 'deploy',
          pieceId: piece.id,
          pieceLabel: piece.label,
          diceIndices: [idx],
          diceValues: [6],
          distance: 0,
          fromSteps: -1,
          toSteps: 0,
          targetZone: 'track',
          targetTrackIndex: startTrackIdx,
          targetHomeLaneIndex: null,
          isSafeLanding: true,
          entersHomeLane: false,
          finishesPiece: false,
          captures: []
        });
      }
    }

    // Advance active pieces by single die value
    for (const piece of activePlayer.getActivePieces()) {
      const move = buildAdvanceMove(piece, dieVal, [idx], [dieVal], players);
      if (move) moves.push(move);
    }
  });

  // 2. Combined dual-die moves (when both dice are unspent)
  if (remainingDice.length === 2) {
    const combined = remainingDice[0] + remainingDice[1];
    for (const piece of activePlayer.getActivePieces()) {
      const move = buildAdvanceMove(
        piece,
        combined,
        [0, 1],
        [remainingDice[0], remainingDice[1]],
        players
      );
      if (move) moves.push(move);
    }
  }

  return moves;
}
