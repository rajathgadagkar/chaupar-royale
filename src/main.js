/**
 * @fileoverview Entry point for Chaupar Royale.
 * Bootstraps the pure GameEngine, 15x15 BoardRenderer, Web Audio synthesizer, and UIController.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import { GameEngine } from './engine/GameEngine.js';
import { BoardRenderer } from './ui/BoardRenderer.js';
import { SoundEffects } from './ui/SoundEffects.js';
import { UIController } from './ui/UIController.js';

document.addEventListener('DOMContentLoaded', () => {
  const boardElement = document.getElementById('boardGrid');
  if (!boardElement) return;

  const engine = new GameEngine({
    playersConfig: [
      { factionId: 'ruby', isAI: false },
      { factionId: 'emerald', isAI: true }
    ]
  });

  const boardRenderer = new BoardRenderer(boardElement);
  const sound = new SoundEffects();
  new UIController(engine, boardRenderer, sound);
});
