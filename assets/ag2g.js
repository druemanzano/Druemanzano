/* AG2G interactions. Small, dependency-free, deferred. Every effect is optional:
   the page reads and works the same with this file blocked. */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /** Adds .is-in once, the first time an element scrolls into view. */
  function initReveal(root) {
    const items = root.querySelectorAll('[data-ag2g-reveal]:not(.is-in)');
    if (!items.length) return;
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    items.forEach((el) => io.observe(el));
  }

  /** Pointer-steered 3D card. Eases toward the pointer on rAF and stops when idle. */
  function initTilt(root) {
    if (reduce || !finePointer) return;
    root.querySelectorAll('[data-ag2g-tilt]:not([data-ready])').forEach((stage) => {
      const card = stage.querySelector('.ag2g-tilt');
      if (!card) return;
      stage.dataset.ready = '';
      const max = 14;
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;

      const tick = () => {
        cx += (tx - cx) * 0.12;
        cy += (ty - cy) * 0.12;
        card.style.setProperty('--ry', `${(cx * max).toFixed(2)}deg`);
        card.style.setProperty('--rx', `${(-cy * max).toFixed(2)}deg`);
        card.style.setProperty('--gx', `${(50 + cx * 50).toFixed(1)}%`);
        card.style.setProperty('--gy', `${(50 + cy * 50).toFixed(1)}%`);
        raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

      stage.addEventListener('pointermove', (event) => {
        const rect = stage.getBoundingClientRect();
        tx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
        ty = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
        kick();
      }, { passive: true });
      stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); }, { passive: true });
    });
  }

  /** Feeds scroll progress (0 to 1) into --p so manifesto words light up in order. */
  function initScrub(root) {
    const blocks = [...root.querySelectorAll('[data-ag2g-scrub]:not([data-ready])')];
    if (!blocks.length || reduce) return;
    const visible = new Set();
    let raf = 0;

    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      visible.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const p = (vh * 0.88 - rect.top) / (rect.height + vh * 0.38);
        el.style.setProperty('--p', Math.min(1, Math.max(0, p)).toFixed(3));
      });
    };
    const onScroll = () => { if (!raf && visible.size) raf = requestAnimationFrame(update); };

    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target);
      onScroll();
    });
    blocks.forEach((el) => { el.dataset.ready = ''; el.style.setProperty('--p', '0'); io.observe(el); });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /** Counts a stat up from zero the first time it is seen. Keeps any prefix or suffix. */
  function initCount(root) {
    const nums = root.querySelectorAll('[data-ag2g-count]:not([data-ready])');
    if (!nums.length || reduce || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        const el = entry.target;
        const match = el.textContent.trim().match(/^(\D*)([\d.,]+)(.*)$/);
        if (!match) continue;
        const [, pre, raw, post] = match;
        const target = parseFloat(raw.replace(/,/g, ''));
        if (!isFinite(target)) continue;
        const decimals = (raw.split('.')[1] || '').length;
        const start = performance.now();
        const duration = 1400;
        const frame = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 4);
          el.textContent = pre + (target * eased).toFixed(decimals) + post;
          if (t < 1) requestAnimationFrame(frame);
          else el.textContent = pre + raw + post;
        };
        requestAnimationFrame(frame);
      }
    }, { threshold: 0.6 });
    nums.forEach((el) => { el.dataset.ready = ''; io.observe(el); });
  }

  /** 3D models: ask Shopify for its model viewer only on pages that actually have a model. */
  function initModels(root) {
    const model = root.querySelector('.ag2g-tilt model-viewer');
    if (!model) return;
    model.setAttribute('auto-rotate', '');
    model.setAttribute('camera-controls', '');
    model.setAttribute('interaction-prompt', 'none');
    if (customElements.get('model-viewer')) return;
    window.Shopify?.loadFeatures?.([{ name: 'model-viewer-ui', version: '1.0', onLoad: () => {} }]);
  }

  function init(root = document) {
    initModels(root);
    initReveal(root);
    initTilt(root);
    initScrub(root);
    initCount(root);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();

  // Theme editor: re-run when a section is added or re-rendered.
  document.addEventListener('shopify:section:load', (event) => init(event.target));
})();
