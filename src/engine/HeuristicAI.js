/**
 * @fileoverview Strategic heuristic AI for computer-controlled factions in Chaupar Royale.
 * Evaluates legal moves across tactical dimensions: finishing tokens, capturing opponents,
 * entering home lanes, securing Safe Sanctuaries, escaping threats, and deploying from base.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import { SAFE_TRACK_INDICES, TRACK_LENGTH } from '../config/boardConfig.js';

/**
 * Estimates how many opponent tokens are within striking range (1..12 steps behind)
 * of a given outer-track square.
 *
 * @param {import('./Player.js').Player[]} players
 * @param {string} factionId
 * @param {number|null} trackIndex
 * @returns {number}
 */
function countThreatsBehind(players, factionId, trackIndex) {
  if (trackIndex === null || SAFE_TRACK_INDICES.has(trackIndex)) return 0;

  let threats = 0;
  for (const opp of players) {
    if (opp.factionId === factionId) continue;
    for (const piece of opp.pieces) {
      if (!piece.onTrack) continue;
      const dist = (trackIndex - piece.trackIndex + TRACK_LENGTH) % TRACK_LENGTH;
      if (dist >= 1 && dist <= 12) {
        threats += dist <= 6 ? 1.5 : 0.75;
      }
    }
  }
  return threats;
}

/**
 * Scores a single candidate move for the AI faction.
 *
 * @param {object} move
 * @param {import('./Player.js').Player} player
 * @param {import('./Player.js').Player[]} players
 * @returns {number}
 */
export function scoreMove(move, player, players) {
  let score = 0;

  // 1. Crown finish into Charkoni is top priority (also grants a bonus roll)
  if (move.finishesPiece) score += 140;

  // 2. Capturing opponent tokens yields huge tempo + bonus roll
  if (move.captures.length > 0) score += 115 * move.captures.length;

  // 3. Entering the protected Home Lane
  if (move.entersHomeLane) score += 75;

  // 4. Deploying a fresh token from base onto the start sanctuary
  if (move.type === 'deploy') {
    const activeCount = player.getActivePieces().length;
    score += activeCount === 0 ? 95 : activeCount < 3 ? 62 : 35;
  }

  // 5. Safe sanctuary landings vs. threat exposure
  const piece = player.getPieceById(move.pieceId);
  if (piece && piece.onTrack) {
    const currentDanger = countThreatsBehind(players, player.factionId, piece.trackIndex);
    const futureDanger =
      move.targetZone === 'track'
        ? countThreatsBehind(players, player.factionId, move.targetTrackIndex)
        : 0;

    // Reward escaping danger; penalize walking into danger
    score += (currentDanger - futureDanger) * 18;
  }

  if (move.isSafeLanding && move.targetZone === 'track') {
    score += 24;
  }

  // 6. Progress reward (favor advancing front-runners and spending larger distances)
  score += move.toSteps * 0.65 + move.distance * 1.4;

  // Slight preference for single-die flexibility when combined move has no capture/finish
  if (move.diceIndices.length === 1 && !move.finishesPiece && move.captures.length === 0) {
    score += 3;
  }

  return score;
}

/**
 * Selects the highest-scoring legal move for an AI turn.
 *
 * @param {Array<object>} legalMoves
 * @param {import('./Player.js').Player} player
 * @param {import('./Player.js').Player[]} players
 * @returns {object|null}
 */
export function chooseBestMove(legalMoves, player, players) {
  if (!legalMoves || legalMoves.length === 0) return null;

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (const move of legalMoves) {
    const value = scoreMove(move, player, players);
    if (value > bestScore) {
      bestScore = value;
      bestMove = move;
    }
  }

  return bestMove;
}
