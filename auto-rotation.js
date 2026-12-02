(() => {
  'use strict';

  function rotationTime(time) {
    const rampLength = .22;
    if (time >= rampLength) return time - rampLength / 2;
    const progress = time / rampLength;
    return rampLength * progress ** 3 * (1 - progress / 2);
  }

  function create({ kind, button, element, step }) {
    const key = `cet4-archive/auto-rotation-${kind}`;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let choice = null;
    try {
      const saved = localStorage.getItem(key);
      if (saved === 'on' || saved === 'off') choice = saved === 'on';
    } catch { /* A blocked local file storage does not prevent rotation. */ }

    let active = false;
    let showing = true;
    let frameId = 0;
    let previous = null;
    let runningTime = 0;
    let delayTimer = 0;
    let resumeAt = 0;
    const holds = new Set();
    const label = button?.getAttribute('aria-label');
    const enabled = () => choice ?? !reduced.matches;

    function stopFrame() {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      previous = null;
      runningTime = 0;
    }

    function refresh() {
      const allowed = enabled();
      const ready = allowed && active && showing && !document.hidden && holds.size === 0;
      const delay = resumeAt - performance.now();
      const moving = ready && delay <= 0;
      if (button && button.getAttribute('aria-pressed') !== String(allowed)) {
        button.setAttribute('aria-pressed', String(allowed));
        if (label) button.title = `${label}（已${allowed ? '开' : '关'}）`;
      }
      if (button && button.dataset.rotating !== String(moving)) button.dataset.rotating = String(moving);
      if (delayTimer && (!ready || moving)) {
        window.clearTimeout(delayTimer);
        delayTimer = 0;
      }
      if (moving) {
        if (!frameId) {
          // A completed gesture delay can use the first frame to begin moving.
          if (previous === null && resumeAt > 0) previous = performance.now();
          frameId = requestAnimationFrame(tick);
        }
      } else {
        stopFrame();
        if (ready && !delayTimer) {
          delayTimer = window.setTimeout(() => { delayTimer = 0; refresh(); }, Math.ceil(delay));
        }
      }
    }

    function tick() {
      // A renderer may spend time compiling its first frame before this callback.
      const now = performance.now();
      frameId = 0;
      if (!active || !showing || document.hidden || !enabled() || holds.size || now < resumeAt) {
        refresh();
        return;
      }
      const seconds = previous === null ? 0 : Math.max(0, (now - previous) / 1000);
      previous = now;
      if (seconds) {
        // Integrate a short speed ramp instead of jumping to the cruising speed.
        const next = runningTime + seconds;
        step(rotationTime(next) - rotationTime(runningTime));
        runningTime = next;
      }
      refresh();
    }

    function setPaused(reason, paused) {
      if (paused === holds.has(reason)) return;
      if (paused) holds.add(reason);
      else holds.delete(reason);
      refresh();
    }

    function pauseFor(ms) {
      const time = performance.now() + ms;
      if (time <= resumeAt) return;
      resumeAt = time;
      if (delayTimer) window.clearTimeout(delayTimer);
      delayTimer = 0;
      refresh();
    }

    button?.addEventListener('click', () => {
      choice = !enabled();
      resumeAt = 0;
      try { localStorage.setItem(key, choice ? 'on' : 'off'); }
      catch { /* Keep the current preference for this page visit. */ }
      refresh();
    });
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pagehide', () => { showing = false; refresh(); });
    window.addEventListener('pageshow', () => { showing = true; refresh(); });
    reduced.addEventListener('change', refresh);
    if (element && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => setPaused('outside-viewport', !entry.isIntersecting)).observe(element);
    }
    refresh();

    return { setPaused, pauseFor, setActive(value) {
      if (active === value) return;
      active = value;
      if (!value) resumeAt = 0;
      refresh();
    } };
  }

  window.CET_AUTO_ROTATION = { create };
})();
