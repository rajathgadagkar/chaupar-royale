/**
 * @fileoverview Player model encapsulating faction metadata, human/AI control,
 * four tokens, and match statistics.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import { FACTIONS, MAX_STEPS, TOKENS_PER_PLAYER } from '../config/boardConfig.js';
import { Piece } from './Piece.js';

export class Player {
  /**
   * @param {string} factionId - Key in FACTIONS ('ruby' | 'amber' | 'emerald' | 'sapphire').
   * @param {{ name?: string, isAI?: boolean }} [options]
   */
  constructor(factionId, options = {}) {
    const faction = FACTIONS[factionId];
    if (!faction) {
      throw new Error(`Unknown faction: ${factionId}`);
    }

    this.factionId = factionId;
    this.faction = faction;
    this.name = options.name || faction.name;
    this.isAI = Boolean(options.isAI);

    this.pieces = Array.from(
      { length: TOKENS_PER_PLAYER },
      (_, idx) => new Piece(factionId, idx, faction.startIndex)
    );

    this.stats = {
      rolls: 0,
      captures: 0,
      capturedCount: 0,
      bonusTurns: 0
    };
  }

  getPieceById(pieceId) {
    return this.pieces.find((p) => p.id === pieceId) || null;
  }

  getPiecesInZone(zone) {
    return this.pieces.filter((p) => p.zone === zone);
  }

  getActivePieces() {
    return this.pieces.filter((p) => !p.inBase && !p.isFinished);
  }

  get finishedCount() {
    return this.pieces.filter((p) => p.isFinished).length;
  }

  get hasWon() {
    return this.finishedCount === TOKENS_PER_PLAYER;
  }

  /**
   * Overall completion percentage across all four tokens (0..100).
   */
  get progressPercent() {
    const total = this.pieces.reduce((sum, p) => sum + (p.inBase ? 0 : p.stepsTaken + 1), 0);
    const maxTotal = TOKENS_PER_PLAYER * (MAX_STEPS + 1);
    return Math.round((total / maxTotal) * 100);
  }

  snapshot() {
    return {
      factionId: this.factionId,
      name: this.name,
      isAI: this.isAI,
      hex: this.faction.hex,
      accent: this.faction.accent,
      emblem: this.faction.emblem,
      finishedCount: this.finishedCount,
      progressPercent: this.progressPercent,
      hasWon: this.hasWon,
      stats: { ...this.stats },
      pieces: this.pieces.map((p) => p.snapshot())
    };
  }
}
