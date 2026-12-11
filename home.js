(() => {
  'use strict';
  const { papers, collection } = window.CET_CATALOG;
  const canvas = document.getElementById('cabinet-canvas');
  const status = document.getElementById('cabinet-status');
  const fallback = document.getElementById('unavailable');
  let cabinet = null;
  let previousTap = null;
  function openBook(section) {
    location.assign(section==='writing' ? 'writing.html' : 'translation.html');
  }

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
    if (!available && !fallback.querySelector('a')) {
      for (const entry of document.querySelectorAll('.review-entries a')) {
        fallback.append(entry.cloneNode(true));
      }
      for (const paper of papers) {
        const link = document.createElement('a');
        link.href = 'practice.html?paper=' + encodeURIComponent(paper.id);
        link.textContent = paper.format.name + ' · ' + paper.label;
        fallback.append(link);
      }
    }
  }

  function takePaper(id) {
    const paper = id===collection.id ? collection : papers.find(item=>item.id===id);
    if (paper) cabinet.take(id, origin=>window.CET_PACKET.open(paper,canvas,origin),
      ()=>window.CET_PACKET.prepare?.(paper));
  }
  async function start() {
    cabinet = await window.CET_CABINET_VIEW.create({
      canvas, papers, onTake:takePaper, onRead:openBook, confirmTap, clearTaps,
      onAvailability:showAvailability, onStatus:text=>{status.textContent=text;}
    });
    showAvailability(true);
  }
  start().catch(error=>{
    showAvailability(false);
    console.warn('3D cabinet unavailable', error);
  });
  const opening=document.getElementById('opening'), review=document.getElementById('collection');
  function returnBox() {
    if(!opening.open && !review.open) cabinet?.putBack();
  }
  opening.addEventListener('close',returnBox);
  review.addEventListener('close',returnBox);
  window.addEventListener('blur',clearTaps);
  window.addEventListener('pageshow',event=>{if(event.persisted)returnBox();});
})();
