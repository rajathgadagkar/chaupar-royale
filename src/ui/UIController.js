/**
 * @fileoverview Coordinates the GameEngine with DOM controls, ivory pip dice rendering,
 * split-dice move list, player progress, move log, bot pacing, and modals.
 * @author Rajath Gadagkar <rajathgadagkar@gmail.com>
 */

import { FACTIONS, SEAT_PRESETS } from '../config/boardConfig.js';
import { PHASES } from '../engine/GameEngine.js';

const PIP_LAYOUTS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

export class UIController {
  /**
   * @param {import('../engine/GameEngine.js').GameEngine} engine
   * @param {import('./BoardRenderer.js').BoardRenderer} boardRenderer
   * @param {import('./SoundEffects.js').SoundEffects} sound
   */
  constructor(engine, boardRenderer, sound) {
    this.engine = engine;
    this.boardRenderer = boardRenderer;
    this.sound = sound;
    this.aiTimer = null;

    this._cacheDom();
    this._bindEvents();
    this._renderSetupSeats(Number(this.el.playerCountSelect.value));
    this._renderState(this.engine.getState());
  }

  _cacheDom() {
    this.el = {
      turnBadge: document.getElementById('turnBadge'),
      turnNumber: document.getElementById('turnNumber'),
      playerRoster: document.getElementById('playerRoster'),
      dieA: document.getElementById('dieA'),
      dieB: document.getElementById('dieB'),
      diceSummary: document.getElementById('diceSummary'),
      rollBtn: document.getElementById('rollBtn'),
      movesContainer: document.getElementById('movesContainer'),
      movesHint: document.getElementById('movesHint'),
      chronicleList: document.getElementById('chronicleList'),
      soundToggleBtn: document.getElementById('soundToggleBtn'),
      newMatchBtn: document.getElementById('newMatchBtn'),
      rulesBtn: document.getElementById('rulesBtn'),
      setupModal: document.getElementById('setupModal'),
      playerCountSelect: document.getElementById('playerCountSelect'),
      seatConfigList: document.getElementById('seatConfigList'),
      startMatchBtn: document.getElementById('startMatchBtn'),
      closeSetupBtn: document.getElementById('closeSetupBtn'),
      rulesModal: document.getElementById('rulesModal'),
      closeRulesBtn: document.getElementById('closeRulesBtn'),
      victoryModal: document.getElementById('victoryModal'),
      victoryTitle: document.getElementById('victoryTitle'),
      victorySubtitle: document.getElementById('victorySubtitle'),
      victoryStats: document.getElementById('victoryStats'),
      rematchBtn: document.getElementById('rematchBtn')
    };
  }

