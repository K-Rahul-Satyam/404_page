export class GameHUD {
  constructor() {
    this.battleHud = document.getElementById('battle-hud');
    this.introCaption = document.getElementById('intro-caption');
    this.skipBtn = document.getElementById('skip-intro-btn');
    this.skipGameBtn = document.getElementById('skip-game-btn');

    this.playerHpBar = document.getElementById('player-hp-bar');
    this.playerHpText = document.getElementById('player-hp-text');
    this.bossHpBar = document.getElementById('boss-hp-bar');
    this.bossHpText = document.getElementById('boss-hp-text');

    this.pauseScreen = document.getElementById('pause-screen');
    this.victoryScreen = document.getElementById('victory-screen');
    this.gameoverScreen = document.getElementById('gameover-screen');
    this.fallbackScreen = document.getElementById('fallback-screen');
    this.fallbackPath = document.getElementById('fallback-path');
    this.fallbackReason = document.getElementById('fallback-reason');

    this.joystickBase = document.getElementById('joystick-base');
    this.joystickKnob = document.getElementById('joystick-knob');
    this.touchAttack = document.getElementById('touch-attack');
    this.touchDodge = document.getElementById('touch-dodge');

    this.joyVec = { x: 0, y: 0 };
    this._initJoystick();
  }

  _initJoystick() {
    if (!this.joystickBase || !this.joystickKnob) return;
    let activeId = null;
    const maxRadius = 34;

    const updateStick = (clientX, clientY) => {
      const rect = this.joystickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.joyVec.x = dx / maxRadius;
      this.joyVec.y = dy / maxRadius;
    };

    const resetStick = () => {
      activeId = null;
      this.joystickKnob.style.transform = 'translate(-50%, -50%)';
      this.joyVec.x = 0;
      this.joyVec.y = 0;
    };

    this.joystickBase.addEventListener('pointerdown', (e) => {
      activeId = e.pointerId;
      this.joystickBase.setPointerCapture(activeId);
      updateStick(e.clientX, e.clientY);
    });

    this.joystickBase.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeId) return;
      updateStick(e.clientX, e.clientY);
    });

    this.joystickBase.addEventListener('pointerup', (e) => {
      if (e.pointerId === activeId) resetStick();
    });
    this.joystickBase.addEventListener('pointercancel', resetStick);
  }

  setIntroCaption() {
    if (this.introCaption) {
      this.introCaption.hidden = true;
    }
  }

  showIntroUI() {
    this.battleHud.hidden = true;
    this.skipBtn.hidden = false;
    if (this.skipGameBtn) this.skipGameBtn.hidden = true;
    this.pauseScreen.hidden = true;
    this.victoryScreen.hidden = true;
    this.gameoverScreen.hidden = true;
  }

  showBattleUI() {
    this.battleHud.hidden = false;
    this.skipBtn.hidden = true;
    if (this.skipGameBtn) this.skipGameBtn.hidden = false;
    this.introCaption.hidden = true;
    this.pauseScreen.hidden = true;
    this.victoryScreen.hidden = true;
    this.gameoverScreen.hidden = true;
  }

  updateHealth(playerHp, bossHp) {
    const p = Math.max(0, Math.round(playerHp));
    const b = Math.max(0, Math.round(bossHp));
    this.playerHpBar.style.width = `${p}%`;
    this.playerHpText.textContent = `${p}%`;
    this.bossHpBar.style.width = `${b}%`;
    this.bossHpText.textContent = `${b}%`;
  }

  setPaused(paused) {
    this.pauseScreen.hidden = !paused;
  }

  showVictory() {
    this.battleHud.hidden = true;
    this.victoryScreen.hidden = false;
  }

  showGameOver() {
    this.battleHud.hidden = true;
    this.gameoverScreen.hidden = false;
  }

  showFallback(reasonText) {
    this.skipBtn.hidden = true;
    this.introCaption.hidden = true;
    this.battleHud.hidden = true;
    this.fallbackScreen.hidden = false;
    if (this.fallbackPath) {
      this.fallbackPath.textContent = window.location.pathname || '/unknown';
    }
    if (reasonText && this.fallbackReason) {
      this.fallbackReason.textContent = reasonText;
    }
  }
}

