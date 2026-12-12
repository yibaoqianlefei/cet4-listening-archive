(() => {
  'use strict';

  const controls = [...document.querySelectorAll('[data-archive-sound]')];
  const Audio = window.AudioContext || window.webkitAudioContext;
  const storageKey = 'listening-archive/sound';
  let enabled = true, context, master;
  const buffers = new Map(), voices = new Map();
  let railVoice = null, rainVoice = null, entryVoice = null, raining = false, rainStopTimer = 0;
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
      if (context.state === 'running') syncRain();
      else context.resume().then(syncRain, () => {});
    } catch { /* A blocked audio device must never interrupt room interaction. */ }
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'click']) document.addEventListener(type, unlock, { capture: true });
  function silence() {
    for (const voice of voices.values()) fadeOut(voice);
    voices.clear();
    if (railVoice) fadeOut(railVoice);
    railVoice = null;
    if (entryVoice) fadeOut(entryVoice);
    entryVoice = null;
    stopRain(.075);
  }
  for (const button of controls) button.addEventListener('click', () => {
    enabled = !enabled;
    try { localStorage.setItem(storageKey, enabled ? 'on' : 'off'); } catch {}
    if (enabled) unlock();
    else silence();
    sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
    else syncRain();
  });
  window.addEventListener('pageshow', syncRain);
  window.addEventListener('pagehide', silence);
  sync();

  function switchClip(turnedOn){
    const rate=context.sampleRate;
    const clip=context.createBuffer(1,Math.ceil(.072*rate),rate);
    const pcm=clip.getChannelData(0);
    const snap=turnedOn ? .008 : .012;
    const frequency=turnedOn?1720:1390;
    let low=0,bright=0;
    const pulse=(t,decay)=>t<0?0:(1-Math.exp(-t*3700))*Math.exp(-t/decay);
    for(let i=0;i<pcm.length;i++){
      const t=i/rate,white=Math.random()*2-1;
      low+=.12*(white-low);
      bright+=.64*(white-bright);
      const strike=t-snap;
      const plastic=.31*(bright-low)*pulse(strike,.003);
      const housing=.19*Math.sin(2*Math.PI*frequency*strike)*pulse(strike,.0065);
      const contact=.19*Math.sin(2*Math.PI*(frequency+980)*(strike-.009))*pulse(strike-.009,.0034);
      const spring=.045*low*pulse(t,.003);
      pcm[i]=plastic+housing+contact+spring;
    }
    return clip;
  }
  function rainClip() {
    const rate = 24000, length = rate * 10, overlap = rate / 4;
    const clip = context.createBuffer(1, length, rate);
    const wash = new Float32Array(length + overlap);
    let fast = 0, slow = 0, swell = 0;
    for (let i = 0; i < wash.length; i++) {
      const white = Math.random() * 2 - 1;
      fast += .30 * (white - fast);
      slow += .024 * (fast - slow);
      swell += .00013 * (white - swell);
      wash[i] = .48 * (fast - slow) * (1 + 9 * swell);
    }
    const pcm = clip.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const mix = Math.min(1, i / overlap);
      pcm[i] = mix === 1 ? wash[i] : wash[i] * mix + wash[length + i] * (1 - mix);
    }
    // Occasional soft taps above the continuous wash, as heard through a window.
    for (let start = 0; start < length; start += Math.round(rate * (.025 + .14 * Math.random()))) {
      const pitch = 420 + 480 * Math.random(), level = .035 + .06 * Math.random();
      for (let i = 0; i < rate * .030; i++) {
        const t = i / rate, envelope = (1 - Math.exp(-t * 2900)) * Math.exp(-t * 240);
        const tap = Math.sin(2 * Math.PI * pitch * t) * .68 + (Math.random() * 2 - 1) * .32;
        pcm[(start + i) % length] += level * envelope * tap;
      }
    }
    return clip;
  }
  // Short metal contacts and the longer low resonance of a full-size timber leaf.
  // Mix the recorded transients with a synthesized body at the recording sample rate.
  function entryClip(kind) {
    const swing=kind==='entrySwing',shut=kind==='entryShut',rate=24000;
    const clip=context.createBuffer(1,Math.ceil(rate*(swing?1.2:shut?.48:.22)),rate);
    const pcm=clip.getChannelData(0);
    const strike=swing?null:buffer(shut?'woodShut':'doorRelease')?.getChannelData(0);
    const decay=(t,k)=>t<0?0:(1-Math.exp(-t*1700))*Math.exp(-k*t);
    let bass=0,mid=0,air=0;
    for(let i=0;i<pcm.length;i++){
      const t=i/rate,white=Math.random()*2-1;
      bass+=.036*(white-bass);mid+=.23*(white-mid);air+=.64*(white-air);
      if(swing){
        const edge=Math.min(1,i/180,(pcm.length-1-i)/180);
        pcm[i]=edge*(.27*bass+.068*(mid-bass)+.009*Math.sin(2*Math.PI*(273*t+.65*Math.sin(14*t))));
      }else{
        const k=t-(shut?.042:.085);
        const latch=(.36*(air-mid)+.13*Math.sin(2*Math.PI*1360*k))*decay(k,95);
        const body=shut?(.36*Math.sin(2*Math.PI*86*t)+.19*Math.sin(2*Math.PI*148*t)+.38*bass)*decay(t,15)
          :(.15*Math.sin(2*Math.PI*460*t)+.24*mid)*decay(t,56);
        pcm[i]=Math.tanh(.73*(strike?.[i]||0)+latch+body);
      }
    }
    return clip;
  }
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
    if(kind==='entryLatch'||kind==='entrySwing'||kind==='entryShut'){
      const clip=entryClip(kind);
      buffers.set(kind,clip);
      return clip;
    }
    if(kind==='lightSwitchOn'||kind==='lightSwitchOff'){
      const clip=switchClip(kind==='lightSwitchOn');
      buffers.set(kind,clip);
      return clip;
    }
    if (kind === 'roomRain') {
      const clip = rainClip();
      buffers.set(kind, clip);
      return clip;
    }
    return null;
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
  function fadeOut({ source, volume }, duration = .025) {
    const now = context.currentTime;
    const gain = volume.gain;
    holdGain(gain, now);
    gain.linearRampToValueAtTime(0, now + duration);
    source.stop(now + duration + .003);
  }
  function holdGain(gain, now) {
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else {
      const level = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(level, now);
    }
  }
  function canPlay() {
    return enabled && context && context.state !== 'closed' && !document.hidden;
  }
  function play(kind) {
    if (!canPlay()) return;
    const previous = voices.get(kind);
    // Simultaneously closing both doors of a pair should sound like one contact.
    if (previous && context.currentTime - previous.start < .10) return;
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
  function entryMotion(speed){
    if(speed<.045||!canPlay()){
      if(entryVoice)fadeOut(entryVoice,.055);
      entryVoice=null;
      return;
    }
    entryVoice ||= startVoice('entrySwing',true);
    const level=Math.min(1,speed),now=context.currentTime;
    entryVoice.volume.gain.setTargetAtTime(.84*level,now,.028);
    entryVoice.source.playbackRate.setTargetAtTime(.79+.24*level,now,.038);
  }
  function stopRain(duration) {
    clearTimeout(rainStopTimer);
    rainStopTimer = 0;
    if (rainVoice) fadeOut(rainVoice, duration);
    rainVoice = null;
  }
  function syncRain() {
    if (!raining || !canPlay() || context.state !== 'running') return;
    if (rainVoice && !rainStopTimer) return;
    clearTimeout(rainStopTimer);
    rainStopTimer = 0;
    rainVoice ||= startVoice('roomRain', true);
    const gain = rainVoice.volume.gain, now = context.currentTime;
    holdGain(gain, now);
    gain.setTargetAtTime(.62, now, .23);
  }
  function setRain(active) {
    if (raining === active) return;
    raining = active;
    if (active) syncRain();
    else if (rainVoice) {
      const gain = rainVoice.volume.gain, now = context.currentTime;
      holdGain(gain, now);
      gain.linearRampToValueAtTime(0, now + .65);
      rainStopTimer = setTimeout(() => stopRain(.025), 650);
    }
  }
  window.CET_SOUND = { play, drawerMotion, entryMotion, setRain, silence };
})();