  _bindEvents() {
    this.engine.on('stateChange', (state) => this._renderState(state));
    this.engine.on('roll', () => {
      this.sound.playDiceRoll();
      this._animateDice();
    });
    this.engine.on('move', ({ move, captured }) => {
      if (move.finishesPiece) {
        this.sound.playCrown();
      } else if (captured.length > 0) {
        this.sound.playCapture();
      } else {
        this.sound.playMove();
      }
    });
    this.engine.on('gameOver', ({ winner, state }) => {
      this.sound.playCrown();
      this._showVictoryModal(winner, state);
    });

    this.boardRenderer.onTokenClick = (pieceId) => {
      const state = this.engine.getState();
      if (state.phase !== PHASES.SELECT_MOVE || state.currentPlayer.isAI) return;
      const matching = state.legalMoves.filter((m) => m.pieceId === pieceId);
      if (matching.length === 1) {
        this.engine.applyMove(matching[0].id);
      } else if (matching.length > 1) {
        const combined = matching.find((m) => m.diceIndices.length === 2);
        this.engine.applyMove((combined || matching[0]).id);
      }
    };

    this.el.rollBtn.addEventListener('click', () => this._handleHumanRoll());

    this.el.soundToggleBtn.addEventListener('click', () => {
      const on = this.sound.toggle();
      this.el.soundToggleBtn.textContent = on ? 'Sound: On' : 'Sound: Off';
      this.el.soundToggleBtn.setAttribute('aria-pressed', String(on));
    });

    this.el.newMatchBtn.addEventListener('click', () => this._openModal(this.el.setupModal));
    this.el.closeSetupBtn.addEventListener('click', () => this._closeModal(this.el.setupModal));
    this.el.playerCountSelect.addEventListener('change', (e) => {
      this._renderSetupSeats(Number(e.target.value));
    });
    this.el.startMatchBtn.addEventListener('click', () => this._applySetupAndStart());

    this.el.rulesBtn.addEventListener('click', () => this._openModal(this.el.rulesModal));
    this.el.closeRulesBtn.addEventListener('click', () => this._closeModal(this.el.rulesModal));

    this.el.rematchBtn.addEventListener('click', () => {
      this._closeModal(this.el.victoryModal);
      this._openModal(this.el.setupModal);
    });

    document.addEventListener('keydown', (e) => {
      if (this._isAnyModalOpen()) {
        if (e.key === 'Escape') {
          this._closeModal(this.el.setupModal);
          this._closeModal(this.el.rulesModal);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        this._handleHumanRoll();
      } else if (e.key.toLowerCase() === 'm') {
        this.el.soundToggleBtn.click();
      } else if (e.key.toLowerCase() === 'n') {
        this._openModal(this.el.setupModal);
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const state = this.engine.getState();
        if (
          state.phase === PHASES.SELECT_MOVE &&
          !state.currentPlayer.isAI &&
          state.legalMoves[idx]
        ) {
          this.engine.applyMove(state.legalMoves[idx].id);
        }
      }
    });
  }

  _handleHumanRoll() {
    const state = this.engine.getState();
    if (state.phase === PHASES.AWAITING_ROLL && !state.currentPlayer.isAI) {
      this.engine.rollDice();
    }
  }

  _renderState(state) {
    this._clearAITimer();
    this.boardRenderer.render(state);
    this._renderHeader(state);
    this._renderRoster(state);
    this._renderDice(state);
    this._renderMoves(state);
    this._renderChronicle(state);

    if (state.phase !== PHASES.GAME_OVER && state.currentPlayer.isAI) {
      this._scheduleAITurn(state);
    }
  }

  _renderHeader(state) {
    const p = state.currentPlayer;
    this.el.turnNumber.textContent = `Turn ${state.turnNumber}`;
    this.el.turnBadge.innerHTML = `
      <span class="dot" style="background:${p.hex}"></span>
      <span>${p.name}${p.isAI ? ' (Bot)' : ''}</span>
    `;
  }

  _renderRoster(state) {
    this.el.playerRoster.innerHTML = '';
    for (const p of state.players) {
      const isActive =
        state.currentPlayer.factionId === p.factionId && state.phase !== PHASES.GAME_OVER;

      const card = document.createElement('div');
      card.className = `roster-card${isActive ? ' roster-card--active' : ''}`;
      card.style.setProperty('--faction-color', p.hex);

      card.innerHTML = `
        <div class="roster-card__top">
          <span class="roster-card__name">
            <span class="dot" style="background:${p.hex}"></span>
            ${p.name}
            <span class="tag">${p.isAI ? 'Bot' : 'Human'}</span>
          </span>
          <span class="roster-card__crowns">${p.finishedCount}/4 home</span>
        </div>
        <div class="progress-bar">
          <div class="progress-bar__fill" style="width:${p.progressPercent}%; background:${p.hex}"></div>
        </div>
        <div class="roster-card__meta">
          <span>${p.progressPercent}%</span>
          <span>${p.stats.captures} ${p.stats.captures === 1 ? 'capture' : 'captures'}</span>
        </div>
      `;
      this.el.playerRoster.appendChild(card);
    }
  }

  _renderDice(state) {
    const roll = state.lastRoll;
    const valA = roll ? roll.dieA : 6;
    const valB = roll ? roll.dieB : 6;

    this._renderSingleDie(this.el.dieA, valA, state.remainingDice.includes(valA));
    this._renderSingleDie(
      this.el.dieB,
      valB,
      state.remainingDice.length === 2 ||
        (state.remainingDice.length === 1 && state.remainingDice[0] === valB && valA !== valB)
    );

    if (!roll) {
      this.el.diceSummary.textContent = 'Press Space or Roll Dice';
    } else if (state.phase === PHASES.SELECT_MOVE) {
      const rem = state.remainingDice.join(', ');
      this.el.diceSummary.textContent = `Rolled ${roll.dieA} + ${roll.dieB} (left: ${rem})`;
    } else {
      this.el.diceSummary.textContent = `Last roll: ${roll.dieA} + ${roll.dieB}`;
    }

    const canHumanRoll = state.phase === PHASES.AWAITING_ROLL && !state.currentPlayer.isAI;
    this.el.rollBtn.disabled = !canHumanRoll;
    this.el.rollBtn.style.setProperty('--btn-accent', state.currentPlayer.hex);
    this.el.rollBtn.textContent = state.currentPlayer.isAI
      ? `${state.currentPlayer.name} moving...`
      : state.phase === PHASES.SELECT_MOVE
        ? 'Choose a move'
        : 'Roll Dice';
  }

  _renderSingleDie(dieEl, value, isAvailable) {
    dieEl.innerHTML = '';
    dieEl.classList.toggle('die--spent', !isAvailable);
    const activePips = new Set(PIP_LAYOUTS[value] || []);
    for (let i = 0; i < 9; i++) {
      const pip = document.createElement('span');
      pip.className = activePips.has(i) ? 'pip pip--on' : 'pip';
      dieEl.appendChild(pip);
    }
  }

  _animateDice() {
    [this.el.dieA, this.el.dieB].forEach((die) => {
      die.classList.remove('die--rolling');
      void die.offsetWidth;
      die.classList.add('die--rolling');
    });
  }

  _renderMoves(state) {
    this.el.movesContainer.innerHTML = '';

    if (state.phase === PHASES.GAME_OVER) {
      this.el.movesHint.textContent = `${state.winner.name} won the match.`;
      return;
    }

    if (state.phase !== PHASES.SELECT_MOVE) {
      this.el.movesHint.textContent = state.currentPlayer.isAI
        ? `${state.currentPlayer.name} is rolling...`
        : 'Roll to see available moves.';
      return;
    }

    if (state.currentPlayer.isAI) {
      this.el.movesHint.textContent = `${state.currentPlayer.name} is choosing a move...`;
      return;
    }

    this.el.movesHint.textContent =
      'Select a move below or click a highlighted piece on the board.';

    state.legalMoves.forEach((move, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'move-card';
      if (move.captures.length > 0) btn.classList.add('move-card--capture');
      if (move.finishesPiece) btn.classList.add('move-card--finish');

      const dieBadge =
        move.diceValues.length === 2
          ? `${move.diceValues[0]}+${move.diceValues[1]}`
          : `${move.diceValues[0]}`;

      const actionTitle =
        move.type === 'deploy'
          ? `Enter piece #${move.pieceLabel}`
          : move.finishesPiece
            ? `Finish piece #${move.pieceLabel} (+${move.distance})`
            : `Piece #${move.pieceLabel} (+${move.distance})`;

      const badges = [];
      if (move.captures.length > 0) badges.push('Capture');
      if (move.finishesPiece) badges.push('Home');
      else if (move.entersHomeLane) badges.push('Home lane');
      else if (move.isSafeLanding) badges.push('Safe');

      btn.innerHTML = `
        <div class="move-card__main">
          <span class="move-card__key">${idx + 1}</span>
          <span class="move-card__title">${actionTitle}</span>
        </div>
        <div class="move-card__tags">
          <span class="pill pill--die">${dieBadge}</span>
          ${badges.map((b) => `<span class="pill pill--accent">${b}</span>`).join('')}
        </div>
      `;

      btn.addEventListener('mouseenter', () => this.boardRenderer.highlightMoveTarget(move));
      btn.addEventListener('mouseleave', () => this.boardRenderer.clearHighlights());
      btn.addEventListener('click', () => {
        this.boardRenderer.clearHighlights();
        this.engine.applyMove(move.id);
      });

      this.el.movesContainer.appendChild(btn);
    });
  }

  _renderChronicle(state) {
    this.el.chronicleList.innerHTML = '';
    for (const entry of state.history.slice(0, 18)) {
      const li = document.createElement('li');
      li.className = 'chronicle__item';
      const color = FACTIONS[entry.factionId]?.hex || '#8f8579';
      li.innerHTML = `
        <span class="chronicle__dot" style="background:${color}"></span>
        <span class="chronicle__text">${entry.message}</span>
      `;
      this.el.chronicleList.appendChild(li);
    }
  }

  _scheduleAITurn(state) {
    this._clearAITimer();
    if (state.phase === PHASES.AWAITING_ROLL) {
      this.aiTimer = setTimeout(() => {
        if (this.engine.phase === PHASES.AWAITING_ROLL && this.engine.currentPlayer.isAI) {
          this.engine.rollDice();
        }
      }, 650);
    } else if (state.phase === PHASES.SELECT_MOVE) {
      this.aiTimer = setTimeout(() => {
        if (this.engine.phase === PHASES.SELECT_MOVE && this.engine.currentPlayer.isAI) {
          const best = this.engine.getRecommendedAIMove();
          if (best) {
            this.engine.applyMove(best.id);
          }
        }
      }, 720);
    }
  }

  _clearAITimer() {
    if (this.aiTimer) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
  }

  _renderSetupSeats(count) {
    const factions = SEAT_PRESETS[count] || SEAT_PRESETS[2];
    this.el.seatConfigList.innerHTML = '';

    factions.forEach((factionId, idx) => {
      const f = FACTIONS[factionId];
      const row = document.createElement('div');
      row.className = 'seat-row';
      row.innerHTML = `
        <div class="seat-row__label">
          <span class="dot" style="background:${f.hex}"></span>
          <strong>${f.name}</strong>
        </div>
        <select class="select-input" data-faction="${factionId}">
          <option value="human" ${idx === 0 ? 'selected' : ''}>Human</option>
          <option value="ai" ${idx > 0 ? 'selected' : ''}>Bot</option>
        </select>
      `;
      this.el.seatConfigList.appendChild(row);
    });
  }

  _applySetupAndStart() {
    const selects = this.el.seatConfigList.querySelectorAll('select[data-faction]');
    const playersConfig = Array.from(selects).map((sel) => ({
      factionId: sel.dataset.faction,
      isAI: sel.value === 'ai'
    }));

    this._closeModal(this.el.setupModal);
    this._closeModal(this.el.victoryModal);
    this.engine.startNewGame(playersConfig);
  }

  _showVictoryModal(winner, state) {
    this.el.victoryTitle.textContent = `${winner.name} wins`;
    this.el.victorySubtitle.textContent = `Finished in ${state.turnNumber} turns (${winner.stats.captures} ${winner.stats.captures === 1 ? 'capture' : 'captures'}).`;

    const sorted = [...state.players].sort((a, b) => b.progressPercent - a.progressPercent);
    this.el.victoryStats.innerHTML = sorted
      .map(
        (p, idx) => `
        <div class="victory-row">
          <span>${idx + 1}. <span class="dot" style="background:${p.hex}"></span> ${p.name}</span>
          <span>${p.finishedCount}/4 home · ${p.progressPercent}% · ${p.stats.captures} cap</span>
        </div>
      `
      )
      .join('');

    this._openModal(this.el.victoryModal);
  }

  _openModal(modalEl) {
    modalEl.classList.add('modal--open');
    modalEl.setAttribute('aria-hidden', 'false');
  }

  _closeModal(modalEl) {
    modalEl.classList.remove('modal--open');
    modalEl.setAttribute('aria-hidden', 'true');
  }

  _isAnyModalOpen() {
    return (
      this.el.setupModal.classList.contains('modal--open') ||
      this.el.rulesModal.classList.contains('modal--open') ||
      this.el.victoryModal.classList.contains('modal--open')
    );
  }
}
