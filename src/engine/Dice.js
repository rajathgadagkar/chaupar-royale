/**
 * @fileoverview Dual-dice roller with injectable RNG for deterministic testing.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

export class Dice {
  /**
   * @param {() => number} [rng] - Optional RNG returning a float in [0, 1).
   */
  constructor(rng = Math.random) {
    this.rng = rng;
    this.lastRoll = null;
  }

  /**
   * Rolls two fair six-sided dice.
   * @returns {{ dieA: number, dieB: number, sum: number, isDouble: boolean, hasSix: boolean }}
   */
  roll() {
    const dieA = Math.floor(this.rng() * 6) + 1;
    const dieB = Math.floor(this.rng() * 6) + 1;

    this.lastRoll = {
      dieA,
      dieB,
      sum: dieA + dieB,
      isDouble: dieA === dieB,
      hasSix: dieA === 6 || dieB === 6
    };

    return { ...this.lastRoll };
  }
}
