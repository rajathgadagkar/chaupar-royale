/**
 * @fileoverview Renders the 15x15 royal cruciform Chaupar Royale board, stacked SVG tokens,
 * Safe Sanctuary star emblems, directional home-entry cues, and interactive destination previews.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import {
  FACTIONS,
  SAFE_TRACK_INDICES,
  TRACK_COORDS
} from '../config/boardConfig.js';

const HOME_TURN_ARROWS = {
  50: { faction: 'ruby', symbol: '→' },
  11: { faction: 'amber', symbol: '↓' },
  24: { faction: 'emerald', symbol: '←' },
  37: { faction: 'sapphire', symbol: '↑' }
};

const START_SQUARE_FACTION = {
  0: 'ruby',
  13: 'amber',
  26: 'emerald',
  39: 'sapphire'
};

export class BoardRenderer {
  /**
   * @param {HTMLElement} boardEl - The `.board-grid` container element.
   */
  constructor(boardEl) {
    this.boardEl = boardEl;
    this.trackCells = new Map();
    this.homeCells = new Map();
    this.baseSlots = new Map();
    this.charkoniZones = new Map();
    this.onTokenClick = null;

    this._buildBoard();
  }

  /**
   * Constructs the static 15x15 cruciform board DOM once.
   */
  _buildBoard() {
    this.boardEl.innerHTML = '';

    // 1. Four Corner Sanctuaries (6x6 each)
    for (const faction of Object.values(FACTIONS)) {
      const base = document.createElement('div');
      base.className = `sanctuary sanctuary--${faction.id}`;
      base.style.gridRow = `${faction.baseArea.rowStart} / ${faction.baseArea.rowEnd}`;
      base.style.gridColumn = `${faction.baseArea.colStart} / ${faction.baseArea.colEnd}`;
      base.setAttribute('data-faction', faction.id);

      const inner = document.createElement('div');
      inner.className = 'sanctuary__yard';

      const title = document.createElement('span');
      title.className = 'sanctuary__label';
      title.textContent = `${faction.emblem} ${faction.name}`;
      inner.appendChild(title);

      const slotsGrid = document.createElement('div');
      slotsGrid.className = 'sanctuary__slots';

      for (let i = 0; i < 4; i++) {
        const slot = document.createElement('div');
        slot.className = 'sanctuary__slot';
        slot.dataset.slotKey = `${faction.id}-${i}`;
        slotsGrid.appendChild(slot);
        this.baseSlots.set(`${faction.id}-${i}`, slot);
      }

      inner.appendChild(slotsGrid);
      base.appendChild(inner);
      this.boardEl.appendChild(base);
    }

    // 2. 52 Outer Perimeter Track Cells
    TRACK_COORDS.forEach(([row, col], idx) => {
      const cell = document.createElement('div');
      cell.className = 'tile tile--track';
      cell.style.gridRow = `${row + 1}`;
      cell.style.gridColumn = `${col + 1}`;
      cell.dataset.trackIndex = String(idx);

      if (SAFE_TRACK_INDICES.has(idx)) {
        cell.classList.add('tile--safe');
      }

      const startFaction = START_SQUARE_FACTION[idx];
      if (startFaction) {
        cell.classList.add(`tile--start-${startFaction}`);
        const badge = document.createElement('span');
        badge.className = 'tile__glyph tile__glyph--start';
        badge.textContent = '★';
        badge.title = `${FACTIONS[startFaction].name} Start Sanctuary`;
        cell.appendChild(badge);
      } else if (SAFE_TRACK_INDICES.has(idx)) {
        const star = document.createElement('span');
        star.className = 'tile__glyph tile__glyph--star';
        star.textContent = '✦';
        star.title = 'Safe Sanctuary (No Captures)';
        cell.appendChild(star);
      }

      const turnMeta = HOME_TURN_ARROWS[idx];
      if (turnMeta) {
        const arrow = document.createElement('span');
        arrow.className = `tile__glyph tile__glyph--arrow tile__glyph--${turnMeta.faction}`;
        arrow.textContent = turnMeta.symbol;
        arrow.title = `${FACTIONS[turnMeta.faction].name} Home Lane Entry`;
        cell.appendChild(arrow);
      }

      const stack = document.createElement('div');
      stack.className = 'tile__stack';
      cell.appendChild(stack);

      this.boardEl.appendChild(cell);
      this.trackCells.set(idx, { cell, stack });
    });

    // 3. Four 5-cell Colored Home Lanes
    for (const faction of Object.values(FACTIONS)) {
      faction.homeLaneCoords.forEach(([row, col], laneIdx) => {
        const cell = document.createElement('div');
        cell.className = `tile tile--home tile--home-${faction.id}`;
        cell.style.gridRow = `${row + 1}`;
        cell.style.gridColumn = `${col + 1}`;
        cell.dataset.homeKey = `${faction.id}-${laneIdx}`;

        const stack = document.createElement('div');
        stack.className = 'tile__stack';
        cell.appendChild(stack);

        this.boardEl.appendChild(cell);
        this.homeCells.set(`${faction.id}-${laneIdx}`, { cell, stack });
      });
    }

    // 4. Central 3x3 Charkoni (Home Crown Throne)
    const charkoni = document.createElement('div');
    charkoni.className = 'charkoni';
    charkoni.style.gridRow = '7 / 10';
    charkoni.style.gridColumn = '7 / 10';

    charkoni.innerHTML = `
      <svg class="charkoni__bg" viewBox="0 0 120 120" aria-hidden="true">
        <polygon points="0,0 60,60 0,120" fill="rgba(230,57,70,0.28)" />
        <polygon points="0,0 120,0 60,60" fill="rgba(244,162,97,0.28)" />
        <polygon points="120,0 120,120 60,60" fill="rgba(42,157,143,0.28)" />
        <polygon points="0,120 120,120 60,60" fill="rgba(58,134,255,0.28)" />
        <line x1="0" y1="0" x2="120" y2="120" stroke="rgba(212,175,55,0.45)" stroke-width="1.5"/>
        <line x1="120" y1="0" x2="0" y2="120" stroke="rgba(212,175,55,0.45)" stroke-width="1.5"/>
        <polygon points="60,40 76,60 60,80 44,60" fill="#141824" stroke="#d4af37" stroke-width="2"/>
        <text x="60" y="65" text-anchor="middle" fill="#f7d774" font-size="16" font-weight="700">♛</text>
      </svg>
    `;

    for (const faction of Object.values(FACTIONS)) {
      const zone = document.createElement('div');
      zone.className = `charkoni__zone charkoni__zone--${faction.id}`;
      charkoni.appendChild(zone);
      this.charkoniZones.set(faction.id, zone);
    }

    this.boardEl.appendChild(charkoni);
    this.charkoniEl = charkoni;
  }

  /**
   * Renders all pieces and active-turn highlights from an engine state snapshot.
   * @param {object} state
   */
  render(state) {
    this.clearHighlights();

    // Clear all dynamic token containers
    for (const slot of this.baseSlots.values()) slot.innerHTML = '';
    for (const { stack } of this.trackCells.values()) stack.innerHTML = '';
    for (const { stack } of this.homeCells.values()) stack.innerHTML = '';
    for (const zone of this.charkoniZones.values()) zone.innerHTML = '';

    // Mark active vs inactive sanctuaries
    const activeFactions = new Set(state.players.map((p) => p.factionId));
    this.boardEl.querySelectorAll('.sanctuary').forEach((el) => {
      const fId = el.getAttribute('data-faction');
      el.classList.toggle('sanctuary--inactive', !activeFactions.has(fId));
      el.classList.toggle(
        'sanctuary--active-turn',
        state.currentPlayer.factionId === fId && state.phase !== 'GAME_OVER'
      );
    });

    // Identify pieces that have at least one legal move right now (for direct board clicking)
    const movablePieceIds = new Set();
    if (state.phase === 'SELECT_MOVE' && !state.currentPlayer.isAI) {
      for (const m of state.legalMoves) {
        movablePieceIds.add(m.pieceId);
      }
    }

    // Place each piece in its current zone
    for (const player of state.players) {
      for (const piece of player.pieces) {
        const tokenEl = this._createTokenElement(piece, movablePieceIds.has(piece.id));

        if (piece.zone === 'base') {
          this.baseSlots.get(piece.id)?.appendChild(tokenEl);
        } else if (piece.zone === 'track') {
          this.trackCells.get(piece.trackIndex)?.stack.appendChild(tokenEl);
        } else if (piece.zone === 'homeLane') {
          this.homeCells.get(`${piece.factionId}-${piece.homeLaneIndex}`)?.stack.appendChild(tokenEl);
        } else if (piece.zone === 'finished') {
          this.charkoniZones.get(piece.factionId)?.appendChild(tokenEl);
        }
      }
    }

    // Adjust stack density classes for multi-token tiles
    for (const { stack } of this.trackCells.values()) {
      stack.classList.toggle('tile__stack--multi', stack.children.length > 1);
    }
    for (const { stack } of this.homeCells.values()) {
      stack.classList.toggle('tile__stack--multi', stack.children.length > 1);
    }
  }

  /**
   * Builds a tactile circular jewel token button.
   * @param {object} piece
   * @param {boolean} isSelectable
   */
  _createTokenElement(piece, isSelectable) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `token token--${piece.factionId}`;
    btn.dataset.pieceId = piece.id;
    btn.title = `${FACTIONS[piece.factionId].name} Token #${piece.label}`;
    btn.textContent = String(piece.label);

    if (isSelectable) {
      btn.classList.add('token--selectable');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onTokenClick) this.onTokenClick(piece.id);
      });
    } else {
      btn.tabIndex = -1;
    }

    return btn;
  }

  /**
   * Highlights the destination tile (and optional capture warning) when hovering a move option.
   * @param {object|null} move
   */
  highlightMoveTarget(move) {
    this.clearHighlights();
    if (!move) return;

    // Highlight source piece
    const sourceToken = this.boardEl.querySelector(`[data-piece-id="${move.pieceId}"]`);
    if (sourceToken) {
      sourceToken.classList.add('token--preview');
    }

    const isCapture = move.captures && move.captures.length > 0;
    const highlightClass = isCapture ? 'tile--target-capture' : 'tile--target';

    if (move.targetZone === 'track' && move.targetTrackIndex !== null) {
      this.trackCells.get(move.targetTrackIndex)?.cell.classList.add(highlightClass);
    } else if (move.targetZone === 'homeLane' && move.targetHomeLaneIndex !== null) {
      const factionId = move.pieceId.split('-')[0];
      this.homeCells
        .get(`${factionId}-${move.targetHomeLaneIndex}`)
        ?.cell.classList.add(highlightClass);
    } else if (move.targetZone === 'finished') {
      this.charkoniEl?.classList.add('charkoni--target');
    }
  }

  clearHighlights() {
    this.boardEl
      .querySelectorAll('.tile--target, .tile--target-capture')
      .forEach((el) => el.classList.remove('tile--target', 'tile--target-capture'));
    this.boardEl
      .querySelectorAll('.token--preview')
      .forEach((el) => el.classList.remove('token--preview'));
    this.charkoniEl?.classList.remove('charkoni--target');
  }
}
