/**
 * @fileoverview Comprehensive unit & integration test suite for Chaupar Royale engine.
 * Runs natively with `node --test tests/engine.test.js` (zero external dependencies).
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FACTIONS,
  MAX_STEPS,
  SAFE_TRACK_INDICES,
  TRACK_COORDS,
  TRACK_LENGTH,
  getTrackIndex,
  getHomeLaneIndex
} from '../src/config/boardConfig.js';
import { GameEngine, PHASES } from '../src/engine/GameEngine.js';
import { chooseBestMove } from '../src/engine/HeuristicAI.js';

/**
 * Creates a deterministic RNG from a sequence of desired die rolls (1..6).
 * @param {number[]} dieValues
 */
function seededDiceRng(dieValues) {
  let idx = 0;
  return () => {
    const val = dieValues[idx % dieValues.length];
    idx += 1;
    return (val - 1 + 0.01) / 6;
  };
}

/**
 * Simple deterministic Linear Congruential Generator for full-match simulations.
 * @param {number} seed
 */
function createLCG(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Board topology has 52 unique outer track squares and symmetric faction geometry', () => {
  assert.equal(TRACK_COORDS.length, TRACK_LENGTH);
  const coordKeys = new Set(TRACK_COORDS.map(([r, c]) => `${r},${c}`));
  assert.equal(coordKeys.size, TRACK_LENGTH, 'All 52 track coordinates must be unique');
  assert.equal(SAFE_TRACK_INDICES.size, 8, 'Exactly 8 safe sanctuaries must exist');

  for (const faction of Object.values(FACTIONS)) {
    assert.equal(faction.homeLaneCoords.length, 5);
    assert.ok(SAFE_TRACK_INDICES.has(faction.startIndex), `${faction.id} start must be safe`);
    assert.equal(
      getTrackIndex(faction.startIndex, 50),
      faction.homeTurnIndex,
      `${faction.id} must reach its home turn at step 50`
    );
  }
  assert.equal(getHomeLaneIndex(51), 0);
  assert.equal(getHomeLaneIndex(55), 4);
  assert.equal(getHomeLaneIndex(56), null);
});

test('Rolling without a 6 when all tokens are in base skips turn cleanly', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([2, 4])
  });

  const result = engine.rollDice();
  assert.equal(result.skipped, true);
  assert.equal(engine.currentPlayer.factionId, 'emerald');
  assert.equal(engine.phase, PHASES.AWAITING_ROLL);
});

test('Rolling a 6 deploys a token and allows spending the remaining die on it', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([6, 3])
  });

  const rollRes = engine.rollDice();
  assert.equal(rollRes.skipped, false);
  const deployMove = rollRes.legalMoves.find((m) => m.type === 'deploy');
  assert.ok(deployMove, 'Deploy move must be offered on rolling a 6');

  engine.applyMove(deployMove.id);
  assert.equal(engine.phase, PHASES.SELECT_MOVE);
  assert.deepEqual(engine.remainingDice, [3]);

  const advanceMove = engine.legalMoves.find((m) => m.type === 'advance' && m.distance === 3);
  assert.ok(advanceMove, 'Deployed piece must be able to advance with remaining die 3');

  engine.applyMove(advanceMove.id);
  const rubyPiece = engine.players[0].pieces[0];
  assert.equal(rubyPiece.stepsTaken, 3);
  assert.equal(rubyPiece.trackIndex, 3);
  assert.equal(engine.currentPlayer.factionId, 'emerald');
});

test('Combined dual-dice movement spends both dice at once', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([4, 5])
  });

  engine.players[0].pieces[0].deploy();
  engine.rollDice();

  const combined = engine.legalMoves.find((m) => m.distance === 9 && m.diceIndices.length === 2);
  assert.ok(combined, 'Combined 4+5=9 move must be generated');

  engine.applyMove(combined.id);
  assert.equal(engine.players[0].pieces[0].stepsTaken, 9);
  assert.equal(engine.currentPlayer.factionId, 'emerald');
});

test('Landing on an unprotected opponent captures it and awards a bonus roll', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([3, 2])
  });

  // Ruby at track 2 (stepsTaken = 2), Emerald at track 5 (start 26 + 31 = 57 % 52 = 5)
  engine.players[0].pieces[0].stepsTaken = 2;
  engine.players[1].pieces[0].stepsTaken = 31;
  assert.equal(engine.players[1].pieces[0].trackIndex, 5);

  engine.rollDice();
  const captureMove = engine.legalMoves.find((m) => m.distance === 3 && m.captures.length === 1);
  assert.ok(captureMove, 'Move of 3 onto track 5 must detect capture of Emerald');

  const outcome = engine.applyMove(captureMove.id);
  assert.equal(outcome.captured.length, 1);
  assert.equal(engine.players[1].pieces[0].inBase, true, 'Captured piece must return to base');
  assert.equal(engine.players[0].stats.captures, 1);

  // Spend remaining die (2) -> Ruby must retain turn due to capture bonus!
  const nextMove = engine.legalMoves[0];
  engine.applyMove(nextMove.id);
  assert.equal(engine.currentPlayer.factionId, 'ruby', 'Capture must award a bonus turn');
  assert.equal(engine.phase, PHASES.AWAITING_ROLL);
});

