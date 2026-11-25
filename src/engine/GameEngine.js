/**
 * @fileoverview Pure, DOM-free state machine for Chaupar Royale.
 * Manages turns, dual-dice rolls, split/combined moves, captures, bonus rolls,
 * three-doubles cap, event chronicle, and victory detection.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import { MAX_CONSECUTIVE_DOUBLES, SEAT_PRESETS } from '../config/boardConfig.js';
import { Player } from './Player.js';
import { Dice } from './Dice.js';
import { generateLegalMoves } from './MoveValidator.js';
import { chooseBestMove } from './HeuristicAI.js';

export const PHASES = Object.freeze({
  AWAITING_ROLL: 'AWAITING_ROLL',
  SELECT_MOVE: 'SELECT_MOVE',
  GAME_OVER: 'GAME_OVER'
});

export class GameEngine {
  /**
   * @param {{
   *   playersConfig?: Array<{ factionId: string, name?: string, isAI?: boolean }>,
   *   rng?: () => number
   * }} [options]
   */
  constructor(options = {}) {
    this.dice = new Dice(options.rng || Math.random);
    this.listeners = new Map();
    this.startNewGame(options.playersConfig);
  }

  /**
   * Subscribes to engine events ('stateChange' | 'roll' | 'move' | 'capture' | 'turnEnd' | 'gameOver' | 'log').
   * @param {string} event
   * @param {(payload: any) => void} handler
   * @returns {() => void} Unsubscribe callback
   */
  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  emit(event, payload) {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    for (const fn of handlers) {
      fn(payload);
    }
  }

  /**
   * Initializes or resets a match with 2, 3, or 4 players.
   * @param {Array<{ factionId: string, name?: string, isAI?: boolean }>} [playersConfig]
   */
  startNewGame(playersConfig) {
    const config =
      playersConfig && playersConfig.length >= 2
        ? playersConfig
        : SEAT_PRESETS[2].map((factionId, i) => ({
            factionId,
            isAI: i > 0
          }));

    this.players = config.map(
      (cfg) => new Player(cfg.factionId, { name: cfg.name, isAI: cfg.isAI })
    );
    this.currentPlayerIndex = 0;
    this.turnNumber = 1;
    this.phase = PHASES.AWAITING_ROLL;
    this.lastRoll = null;
    this.remainingDice = [];
    this.legalMoves = [];
    this.consecutiveDoubles = 0;
    this.bonusTurnEarned = false;
    this.winner = null;
    this.history = [];

    this._addLog(
      'system',
      `Match started with ${this.players.map((p) => p.name).join(', ')}. ${this.currentPlayer.name} opens.`
    );
    this.emit('stateChange', this.getState());
  }

  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  /**
   * Rolls the dual dice for the active player and computes legal moves.
   * @returns {{ roll: object, legalMoves: Array<object>, skipped: boolean }}
   */
  rollDice() {
    if (this.phase !== PHASES.AWAITING_ROLL) {
      throw new Error(`Cannot roll dice during phase '${this.phase}'.`);
    }

    const player = this.currentPlayer;
    const roll = this.dice.roll();
    player.stats.rolls += 1;

    this.lastRoll = roll;
    this.remainingDice = [roll.dieA, roll.dieB];
    this.bonusTurnEarned = false;

    if (roll.isDouble) {
      this.consecutiveDoubles += 1;
      if (this.consecutiveDoubles >= MAX_CONSECUTIVE_DOUBLES) {
        this._addLog(
          player.factionId,
          `${player.name} rolled ${roll.dieA} & ${roll.dieB} (3rd consecutive double — turn forfeited!).`
        );
        this.emit('roll', { player: player.snapshot(), roll, forfeited: true });
        this.remainingDice = [];
        this.legalMoves = [];
        this.consecutiveDoubles = 0;
        this._advanceTurn(false);
        return { roll, legalMoves: [], skipped: true };
      }
      this.bonusTurnEarned = true;
    } else {
      this.consecutiveDoubles = 0;
    }

    this._addLog(
      player.factionId,
      `${player.name} rolled ${roll.dieA} & ${roll.dieB} (Total: ${roll.sum})${roll.isDouble ? ' — Doubles!' : ''}.`
    );

    this.legalMoves = generateLegalMoves(player, this.players, this.remainingDice);
    this.emit('roll', { player: player.snapshot(), roll, forfeited: false });

    if (this.legalMoves.length === 0) {
      this._addLog(player.factionId, `${player.name} has no legal moves.`);
      this.remainingDice = [];
      this._advanceTurn(this.bonusTurnEarned);
      return { roll, legalMoves: [], skipped: true };
    }

    this.phase = PHASES.SELECT_MOVE;
    this.emit('stateChange', this.getState());
    return { roll, legalMoves: this.legalMoves, skipped: false };
  }

  /**
   * Executes one of the currently legal moves by its move ID.
   * @param {string} moveId
   * @returns {object} Execution summary
   */
  applyMove(moveId) {
    if (this.phase !== PHASES.SELECT_MOVE) {
      throw new Error(`Cannot apply move during phase '${this.phase}'.`);
    }

    const move = this.legalMoves.find((m) => m.id === moveId);
    if (!move) {
      throw new Error(`Illegal or unknown move ID: ${moveId}`);
    }

    const player = this.currentPlayer;
    const piece = player.getPieceById(move.pieceId);

    // 1. Update piece position
    if (move.type === 'deploy') {
      piece.deploy();
      this._addLog(
        player.factionId,
        `${player.name} deployed Token #${piece.label} onto the Start Sanctuary.`
      );
    } else {
      piece.advance(move.distance);
      if (move.finishesPiece) {
        this.bonusTurnEarned = true;
        this._addLog(
          player.factionId,
          `${player.name}'s Token #${piece.label} reached the Charkoni Crown! (+Bonus Roll)`
        );
      } else if (move.entersHomeLane) {
        this._addLog(
          player.factionId,
          `${player.name}'s Token #${piece.label} entered the Home Lane (${move.distance} spaces).`
        );
      } else {
        this._addLog(
          player.factionId,
          `${player.name} moved Token #${piece.label} by ${move.distance} spaces.`
        );
      }
    }

    // 2. Resolve captures on non-safe outer-track squares
    const capturedList = [];
    if (move.captures.length > 0) {
      for (const target of move.captures) {
        const opp = this.players.find((p) => p.factionId === target.factionId);
        const oppPiece = opp?.getPieceById(target.pieceId);
        if (oppPiece) {
          oppPiece.sendToBase();
          player.stats.captures += 1;
          opp.stats.capturedCount += 1;
          capturedList.push({
            victimName: opp.name,
            victimFactionId: opp.factionId,
            pieceLabel: oppPiece.label
          });
        }
      }
      if (capturedList.length > 0) {
        this.bonusTurnEarned = true;
        const desc = capturedList
          .map((c) => `${c.victimName} #${c.pieceLabel}`)
          .join(', ');
        this._addLog(
          player.factionId,
          `${player.name} captured ${desc} and sent them back to Sanctuary! (+Bonus Roll)`
        );
        this.emit('capture', { attacker: player.snapshot(), captured: capturedList });
      }
    }

    // 3. Remove consumed dice from remainingDice (descending index order)
    const sortedIndices = [...move.diceIndices].sort((a, b) => b - a);
    for (const idx of sortedIndices) {
      this.remainingDice.splice(idx, 1);
    }

    this.emit('move', {
      player: player.snapshot(),
      move,
      captured: capturedList
    });

    // 4. Check victory condition
    if (player.hasWon) {
      this.phase = PHASES.GAME_OVER;
      this.winner = player;
      this.remainingDice = [];
      this.legalMoves = [];
      this._addLog(
        player.factionId,
        `Victory! ${player.name} brought all 4 tokens to the Charkoni in ${this.turnNumber} turns.`
      );
      this.emit('gameOver', { winner: player.snapshot(), state: this.getState() });
      this.emit('stateChange', this.getState());
      return { move, captured: capturedList, winner: player.snapshot() };
    }

    // 5. Check remaining dice in the current turn
    if (this.remainingDice.length > 0) {
      this.legalMoves = generateLegalMoves(player, this.players, this.remainingDice);
      if (this.legalMoves.length > 0) {
        this.phase = PHASES.SELECT_MOVE;
        this.emit('stateChange', this.getState());
        return { move, captured: capturedList, winner: null };
      }
      this._addLog(
        player.factionId,
        `No legal moves for remaining die (${this.remainingDice[0]}).`
      );
      this.remainingDice = [];
    }

    // 6. End turn or grant bonus roll
    this._advanceTurn(this.bonusTurnEarned);
    return { move, captured: capturedList, winner: null };
  }

  /**
   * Computes the AI's preferred legal move for the current state.
   * @returns {object|null}
   */
  getRecommendedAIMove() {
    if (this.phase !== PHASES.SELECT_MOVE) return null;
    return chooseBestMove(this.legalMoves, this.currentPlayer, this.players);
  }

  /**
   * Advances to the next player or grants a bonus turn to the current player.
   * @param {boolean} grantBonus
   */
  _advanceTurn(grantBonus) {
    const prevPlayer = this.currentPlayer;
    this.legalMoves = [];
    this.remainingDice = [];
    this.phase = PHASES.AWAITING_ROLL;

    if (grantBonus) {
      prevPlayer.stats.bonusTurns += 1;
      this._addLog(prevPlayer.factionId, `${prevPlayer.name} earns a bonus roll!`);
    } else {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
      this.turnNumber += 1;
      this.consecutiveDoubles = 0;
    }

    this.bonusTurnEarned = false;
    this.emit('turnEnd', {
      nextPlayer: this.currentPlayer.snapshot(),
      bonus: grantBonus
    });
    this.emit('stateChange', this.getState());
  }

  _addLog(factionId, message) {
    const entry = {
      id: this.history.length + 1,
      turn: this.turnNumber,
      factionId,
      message
    };
    this.history.unshift(entry);
    if (this.history.length > 60) {
      this.history.pop();
    }
    this.emit('log', entry);
  }

  /**
   * Returns a full serializable snapshot of the game state for rendering or testing.
   */
  getState() {
    return {
      phase: this.phase,
      turnNumber: this.turnNumber,
      currentPlayerIndex: this.currentPlayerIndex,
      currentPlayer: this.currentPlayer.snapshot(),
      players: this.players.map((p) => p.snapshot()),
      lastRoll: this.lastRoll ? { ...this.lastRoll } : null,
      remainingDice: [...this.remainingDice],
      legalMoves: this.legalMoves.map((m) => ({ ...m })),
      winner: this.winner ? this.winner.snapshot() : null,
      history: this.history.slice(0, 25)
    };
  }
}
