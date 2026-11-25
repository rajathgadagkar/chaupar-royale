/**
 * @fileoverview Token (Piece) state model for Chaupar Royale.
 * Tracks lifecycle across four mutually exclusive zones:
 *   - 'base'     (stepsTaken === -1)
 *   - 'track'    (stepsTaken 0..50)
 *   - 'homeLane' (stepsTaken 51..55)
 *   - 'finished' (stepsTaken === 56, inside the central Charkoni)
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import { MAX_STEPS, getTrackIndex, getHomeLaneIndex } from '../config/boardConfig.js';

export class Piece {
  /**
   * @param {string} factionId - Owning faction ('ruby' | 'amber' | 'emerald' | 'sapphire').
   * @param {number} index - Token index within the player's set (0..3).
   * @param {number} startIndex - Faction's entry square on the outer track.
   */
  constructor(factionId, index, startIndex) {
    this.id = `${factionId}-${index}`;
    this.factionId = factionId;
    this.index = index;
    this.label = index + 1;
    this.startIndex = startIndex;
    this.stepsTaken = -1; // -1 signifies resting inside the corner Sanctuary (base)
  }

  get zone() {
    if (this.stepsTaken < 0) return 'base';
    if (this.stepsTaken <= 50) return 'track';
    if (this.stepsTaken < MAX_STEPS) return 'homeLane';
    return 'finished';
  }

  get inBase() {
    return this.zone === 'base';
  }

  get onTrack() {
    return this.zone === 'track';
  }

  get inHomeLane() {
    return this.zone === 'homeLane';
  }

  get isFinished() {
    return this.zone === 'finished';
  }

  get trackIndex() {
    return getTrackIndex(this.startIndex, this.stepsTaken);
  }

  get homeLaneIndex() {
    return getHomeLaneIndex(this.stepsTaken);
  }

  get stepsRemaining() {
    return this.inBase ? MAX_STEPS + 1 : MAX_STEPS - this.stepsTaken;
  }

  /**
   * Deploys the piece from base onto its faction start castle.
   */
  deploy() {
    this.stepsTaken = 0;
  }

  /**
   * Advances an active piece by `distance` steps.
   * @param {number} distance
   */
  advance(distance) {
    if (this.inBase || this.isFinished) {
      throw new Error(`Cannot advance piece ${this.id} from zone '${this.zone}'.`);
    }
    const next = this.stepsTaken + distance;
    if (next > MAX_STEPS) {
      throw new Error(`Overshoot: piece ${this.id} cannot move ${distance} from ${this.stepsTaken}.`);
    }
    this.stepsTaken = next;
  }

  /**
   * Sends a captured piece back to its corner Sanctuary.
   */
  sendToBase() {
    this.stepsTaken = -1;
  }

  /**
   * Produces a lightweight immutable snapshot for UI rendering or serialization.
   */
  snapshot() {
    return {
      id: this.id,
      factionId: this.factionId,
      index: this.index,
      label: this.label,
      zone: this.zone,
      stepsTaken: this.stepsTaken,
      trackIndex: this.trackIndex,
      homeLaneIndex: this.homeLaneIndex,
      stepsRemaining: this.stepsRemaining
    };
  }
}