test('Safe Sanctuaries protect opponents from capture', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([4, 2])
  });

  // Track index 8 is a Safe Sanctuary
  engine.players[0].pieces[0].stepsTaken = 4;
  engine.players[1].pieces[0].stepsTaken = 34; // (26 + 34) % 52 = 8
  assert.equal(engine.players[1].pieces[0].trackIndex, 8);

  engine.rollDice();
  const moveOntoSafe = engine.legalMoves.find((m) => m.distance === 4);
  assert.equal(moveOntoSafe.captures.length, 0, 'No captures permitted on Safe Sanctuary');
  assert.equal(moveOntoSafe.isSafeLanding, true);

  engine.applyMove(moveOntoSafe.id);
  assert.equal(engine.players[1].pieces[0].inBase, false, 'Opponent must remain safe');
});

test('Exact roll required to enter Charkoni and crowning all 4 tokens triggers GAME_OVER', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([5, 2])
  });

  // Put 3 pieces already finished, 4th piece at step 54 (needs exact 2 to reach 56)
  engine.players[0].pieces[0].stepsTaken = MAX_STEPS;
  engine.players[0].pieces[1].stepsTaken = MAX_STEPS;
  engine.players[0].pieces[2].stepsTaken = MAX_STEPS;
  engine.players[0].pieces[3].stepsTaken = 54;

  engine.rollDice();
  assert.equal(
    engine.legalMoves.some((m) => m.distance === 5),
    false,
    'Overshooting Charkoni (54 + 5 = 59 > 56) must be disallowed'
  );
  const finishMove = engine.legalMoves.find((m) => m.distance === 2 && m.finishesPiece);
  assert.ok(finishMove, 'Exact roll of 2 must finish the 4th piece');

  engine.applyMove(finishMove.id);
  assert.equal(engine.phase, PHASES.GAME_OVER);
  assert.equal(engine.winner.factionId, 'ruby');
});

test('Three consecutive doubles forfeit the turn', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: false }
    ],
    rng: seededDiceRng([2, 2, 3, 3, 4, 4])
  });

  engine.players[0].pieces[0].deploy();

  // Double #1 -> bonus turn
  engine.rollDice();
  engine.applyMove(engine.legalMoves.find((m) => m.distance === 4).id);
  assert.equal(engine.currentPlayer.factionId, 'ruby');

  // Double #2 -> bonus turn
  engine.rollDice();
  engine.applyMove(engine.legalMoves.find((m) => m.distance === 6).id);
  assert.equal(engine.currentPlayer.factionId, 'ruby');

  // Double #3 -> forfeited!
  const res = engine.rollDice();
  assert.equal(res.skipped, true);
  assert.equal(engine.currentPlayer.factionId, 'emerald');
});

test('HeuristicAI prioritizes finishing and capturing over routine movement', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: true },
      { factionId: 'emerald', isAI: true }
    ],
    rng: seededDiceRng([2, 4])
  });

  engine.players[0].pieces[0].stepsTaken = 10; // routine advance
  engine.players[0].pieces[1].stepsTaken = 54; // can crown with die 2!
  engine.rollDice();

  const chosen = chooseBestMove(engine.legalMoves, engine.players[0], engine.players);
  assert.equal(chosen.finishesPiece, true, 'AI must pick the crowning move');
});

test('Full 4-player AI-vs-AI match completes cleanly with a valid winner', () => {
  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: true },
      { factionId: 'amber', isAI: true },
      { factionId: 'emerald', isAI: true },
      { factionId: 'sapphire', isAI: true }
    ],
    rng: createLCG(20261126)
  });

  let guard = 0;
  while (engine.phase !== PHASES.GAME_OVER && guard < 10000) {
    if (engine.phase === PHASES.AWAITING_ROLL) {
      engine.rollDice();
    } else if (engine.phase === PHASES.SELECT_MOVE) {
      const move = engine.getRecommendedAIMove();
      assert.ok(move, 'AI must always find a valid move in SELECT_MOVE phase');
      engine.applyMove(move.id);
    }
    guard += 1;
  }

  assert.equal(engine.phase, PHASES.GAME_OVER, 'Match must reach GAME_OVER cleanly');
  assert.ok(engine.winner, 'Winner must be recorded');
  assert.equal(engine.winner.finishedCount, 4, 'Winner must have all 4 tokens crowned');
});
