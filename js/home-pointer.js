(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (!reducedMotion && finePointer) {
    let rafId = null;
    let lastX = 0;
    let lastY = 0;

    const updateSpotlight = () => {
      rafId = null;
      document.body.style.setProperty('--px', `${lastX}px`);
      document.body.style.setProperty('--py', `${lastY}px`);
    };

    document.addEventListener('pointermove', (e) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateSpotlight);
      }
    });
  }

  // Catalogue category filter pills
  const pills = Array.from(document.querySelectorAll('.pill-btn'));
  const cards = Array.from(document.querySelectorAll('.disk-card'));
  const countEl = document.getElementById('catalogue-count');

  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const cat = pill.dataset.filter;
      pills.forEach((p) => p.classList.toggle('pill-btn--active', p === pill));
      let visible = 0;
      cards.forEach((card) => {
        const match = cat === 'all' || card.dataset.cat === cat;
        card.hidden = !match;
        if (match) visible++;
      });
      if (countEl) {
        countEl.textContent = `Showing ${visible} of ${cards.length} disks`;
      }
    });
  });

  // Search bar redirects to missing disk route (triggers 404 experience)
  const searchForm = document.getElementById('disk-search-form');
  const searchInput = document.getElementById('disk-search-input');
  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = searchInput.value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'missing-disk';
      window.location.assign(`/disks/${q}`);
    });
  }
})();
