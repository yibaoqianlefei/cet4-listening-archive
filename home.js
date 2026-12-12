(() => {
  'use strict';
  const canvas = document.getElementById('cabinet-canvas');
  const status = document.getElementById('cabinet-status');
  const fallback = document.getElementById('unavailable');
  let previousTap = null;
  function clearTaps() { previousTap = null; }

  function confirmTap(key, event) {
    // Rendering may delay event delivery on touch devices. Measure the taps at input time.
    const now = event.timeStamp;
    const type = event.pointerType || 'mouse';
    const tolerance = type === 'touch' ? 20 : 9;
    if (key && previousTap?.key === key && previousTap.type === type &&
        now - previousTap.time <= 480 &&
        Math.hypot(event.clientX - previousTap.x, event.clientY - previousTap.y) <= tolerance) {
      clearTaps();
      return true;
    }
    previousTap = key ? { key, type, time: now, x: event.clientX, y: event.clientY } : null;
    return false;
  }

  function showAvailability(available) {
    document.getElementById('room-loading').hidden = true;
    document.getElementById('room-map').hidden = !available;
    document.getElementById('room-weather').hidden = !available;
    document.getElementById('room-controls').hidden = !available;
    fallback.hidden = available;
    canvas.classList.toggle('unavailable', !available);
    if(!available)document.getElementById('walk-stick').hidden=true;
  }
  async function start() {
    await window.CET_CABINET_VIEW.create({
      canvas, confirmTap, clearTaps,
      onAvailability:showAvailability, onStatus:text=>{status.textContent=text;}
    });
    showAvailability(true);
  }
  start().catch(error=>{
    showAvailability(false);
    console.warn('3D cabinet unavailable', error);
  });
  window.addEventListener('blur',clearTaps);
})();
