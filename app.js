(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // --- Pointer Spotlight & Phosphor Halo (runs on all pages) ---
  const bezel = document.querySelector('.crt-bezel');
  const cards = document.querySelectorAll('.phosphor-card');

  if (!reducedMotion && finePointer) {
    const halo = document.createElement('div');
    halo.className = 'pointer-halo';
    halo.setAttribute('aria-hidden', 'true');
    document.body.appendChild(halo);

    let rafId = null;
    let lastX = 0;
    let lastY = 0;

    const updatePointer = () => {
      rafId = null;
      halo.style.left = `${lastX}px`;
      halo.style.top = `${lastY}px`;
      halo.style.opacity = '1';

      if (bezel) {
        const rect = bezel.getBoundingClientRect();
        bezel.style.setProperty('--px', `${lastX - rect.left}px`);
        bezel.style.setProperty('--py', `${lastY - rect.top}px`);
      }
    };

    document.addEventListener('pointermove', (e) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(updatePointer);
      }

      const interactive = e.target.closest('a, button');
      halo.classList.toggle('pointer-halo--active', Boolean(interactive));
    });

    document.addEventListener('pointerleave', () => {
      halo.style.opacity = '0';
    });

    cards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--cx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--cy', `${e.clientY - rect.top}px`);
      });
    });
  }

  // --- 404 Page Logic (exits cleanly on /, /about, /archive) ---
  const sectorGrid = document.getElementById('sector-grid');
  if (!sectorGrid) return;

  const TOTAL_SECTORS = 32;
  const CORRUPTED_SECTORS = new Map([
    [9, 'FRAG #1 (T1/S1): "Backup floppy labeled DO_NOT_FORMAT_84 is in the top drawer."'],
    [18, 'FRAG #2 (T2/S2): "Note to night shift: /archive and /about passed full CRC check."'],
    [27, 'FRAG #3 (T3/S3): "All 3 bad sectors mapped. System ready to return to /home."']
  ]);

  const KNOWN_ROUTES = [
    { path: '/', label: '/home', keywords: ['home', 'index', 'main', 'start', 'root'] },
    { path: '/archive', label: '/archive', keywords: ['archive', 'logs', 'log', 'files', 'history', 'old'] },
    { path: '/about', label: '/about', keywords: ['about', 'info', 'manual', 'help', 'doc'] }
  ];

  const requestedPathEl = document.getElementById('requested-path');
  const fuzzyContainer = document.getElementById('fuzzy-container');
  const dirLinks = Array.from(document.querySelectorAll('#dir-list .dir-link'));
  const salvageLog = document.getElementById('salvage-log');
  const integrityBadge = document.getElementById('integrity-badge');
  const audioToggle = document.getElementById('audio-toggle');
  const salvageNextBtn = document.getElementById('salvage-next-btn');
  const resetBtn = document.getElementById('reset-btn');

  let selectedDirIndex = 0;
  let audioEnabled = false;
  let audioCtx = null;
  const salvaged = new Set();

  const currentPath = window.location.pathname || '/';
  if (requestedPathEl) {
    requestedPathEl.textContent = currentPath;
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function findBestRouteMatch(rawPath) {
    const clean = rawPath.toLowerCase().replace(/^\/+|\/+$/g, '');
    if (!clean) return null;
    const lastSegment = clean.split('/').pop() || clean;

    let best = null;
    let bestScore = Infinity;

    for (const route of KNOWN_ROUTES) {
      const target = route.path.replace(/^\/+/, '') || 'home';
      const dist = levenshtein(lastSegment, target);
      if (dist < bestScore) {
        bestScore = dist;
        best = route;
      }
      for (const kw of route.keywords) {
        if (clean.includes(kw)) return route;
        const kwDist = levenshtein(lastSegment, kw);
        if (kwDist <= 2 && kwDist < bestScore) {
          bestScore = kwDist;
          best = route;
        }
      }
    }

    return bestScore <= 3 ? best : null;
  }

  const guess = findBestRouteMatch(currentPath);
  if (guess && fuzzyContainer) {
    fuzzyContainer.hidden = false;
    fuzzyContainer.textContent = 'AUTO-RECOVERY: Did you mean ';
    const link = document.createElement('a');
    link.href = guess.path;
    link.textContent = guess.label;
    fuzzyContainer.appendChild(link);
    fuzzyContainer.appendChild(document.createTextNode('?'));
  }

  function playTone(freq, durationMs, type = 'square', gainVal = 0.03) {
    if (!audioEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + durationMs / 1000);
  }

  function toggleAudio() {
    audioEnabled = !audioEnabled;
    if (audioToggle) {
      audioToggle.textContent = audioEnabled ? '[M] AUDIO: ON' : '[M] AUDIO: OFF';
      audioToggle.setAttribute('aria-pressed', String(audioEnabled));
    }
    if (audioEnabled) playTone(520, 60, 'square', 0.03);
  }

  if (audioToggle) audioToggle.addEventListener('click', toggleAudio);

  function updateDirSelection(nextIndex) {
    if (!dirLinks.length) return;
    selectedDirIndex = (nextIndex + dirLinks.length) % dirLinks.length;
    dirLinks.forEach((link, idx) => {
      link.dataset.selected = idx === selectedDirIndex ? 'true' : 'false';
    });
    playTone(300, 25, 'triangle', 0.02);
  }

  dirLinks.forEach((link, idx) => {
    link.addEventListener('mouseenter', () => {
      selectedDirIndex = idx;
      dirLinks.forEach((l, i) => {
        l.dataset.selected = i === idx ? 'true' : 'false';
      });
    });
  });

  function renderLog() {
    if (!salvageLog || !integrityBadge) return;
    integrityBadge.textContent = `${salvaged.size} / ${CORRUPTED_SECTORS.size} SALVAGED`;
    salvageLog.innerHTML = '';

    if (salvaged.size === 0) {
      const msg = document.createElement('div');
      msg.className = 'salvage-entry--muted';
      msg.textContent = 'AWAITING HEAD ALIGNMENT...';
      salvageLog.appendChild(msg);
      return;
    }

    for (const sectorId of salvaged) {
      const entry = document.createElement('div');
      entry.className = 'salvage-entry';
      entry.textContent = CORRUPTED_SECTORS.get(sectorId);
      salvageLog.appendChild(entry);
    }

    if (salvaged.size === CORRUPTED_SECTORS.size) {
      integrityBadge.textContent = 'DISK INTEGRITY: SALVAGED';
    }
  }

  function salvageSector(sectorId, btnEl) {
    if (!CORRUPTED_SECTORS.has(sectorId) || salvaged.has(sectorId)) {
      playTone(180, 35, 'square', 0.02);
      return;
    }

    const finishSalvage = () => {
      salvaged.add(sectorId);
      btnEl.classList.remove('sector-cell--bad', 'sector-cell--seeking');
      btnEl.classList.add('sector-cell--salvaged');
      btnEl.textContent = 'OK';
      btnEl.setAttribute('aria-label', `Sector ${sectorId + 1}: salvaged`);
      playTone(660, 80, 'square', 0.03);
      renderLog();
    };

    if (reducedMotion) {
      finishSalvage();
    } else {
      btnEl.classList.add('sector-cell--seeking');
      btnEl.textContent = '..';
      playTone(240, 45, 'sawtooth', 0.02);
      window.setTimeout(finishSalvage, 180);
    }
  }

  function buildSectorGrid() {
    sectorGrid.innerHTML = '';
    for (let i = 0; i < TOTAL_SECTORS; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.sector = String(i);
      const isBad = CORRUPTED_SECTORS.has(i);
      btn.className = `sector-cell ${isBad ? 'sector-cell--bad' : 'sector-cell--ok'}`;
      btn.textContent = isBad ? '?' : '·';
      btn.setAttribute(
        'aria-label',
        isBad ? `Sector ${i + 1}: corrupted, activate to salvage` : `Sector ${i + 1}: healthy`
      );
      btn.addEventListener('click', () => salvageSector(i, btn));
      sectorGrid.appendChild(btn);
    }
  }

  function salvageNextCorrupted() {
    for (const sectorId of CORRUPTED_SECTORS.keys()) {
      if (!salvaged.has(sectorId)) {
        const btn = sectorGrid.querySelector(`[data-sector="${sectorId}"]`);
        if (btn) {
          btn.focus();
          salvageSector(sectorId, btn);
        }
        return;
      }
    }
  }

  function resetDisk() {
    salvaged.clear();
    buildSectorGrid();
    renderLog();
    playTone(220, 50, 'triangle', 0.025);
  }

  if (salvageNextBtn) salvageNextBtn.addEventListener('click', salvageNextCorrupted);
  if (resetBtn) resetBtn.addEventListener('click', resetDisk);

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const key = e.key.toLowerCase();
    const activeTag = document.activeElement?.tagName;

    if (key === 'arrowdown') {
      e.preventDefault();
      updateDirSelection(selectedDirIndex + 1);
    } else if (key === 'arrowup') {
      e.preventDefault();
      updateDirSelection(selectedDirIndex - 1);
    } else if (key === 'enter' && activeTag !== 'BUTTON' && activeTag !== 'A') {
      e.preventDefault();
      const target = dirLinks[selectedDirIndex];
      if (target) window.location.assign(target.getAttribute('href'));
    } else if (key === '1') {
      window.location.assign('/');
    } else if (key === '2') {
      window.location.assign('/archive');
    } else if (key === '3') {
      window.location.assign('/about');
    } else if (key === 's') {
      e.preventDefault();
      salvageNextCorrupted();
    } else if (key === 'm') {
      e.preventDefault();
      toggleAudio();
    } else if (key === 'r') {
      e.preventDefault();
      resetDisk();
    }
  });

  buildSectorGrid();
  renderLog();
})();
