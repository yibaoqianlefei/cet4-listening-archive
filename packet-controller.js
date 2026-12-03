(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const dialog = get('opening');
  const packet = get('packet');
  const face = get('packet-object');
  const grip = get('tray-grip');
  const hint = get('pull-hint');
  const flip = get('packet-flip');
  const resetView = get('packet-reset');
  if (!dialog || !packet || !face || !grip || !hint) return;

  const boxSize = window.CET_BOX_SIZE;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const defaultHint = '按住右侧指槽向右拉出内盒，拉到位后松手。';
  const rearHint = '拖动纸盒旋转；回到正面后可拉出内盒。';
  const threshold = .76;
  const pitchLimit = 10;
  let paper = null;
  let opener = null;
  let view = null;
  let leaving = false;
  let pitch = 0;
  let yaw = 0;
  let fraction = 0;
  let rotation = null;
  let drag = null;
  let entry = null;
  let settling = 0;
  let warmup = null;
  let handoff = null;
  let fallbackMotion = 0;
  const autoRotation = window.CET_AUTO_ROTATION?.create({
    kind: 'packet', button: get('packet-auto-rotate'), element: packet,
    step(seconds) {
      if (!dialog.open || entry || leaving || rotation || drag) return;
      yaw += seconds * 2;
      showPose('auto');
    },
  });

  function say(text) {
    if (hint.textContent !== text) hint.textContent = text;
  }

  function closestAngle(current, target) {
    return target + 360 * Math.round((current - target) / 360);
  }

  function stopWarmup() {
    if (!warmup) return;
    warmup.stop?.();
    window.clearTimeout(warmup.expiry);
    warmup = null;
  }

  function scheduleWarmup(callback) {
    if (window.requestIdleCallback) {
      const task = window.requestIdleCallback(callback, { timeout: 180 });
      return () => window.cancelIdleCallback(task);
    }
    const task = window.setTimeout(callback, 36);
    return () => window.clearTimeout(task);
  }

  function prepare(selected) {
    if (!selected?.id || !boxSize || dialog.open || warmup?.id === selected.id) return;
    stopWarmup();
    const job = { id: selected.id };
    warmup = job;
    job.stop = scheduleWarmup(() => {
      if (job !== warmup || dialog.open) return;
      view ||= window.CET_PACKET_VIEW?.create(packet);
      job.stop = scheduleWarmup(() => {
        if (job === warmup && !dialog.open) view?.prepare(selected, boxSize);
      });
    });
    job.expiry = window.setTimeout(() => {
      if (job !== warmup || dialog.open) return;
      stopWarmup();
      view?.clear();
    }, 5200);
  }

  function cancelPreparation() {
    stopWarmup();
    if (!dialog.open) view?.clear();
  }

  function paintPose(posePitch, poseYaw, immediate) {
    face.style.setProperty('--pitch', `${posePitch}deg`);
    face.style.setProperty('--yaw', `${poseYaw}deg`);
    view?.rotate(posePitch, poseYaw, immediate);
  }

  function showPose(immediate = false) {
    pitch = Math.max(-pitchLimit, Math.min(pitchLimit, pitch));
    paintPose(pitch, yaw, immediate);
    const canPull = !entry && !leaving && Math.abs(yaw - closestAngle(yaw, 0)) <= 34;
    grip.disabled = !canPull;
    dialog.classList.toggle('can-pull', canPull);
    flip?.setAttribute('aria-pressed', String(Math.abs(yaw - closestAngle(yaw, 180)) < 32));
    if (!drag && !leaving) say(canPull ? defaultHint : rearHint);
  }

  function stopRotation() {
    const id = rotation?.id;
    rotation = null;
    face.classList.remove('turning');
    if (id === undefined) return;
    if (face.hasPointerCapture(id)) face.releasePointerCapture(id);
    autoRotation?.setPaused('gesture', false);
  }

  function cancelEntry() {
    if (!entry) return;
    cancelAnimationFrame(entry.frame);
    entry = null;
    packet.style.removeProperty('transform');
    dialog.classList.remove('is-entering');
    autoRotation?.setPaused('entry', false);
  }

  function setFacing(back) {
    if (drag || leaving) return;
    autoRotation?.pauseFor();
    if (entry) {
      entry.backAfter = back;
      return;
    }
    stopRotation();
    pitch = 0;
    yaw = closestAngle(yaw, back ? 180 : 0);
    showPose(reduced.matches);
  }

  function fillContents(selected) {
    function write(id, value) {
      const element = get(id);
      if (element) element.textContent = value;
    }
    let done = 0;
    const collection = selected === window.CET_CATALOG.collection;
    const print = window.CET_CATALOG.lettering(selected);
    try {
      if (!collection) {
        const saved = JSON.parse(localStorage.getItem(`${selected.storage}/v1`) || '{}');
        done = Object.values(saved.completed || {}).filter(Boolean).length;
      }
    } catch { /* Offline practice also works when browser storage is disabled. */ }
    write('packet-name', collection ? selected.label : selected.format.name + ' · ' + selected.label);
    write('spine-year', collection ? print.spine[0] : print.spine[1]);
    write('spine-month', print.spine[2]);
    write('spine-set', print.spine[3]);
    write('sheet-date', print.sheetLabel);
    write('packet-topic', selected.topic ?? '');
    const sheet = face.querySelector('.exam-sheet');
    sheet.querySelector('small').textContent = print.sheetHeader;
    sheet.querySelector('strong').textContent = print.sheetTitle;
    sheet.querySelector('p').textContent = collection ? '' : print.sections[0];
    face.querySelector('.case-label h2').textContent = collection ? print.imprint : '听力档案';
    write('packet-code', print.code);
    write('packet-stats', collection ? '' : `${selected.contents.length} 段听力　25 道题${done ? `　已练 ${done} 段` : ''}`);
    grip.setAttribute('aria-label', collection ? '从右侧指槽向右拖出收藏内盒，或按回车、空格抽出收藏页。' : '从右侧指槽向右拖出内盒。键盘按回车或空格抽卷。');
    get('packet-contents')?.replaceChildren(...(selected.contents || []).map(title => {
      const item = document.createElement('li');
      item.textContent = typeof title === 'string' ? title : title.title;
      return item;
    }));
  }

  function animateEntry(source) {
    if (!source || reduced.matches) return;
    const actualBox = source.yaw !== undefined || source.box === true;
    const fromPitch = Math.max(-pitchLimit, Math.min(pitchLimit, Number(source.pitch) || 0));
    const fromYaw = Number.isFinite(source.yaw) ? source.yaw : (actualBox ? 12 : 0);
    const host = packet.getBoundingClientRect();
    const assembly = face.querySelector('.box-assembly');
    const fallbackWidth = assembly.offsetWidth;
    const fallbackHeight = assembly.offsetHeight;
    const fallback = { left: (host.width - fallbackWidth) / 2, top: (host.height - fallbackHeight) / 2,
      width: fallbackWidth, height: fallbackHeight };
    const beginning = view?.bounds(fromPitch, fromYaw) || fallback;
    const ending = view?.bounds(0, 0) || fallback;
    const startX = (source.left ?? source.x) + source.width / 2 - host.left;
    const startY = (source.top ?? source.y) + source.height / 2 - host.top;
    const endX = ending.left + ending.width / 2;
    const endY = ending.top + ending.height / 2;
    const widthRatio = source.width / beginning.width;
    const heightRatio = source.height / beginning.height;
    const uniform = Math.min(widthRatio, heightRatio);
    const range = scale => Math.min(4, Math.max(.05, scale));
    const startScaleX = range(actualBox ? widthRatio : uniform);
    const startScaleY = range(actualBox ? heightRatio : uniform);
    if (![startX, startY, startScaleX, startScaleY, endX, endY].every(Number.isFinite)) return;
    const duration = actualBox ? 1160 : 920;

    function curve(from, to, speed) {
      const difference = to - from;
      const sign = Math.sign(difference);
      const span = Math.abs(difference);
      const assumed = Number.isFinite(speed) ? speed * duration * sign : span * .26;
      const tangent = sign * Math.max(-span * .20, Math.min(span * 1.8, assumed));
      return t => from + (t * t * (3 - 2 * t)) * difference + (t * (1 - t) ** 2) * tangent;
    }

    const centerX = curve(startX, endX, source.vx);
    const centerY = curve(startY, endY, source.vy);
    const turnX = curve(fromPitch, 0, source.pitchVelocity);
    const turnY = curve(fromYaw, 0, source.yawVelocity);
    // Match both projected edges at the handoff, accounting for the turn's own effect on screen size.
    const sampleTime = 8;
    const soon = view?.bounds(turnX(sampleTime / duration), turnY(sampleTime / duration)) || fallback;
    const zoomX = curve(startScaleX, 1, (source.vw - startScaleX * (soon.width - beginning.width) / sampleTime) / beginning.width);
    const zoomY = curve(startScaleY, 1, (source.vh - startScaleY * (soon.height - beginning.height) / sampleTime) / beginning.height);
    const originX = host.width / 2;
    const originY = host.height / 2;
    const job = { frame: 0 };
    entry = job;
    autoRotation?.setPaused('entry', true);
    dialog.classList.add('is-entering');
    dialog.classList.remove('can-pull');
    grip.disabled = true;

    function render(t) {
      const vertical = turnX(t);
      const horizontal = turnY(t);
      paintPose(vertical, horizontal, true);
      const projection = view?.bounds() || fallback;
      const scaleX = zoomX(t);
      const scaleY = zoomY(t);
      const dx = centerX(t) - (originX + (projection.left + projection.width / 2 - originX) * scaleX);
      const dy = centerY(t) - (originY + (projection.top + projection.height / 2 - originY) * scaleY);
      packet.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`;
    }

    render(0);
    const started = performance.now();
    function next(now) {
      if (entry !== job) return;
      const progress = Math.min(1, Math.max(0, (now - started) / duration));
      render(progress);
      if (progress < 1) {
        job.frame = requestAnimationFrame(next);
        return;
      }
      cancelEntry();
      if (job.backAfter) setFacing(true);
      else showPose(true);
    }
    job.frame = requestAnimationFrame(next);
  }

  function pullLength() {
    if (view?.isActive()) return view.pullLength();
    const box = grip.getBoundingClientRect();
    const available = document.documentElement.clientWidth - (box.left + box.width / 2) - 8;
    return Math.max(38, Math.min(packet.clientWidth * .53, available));
  }

  function setPull(value, length = pullLength(), render = true) {
    fraction = Math.max(0, Math.min(1, value));
    packet.style.setProperty('--pull', fraction);
    packet.style.setProperty('--box-pull', fraction);
    packet.style.setProperty('--box-travel', `${fraction * length}px`);
    if (render) view?.pull(fraction);
  }

  function returnTray(length) {
    if (view?.isActive()) {
      setPull(0, length, false);
      view.returnTray(reduced.matches);
      return;
    }
    if (reduced.matches || !fraction) {
      setPull(0, length);
      return;
    }
    const start = fraction;
    let begun;
    function tick(now) {
      begun ??= now;
      const remaining = Math.max(0, 1 - (now - begun) / 230);
      setPull(start * remaining ** 3, length);
      if (remaining) settling = requestAnimationFrame(tick);
    }
    settling = requestAnimationFrame(tick);
  }

  function open(selected, button, sourceRect) {
    if (!selected?.id || dialog.open) return;
    stopWarmup();
    paper = selected;
    opener = button;
    leaving = false;
    pitch = 0;
    yaw = 0;
    setPull(0, 0);
    fillContents(selected);
    const source = sourceRect ?? button?.getBoundingClientRect();
    dialog.showModal();
    document.body.classList.add('viewing');
    button?.classList.add('picked');
    if (boxSize) {
      view ||= window.CET_PACKET_VIEW?.create(packet);
      view?.show(selected, boxSize);
    }
    autoRotation?.setActive(true);
    showPose(true);
    animateEntry(source);
    face.focus({ preventScroll: true });
  }

  function fallbackPaper(length, signal, done, onLift) {
    const assembly = face.querySelector('.box-assembly');
    const sheet = assembly.querySelector('.exam-sheet');
    const from = fraction;
    const initialTravel = from * length;
    const fullTravel = Math.max(initialTravel, assembly.offsetWidth * .96);
    const raised = assembly.offsetWidth * .17;
    const startYaw = yaw;
    const startPitch = pitch;
    const endYaw = closestAngle(yaw, 0);
    const start = performance.now();
    const lane = (value, begin, end) => {
      const part = Math.max(0, Math.min(1, (value - begin) / (end - begin)));
      return part * part * (3 - 2 * part);
    };
    function frame(now) {
      if (signal.aborted) return;
      const t = reduced.matches ? 1 : Math.min(1, (now - start) / 1070);
      const extract = lane(t, 0, .29);
      const lift = lane(t, .29, .59);
      if (lift > 0) onLift();
      const present = lane(t, .59, 1);
      const travel = initialTravel + (fullTravel - initialTravel) * extract;
      const progress = from + (1 - from) * extract;
      setPull(progress, progress ? travel / progress : 0, false);
      paintPose(startPitch * (1 - present), startYaw + (endYaw - startYaw) * present, true);
      sheet.style.transform = `translate3d(${-fullTravel * .54 * present}px, ${-assembly.offsetHeight * .025 * present}px, ${raised * lift}px)`;
      if (t < 1) fallbackMotion = requestAnimationFrame(frame);
      else fallbackMotion = requestAnimationFrame(() => {
        if (signal.aborted) return;
        const { left, right, top, bottom, width, height } = sheet.getBoundingClientRect();
        done({ rect: { left, top, width, height }, quad: [
          { x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom },
        ] });
      });
    }
    fallbackMotion = requestAnimationFrame(frame);
  }

  function reveal(length) {
    if (!paper || entry || leaving || grip.disabled) return;
    leaving = true;
    autoRotation?.setActive(false);
    grip.disabled = true;
    dialog.classList.remove('can-pull');
    dialog.classList.add('is-opening');
    if (flip) flip.disabled = true;
    if (resetView) resetView.disabled = true;
    const selected = paper;
    const transition = new AbortController();
    handoff = transition;
    const { signal } = transition;
    if (!fraction) window.CET_SOUND?.play('sleeve');
    let paperLifted = false;
    function onLift() {
      if (paperLifted || signal.aborted) return;
      paperLifted = true;
      window.CET_SOUND?.play('sheet');
    }
    const bridge = window.CET_PAPER_HANDOFF;
    try { bridge?.prepare?.(selected); } catch { /* Opening the sheet remains available if preloading fails. */ }
    const collection = selected === window.CET_CATALOG.collection;
    say(collection ? '正在从内盒抽出收藏页。' : '正在从内盒抽出试卷。');
    let navigated = false;
    function navigate({ fromSheet = false } = {}) {
      if (navigated || signal.aborted || paper !== selected || !dialog.open) return;
      navigated = true;
      if (collection) {
        const from=opener;
        dialog.close();
        reset();
        window.CET_COLLECTION.open(from);
        return;
      }
      const destination = `practice.html?paper=${encodeURIComponent(selected.id)}`;
      window.location.assign(destination + (fromSheet ? '#from-sheet' : ''));
    }
    function showPaper(geometry) {
      if (signal.aborted) return;
      say(collection ? '收藏页已展开。' : '试卷已打开，正在进入这套练习。');
      if (!bridge?.start) {
        navigate();
        return;
      }
      try {
        const targetRect = collection ? window.CET_COLLECTION.measure() : null;
        const continuation = bridge.start(selected, geometry, { signal, reducedMotion: reduced.matches, targetRect });
        if (typeof continuation?.then === 'function') continuation.then(() => navigate({ fromSheet: true }), () => navigate());
        else if (continuation !== true) navigate();
      } catch { navigate(); }
    }
    function useFallback() {
      if (!signal.aborted) fallbackPaper(length, signal, showPaper, onLift);
    }
    if (!view?.playOpen(reduced.matches, showPaper, useFallback, onLift)) {
      view?.clear();
      useFallback();
    }
  }

  function releaseDrag() {
    const old = drag;
    drag = null;
    packet.classList.remove('dragging');
    if (old) {
      if (grip.hasPointerCapture(old.id)) grip.releasePointerCapture(old.id);
      autoRotation?.setPaused('gesture', false);
    }
    return old;
  }

  function reset() {
    autoRotation?.setActive(false);
    if (handoff) {
      handoff.abort();
      handoff = null;
      try { window.CET_PAPER_HANDOFF?.cancel?.(); } catch { /* The local dialog still resets. */ }
    }
    cancelAnimationFrame(fallbackMotion);
    face.querySelector('.exam-sheet')?.style.removeProperty('transform');
    cancelAnimationFrame(settling);
    cancelEntry();
    stopWarmup();
    releaseDrag();
    stopRotation();
    view?.clear();
    dialog.classList.remove('is-opening', 'can-pull','collection-flight');
    document.body.classList.remove('viewing');
    if (flip) flip.disabled = false;
    if (resetView) resetView.disabled = false;
    leaving = false;
    setPull(0, 0);
    const previous = opener;
    paper = null;
    opener = null;
    previous?.classList.remove('picked');
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  }

  function putBack() {
    window.CET_SOUND?.silence();
    if (dialog.open) dialog.close();
    reset();
  }

  face.addEventListener('pointerdown', event => {
    if (entry || leaving || drag || rotation || !event.isPrimary || event.button !== 0) return;
    autoRotation?.setPaused('gesture', true);
    rotation = { id: event.pointerId, x: event.clientX, y: event.clientY, pitch, yaw, moved: false };
  });
  face.addEventListener('pointermove', event => {
    if (!rotation || rotation.id !== event.pointerId) return;
    const dx = event.clientX - rotation.x;
    const dy = event.clientY - rotation.y;
    if (!rotation.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      rotation.moved = true;
      face.classList.add('turning');
      face.setPointerCapture(event.pointerId);
    }
    yaw = rotation.yaw + dx * .66;
    pitch = rotation.pitch - dy * .45;
    showPose();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    face.addEventListener(type, event => {
      if (rotation?.id === event.pointerId && (type !== 'lostpointercapture' || event.target === face)) stopRotation();
    });
  }
  face.addEventListener('keydown', event => {
    if (leaving || drag || event.target !== face) return;
    if (entry) {
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        setFacing(event.key === 'End');
      }
      return;
    }
    switch (event.key) {
      case 'ArrowLeft': yaw -= 15; break;
      case 'ArrowRight': yaw += 15; break;
      case 'ArrowUp': pitch -= 7; break;
      case 'ArrowDown': pitch += 7; break;
      case 'Home': setFacing(false); break;
      case 'End': setFacing(true); break;
      default: return;
    }
    event.preventDefault();
    autoRotation?.pauseFor();
    showPose();
  });

  grip.addEventListener('pointerdown', event => {
    if (entry || leaving || drag || rotation || grip.disabled || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    autoRotation?.setPaused('gesture', true);
    cancelAnimationFrame(settling);
    setPull(0, 0);
    drag = { id: event.pointerId, start: event.clientX, length: pullLength() };
    packet.classList.add('dragging');
    grip.setPointerCapture(event.pointerId);
  });
  grip.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    setPull((event.clientX - drag.start) / drag.length, drag.length);
    if (fraction > .035 && !drag.sounded) {
      window.CET_SOUND?.play('sleeve');
      drag.sounded = true;
    }
    say(fraction >= threshold ? '内盒已拉到位，松手展开。' : defaultHint);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    grip.addEventListener(type, event => {
      if (drag?.id !== event.pointerId) return;
      const { length } = releaseDrag();
      if (type === 'pointerup' && fraction >= threshold) reveal(length);
      else {
        say(type === 'pointerup' && fraction > 0 ? '再向右拉一些，拉到位后松手。' : defaultHint);
        returnTray(length);
      }
    });
  }
  grip.addEventListener('click', event => {
    if (event.detail === 0 && !drag) reveal(pullLength());
  });

  flip?.addEventListener('click', () => setFacing(true));
  resetView?.addEventListener('click', () => setFacing(false));
  get('put-back')?.addEventListener('click', putBack);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    putBack();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open && paper) reset();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted && dialog.open) putBack();
  });

  window.CET_PACKET = { open, prepare, cancelPreparation };
})();
