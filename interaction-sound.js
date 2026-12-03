(() => {
  'use strict';

  const controls = [...document.querySelectorAll('[data-archive-sound]')];
  const Audio = window.AudioContext || window.webkitAudioContext;
  const storageKey = 'listening-archive/sound';
  let enabled = true, context, master;
  const buffers = new Map(), voices = new Map();
  let railVoice = null;
  try { enabled = localStorage.getItem(storageKey) !== 'off'; } catch {}

  function sync() {
    for (const button of controls) {
      button.hidden = !Audio;
      button.setAttribute('aria-pressed', String(enabled));
      button.title = enabled ? '关闭交互音效' : '开启交互音效';
    }
  }
  function unlock() {
    if (!enabled || !Audio) return;
    try {
      if (!context) {
        context = new Audio();
        master = context.createGain();
        master.gain.value = .42;
        master.connect(context.destination);
      }
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* A blocked audio device must never interrupt taking a paper. */ }
  }
  for (const type of ['pointerup', 'keydown', 'click']) document.addEventListener(type, unlock, { capture: true });
  function silence() {
    for (const voice of voices.values()) fadeOut(voice);
    voices.clear();
    if (railVoice) fadeOut(railVoice);
    railVoice = null;
  }
  for (const button of controls) button.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(storageKey, enabled ? 'on' : 'off'); } catch {}
    if (enabled) unlock();
    else silence();
    sync();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) silence(); });
  window.addEventListener('pagehide', silence);
  sync();

  // The long carton, sleeve and sheet gestures are shaped bands of friction.
  const materials = {
    carton: [.48, 1500, .24], sleeve: [.42, 2050, .22], sheet: [.54, 3200, .24]
  };
  function buffer(kind) {
    if (buffers.has(kind)) return buffers.get(kind);
    const recording = window.CET_CABINET_FOLEY?.[kind];
    if (recording) {
      const bytes = atob(recording);
      const clip = context.createBuffer(1, bytes.length / 2, 24000);
      const pcm = clip.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) {
        const sample = bytes.charCodeAt(2*i) | (bytes.charCodeAt(2*i+1) << 8);
        pcm[i] = (sample >= 32768 ? sample - 65536 : sample) / 32768;
      }
      buffers.set(kind, clip);
      return clip;
    }
    if (!materials[kind]) return null;
    const [length, cutoff, volume] = materials[kind];
    const rate = context.sampleRate, clip = context.createBuffer(1, Math.ceil(length * rate), rate);
    const pcm = clip.getChannelData(0);
    let smooth = 0, slow = 0, modulation = 0;
    for (let i = 0; i < pcm.length; i++) {
      const t = i / rate, phase = t / length, white = Math.random() * 2 - 1;
      modulation += .0015 * (white - modulation);
      smooth += (1 - Math.exp(-2 * Math.PI * cutoff / rate)) * (white - smooth);
      slow += (1 - Math.exp(-2 * Math.PI * cutoff * .17 / rate)) * (smooth - slow);
      const swell = Math.sin(Math.PI * phase) ** .8;
      const flutter = kind === 'sheet' ? .45 + .55 * Math.sin(phase * 12 + .6) ** 2 : 1;
      const friction = (smooth - slow) * swell * flutter * (1 + modulation * 9);
      pcm[i] = volume * 1.9 * friction;
    }
    buffers.set(kind, clip);
    return clip;
  }
  function startVoice(kind, loop = false) {
    const clip = buffer(kind);
    if (!clip) return null;
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = clip;
    source.loop = loop;
    source.playbackRate.value = .97 + .06*Math.random();
    volume.gain.value = loop ? 0 : 1;
    source.connect(volume).connect(master);
    const voice = { source, volume, start: context.currentTime };
    source.onended = () => {
      source.disconnect();
      volume.disconnect();
      if (voices.get(kind) === voice) voices.delete(kind);
    };
    source.start();
    return voice;
  }
  function fadeOut({ source, volume }) {
    const now = context.currentTime;
    const gain = volume.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else {
      const level = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(level, now);
    }
    gain.linearRampToValueAtTime(0, now + .025);
    source.stop(now + .028);
  }
  function canPlay() {
    return enabled && context && context.state !== 'closed' && !document.hidden;
  }
  function play(kind) {
    if (!canPlay()) return;
    const previous = voices.get(kind);
    // Simultaneously closing both doors of a pair should sound like one contact.
    if (previous && context.currentTime - previous.start < (kind === 'boxHover' ? .18 : .10)) return;
    if (previous) fadeOut(previous);
    const voice = startVoice(kind);
    if (voice) voices.set(kind, voice);
  }
  function drawerMotion(speed) {
    // Both drawers share a rail layer. Its loudness follows measured slide speed
    // through acceleration, damping and a reversal, including the zero crossing.
    if (speed < .035 || !canPlay()) {
      if (railVoice) fadeOut(railVoice);
      railVoice = null;
      return;
    }
    railVoice ||= startVoice('drawerRoll', true);
    if (!railVoice) return;
    const amount = Math.min(1, speed / 1.4), now = context.currentTime;
    railVoice.volume.gain.setTargetAtTime(.84 * amount, now, .035);
    railVoice.source.playbackRate.setTargetAtTime(.77 + .28 * amount, now, .05);
  }
  window.CET_SOUND = { play, drawerMotion, silence };
})();
