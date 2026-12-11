(() => {
  'use strict';

  const find = (id) => document.getElementById(id);
  const landscape=window.CET_MOBILE_LANDSCAPE;
  const rect=node=>landscape?.rect(node) ?? node.getBoundingClientRect();
  const lessons = window.CET_LISTENING;
  if (!Array.isArray(lessons) || !lessons.length) {
    const message = document.createElement('p');
    message.className = 'fatal';
    message.textContent = '听力材料未加载。请保留并解压完整的网站文件夹，再打开 index.html。';
    find('main-content').replaceChildren(message);
    return;
  }

  const storageKey = window.CET_PAPER.storage + '/v1';
  const view = {
    audio: find('audio'), play: find('play'), playLabel: find('play-label'),
    prev: find('prev-sentence'), next: find('next-sentence'),
    loop: find('loop'), rate: find('playback-rate'), seek: find('seek'), elapsed: find('current-time'), duration: find('duration'),
    canvas: find('waveform'), player: document.querySelector('.player'), title: find('lesson-title'),
    kind: find('lesson-kind'), questions: find('lesson-questions'), library: find('lesson-list'),
    libraryPanel: find('library'), workspace: find('workspace'), libraryToggleLabel: find('library-toggle-label'),
    libraryToggle: find('library-toggle'), status: find('audio-status'), progress: find('progress-label'), dots: find('progress-dots'),
    position: find('transcript-position'), transcript: find('transcript-body'), transcriptHeader: find('transcript-header'),
    hiddenTranscript: find('transcript-hidden'),
    studyLayout: find('study-layout'), supportPanel: find('support-panel'), supportToggle: find('support-toggle'),
    supportClose: find('support-close'), supportJump: find('support-jump'),
    modes: find('transcript-modes'), follow: find('follow'), vocab: find('vocab-list'), quiz: find('quiz-content'), badge: find('quiz-badge')
  };
  const state = { completed: {}, quiz: {}, lastLesson: null, position: null, rate: '0.85', mode: 'bilingual', follow: true, libraryOpen: false, supportOpen: true };
  try {
    Object.assign(state, JSON.parse(localStorage.getItem(storageKey) || '{}'));
  } catch {
    // Playback still works where the browser restricts local storage.
  }
  state.completed ||= {};
  state.quiz ||= {};
  if (![...view.rate.options].some((option) => option.value === state.rate)) state.rate = '0.85';
  if (!['bilingual', 'english', 'hidden'].includes(state.mode)) state.mode = 'bilingual';

  let lesson;
  let cues = [];
  let rows = [];
  let activeCue = -1;
  let loopCue = null;
  let pendingSeek = null;
  let frame = 0;
  let lastRecordedSecond = -1;
  let waveResolution = { width: 0, height: 0, ratio: 1 };

  const groupLabels = window.CET_PAPER.format.sections;
  const letters = ['A', 'B', 'C', 'D'];
  const make = (tag, className, content) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content !== undefined) el.textContent = content;
    return el;
  };

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // File URLs have browser-specific storage permissions.
    }
  }

  function clock(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function questionRange(item, suffix = '') {
    const first = item.questions[0].n;
    const last = item.questions.at(-1).n;
    return `${first}–${last}${suffix}`;
  }

  function renderLibrary() {
    const groups = new Map();
    for (const item of lessons) {
      if (!groups.has(item.group)) {
        const group = make('div', 'lesson-group');
        group.append(make('h3', 'lesson-group-title', `${item.group} · ${groupLabels['ABC'.indexOf(item.group.slice(-1))]}`));
        groups.set(item.group, group);
      }
      const selected = item.id === lesson.id;
      const done = Boolean(state.completed[item.id]);
      const button = make('button', 'lesson-link');
      button.type = 'button';
      button.dataset.lesson = item.id;
      button.title = item.title;
      if (selected) button.setAttribute('aria-current', 'true');
      button.setAttribute('aria-label', `${item.label}，${item.title}，第 ${questionRange(item, ' 题')}${done ? '，已练' : ''}`);
      button.append(make('span', 'lesson-name', item.title));
      button.append(make('span', done ? 'lesson-done' : 'lesson-range', done ? '✓' : questionRange(item)));
      groups.get(item.group).append(button);
    }
    view.library.replaceChildren(...groups.values());
    const count = lessons.filter((item) => state.completed[item.id]).length;
    view.progress.textContent = `已练 ${count} / ${lessons.length} 段`;
    view.dots.replaceChildren(...lessons.map((item) => make('span', state.completed[item.id] ? 'is-done' : '')));
  }

  function renderTranscript() {
    rows = cues.map((cue, index) => {
      const button = make('button', 'sentence');
      button.type = 'button';
      button.dataset.cue = String(index);
      button.dataset.kind = cue.question ? 'question' : 'material';
      const time = make('span', 'sentence-time', clock(cue.start - lesson.start));
      const english = make('span', 'sentence-en');
      english.lang = 'en';
      if (cue.question) time.append(make('span', 'sentence-question-number', `第 ${cue.question} 题`));
      if (cue.speaker) {
        const speaker = make('span', 'speaker', cue.speaker === 'W' ? '女' : '男');
        speaker.lang = 'zh-CN';
        english.append(speaker);
      }
      english.append(document.createTextNode(cue.en));
      button.append(time, english, make('span', 'sentence-zh', cue.zh));
      return button;
    });
    const split = lesson.sentences.length;
    const divider = make('h3', 'question-divider', '听力问题');
    const marked = rows.map((button,index) => {
      const line = make('div','favorite-line');
      line.append(button, favoriteButton('sentence', cues[index], index));
      return line;
    });
    view.transcript.replaceChildren(...marked.slice(0, split), divider, ...marked.slice(split));
  }

  function favoriteButton(kind, entry, index) {
    const item = { kind, index, paper:window.CET_PAPER.id, lesson:lesson.id, title:lesson.title, en:entry.en, zh:entry.zh };
    if (kind === 'sentence') Object.assign(item,{start:entry.start,end:entry.end});
    return window.CET_FAVORITES.makeButton(item,message => { find('favorite-feedback').textContent = message; });
  }

  function renderVocab() {
    view.vocab.replaceChildren(...lesson.vocab.map((entry,index) => {
      const block = make('div', 'vocab-entry');
      const term = make('p', 'vocab-en', entry.en);
      term.lang = 'en';
      block.append(term, make('p', 'vocab-zh', entry.zh), favoriteButton('word',entry,index));
      return block;
    }));
  }

  function getQuiz() {
    return (state.quiz[lesson.id] ||= { answers: {}, graded: false });
  }

  function renderQuiz() {
    const progress = getQuiz();
    const form = make('form');
    const listen = make('button', 'quiz-audio', '听本段问题');
    listen.type = 'button';
    listen.addEventListener('click', () => {
      clearLoop();
      seekTo(lesson.questionsStart);
      startAudio();
    });
    form.append(listen);

    for (const question of lesson.questions) {
      const field = make('div', 'quiz-question');
      const number = make('p', 'question-number', `第 ${question.n} 题`);
      const english = make('p', 'question-en', question.en);
      const chinese = make('p', 'question-zh', question.zh);
      english.lang = 'en';
      english.id = `question-${question.n}`;
      field.setAttribute('role', 'group');
      field.setAttribute('aria-labelledby', english.id);
      field.append(number, english, chinese);
      for (const [index, option] of question.options.entries()) {
        const label = make('label', 'quiz-option');
        const input = make('input');
        input.type = 'radio';
        input.name = `answer-${question.n}`;
        input.value = String(index);
        input.checked = progress.answers[question.n] === index;
        input.disabled = progress.graded;
        const text = make('span', null, `${letters[index]}. ${option}`);
        text.lang = 'en';
        if (progress.graded && index === question.answer) label.classList.add('is-correct');
        if (progress.graded && input.checked && index !== question.answer) label.classList.add('is-incorrect');
        label.append(input, text);
        field.append(label);
      }
      if (progress.graded) field.append(make('p', 'quiz-note', `答案 ${letters[question.answer]}。${question.note}`));
      form.append(field);
    }

    const actions = make('div', 'quiz-actions');
    const submit = make('button', 'quiz-submit', progress.graded ? '重做本段' : '检查答案');
    submit.type = 'submit';
    const updateSubmit = () => {
      const count = lesson.questions.filter((question) => Number.isInteger(progress.answers[question.n])).length;
      submit.disabled = !progress.graded && count < lesson.questions.length;
      view.badge.textContent = ` ${count}/${lesson.questions.length}`;
    };
    updateSubmit();
    form.addEventListener('change', (event) => {
      const input = event.target;
      if (!input.name?.startsWith('answer-')) return;
      progress.answers[input.name.slice(7)] = Number(input.value);
      updateSubmit();
      save();
    });

    if (progress.graded) {
      const score = lesson.questions.filter((question) => progress.answers[question.n] === question.answer).length;
      const result = make('p', 'quiz-result', `答对 ${score} / ${lesson.questions.length} 题`);
      result.tabIndex = -1;
      actions.append(result);
    }
    actions.append(submit);
    form.append(actions);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      if (progress.graded) state.quiz[lesson.id] = { answers: {}, graded: false };
      else progress.graded = true;
      save();
      renderQuiz();
      (view.quiz.querySelector('.quiz-result') ?? view.quiz.querySelector('.quiz-option input'))?.focus();
    });
    view.quiz.replaceChildren(form);
  }

  function notice(message = '') {
    view.status.textContent = message;
    view.status.hidden = !message;
  }

  function selectLesson(item, restore = false) {
    if (!item || item === lesson) return;
    view.audio.pause();
    lesson = item;
    cues = [...item.sentences, ...item.questions.map((question) => ({ ...question, question: question.n }))];
    activeCue = -1;
    lastRecordedSecond = -1;
    clearLoop();
    const canRestore = restore && state.position >= item.start && state.position < item.end - 1;
    state.lastLesson = item.id;
    state.position = canRestore ? state.position : item.start;
    view.title.textContent = item.title;
    view.title.title = item.title;
    view.kind.textContent = item.label;
    view.questions.textContent = `第 ${questionRange(item, ' 题')}`;
    const length = lesson.end - lesson.start;
    view.seek.max = String(length);
    view.duration.textContent = clock(length);
    renderLibrary();
    renderTranscript();
    renderVocab();
    renderQuiz();
    seekTo(state.position);
    save();
  }

  function setMode(mode) {
    state.mode = mode;
    view.studyLayout.dataset.mode = mode;
    view.transcript.dataset.mode = mode;
    view.transcript.hidden = mode === 'hidden';
    view.hiddenTranscript.hidden = mode !== 'hidden';
    for (const button of view.modes.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
    updatePosition(activeCue);
    if (mode !== 'hidden') followCue();
    save();
  }

  function cueAt(time) {
    if (time > lesson.textEnd + .16 && time < lesson.questionsStart - .07) return -1;
    const index = cues.findLastIndex((cue) => time >= cue.start - .07);
    return Math.max(0, index);
  }

  function updatePosition(index) {
    const cue = cues[index];
    const action = state.mode === 'hidden' ? '' : ' · 点击句子播放';
    if (!cue) view.position.textContent = '即将播放本段问题';
    else if (cue.question) view.position.textContent = `听力问题 · 第 ${cue.question} 题`;
    else view.position.textContent = `第 ${index + 1} / ${lesson.sentences.length} 句${action}`;
  }

  function followCue() {
    if (activeCue < 0 || !state.follow || state.mode === 'hidden') return;
    const row = rect(rows[activeCue]);
    const header = rect(view.transcriptHeader);
    const visibleTop = Math.max(0, header.bottom);
    const visibleBottom = rect(view.player).top;
    const tallRow = row.height > visibleBottom - header.height - 20;
    if (row.top >= visibleTop - 2 && (row.bottom <= visibleBottom - 8 || (tallRow && row.top <= visibleTop + 12))) return;
    const scroller=landscape?.scroller ?? document.scrollingElement;
    scroller.scrollTo({ top: Math.max(0, scroller.scrollTop + row.top - header.height - 10), behavior: 'instant' });
  }

  function updateWaveSize() {
    const {width,height}=rect(view.canvas);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    waveResolution = { width, height, ratio };
    view.canvas.width = Math.round(width * ratio);
    view.canvas.height = Math.round(height * ratio);
    if (lesson) paintWave(currentAudioTime());
  }

  function paintWave(time) {
    const { width, height, ratio } = waveResolution;
    if (width <= 0 || height <= 0) return;
    const context = view.canvas.getContext('2d');
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const wave = window.CET_WAVEFORM;
    const length = lesson.end - lesson.start;
    const progress = Math.max(0, Math.min(1, (time - lesson.start) / length));
    const bars = Math.max(1, Math.floor(width / 5.5));
    const gap = width / bars;
    const barWidth = Math.min(3, gap * .56);
    for (let index = 0; index < bars; index += 1) {
      const from = wave ? Math.floor((lesson.start + length * index / bars) * wave.rate) : 0;
      const to = wave ? Math.ceil((lesson.start + length * (index + 1) / bars) * wave.rate) : 0;
      let energy = 0;
      for (let sample = from; sample < to; sample += 1) energy += (wave.values[sample] || 0) ** 2;
      const strength = Math.sqrt(energy / Math.max(1, to - from));
      const size = Math.max(3, strength * height * .98 / 100);
      const x = gap * index + (gap - barWidth) / 2;
      context.fillStyle = index / bars < progress ? '#242424' : '#8c8c8c';
      context.beginPath();
      context.roundRect(x, (height - size) / 2, barWidth, size, barWidth / 2);
      context.fill();
    }
    if (progress > 0 && progress < 1) {
      context.fillStyle = '#101010';
      context.fillRect(width * progress, height * .1, 1, height * .8);
    }
  }

  function renderTime(time) {
    const position = Math.max(0, Math.min(lesson.end - lesson.start, time - lesson.start));
    const cue = cueAt(time);
    if (cue !== activeCue || !view.position.textContent) {
      if (activeCue >= 0) rows[activeCue]?.removeAttribute('aria-current');
      activeCue = cue;
      if (cue >= 0) rows[cue].setAttribute('aria-current', 'true');
      updatePosition(cue);
      view.prev.disabled = cue === 0;
      view.next.disabled = cue >= rows.length - 1;
      followCue();
    }
    const label = clock(position);
    view.elapsed.textContent = label;
    view.seek.value = String(position);
    view.seek.setAttribute('aria-valuetext', `${label} / ${clock(lesson.end - lesson.start)}`);
    paintWave(time);
  }

  function currentAudioTime() {
    return pendingSeek ?? view.audio.currentTime;
  }

  function seekTo(time) {
    const target = Math.max(lesson.start, Math.min(lesson.end, time));
    if (view.audio.readyState >= 1) {
      view.audio.currentTime = target;
      pendingSeek = null;
    } else {
      pendingSeek = target;
    }
    renderTime(target);
  }

  function clearLoop() {
    loopCue = null;
    view.loop.setAttribute('aria-pressed', 'false');
  }

  function playCue(index) {
    const cue = cues[index];
    if (!cue) return;
    if (loopCue !== null) loopCue = index;
    seekTo(cue.start);
    startAudio();
  }

  function toggleLoop() {
    if (loopCue !== null) {
      clearLoop();
      return;
    }
    loopCue = activeCue < 0 ? lesson.sentences.length : activeCue;
    view.loop.setAttribute('aria-pressed', 'true');
    const cue = cues[loopCue];
    if (currentAudioTime() >= cue.end || currentAudioTime() < cue.start) seekTo(cue.start);
  }

  function recordPosition(time, force = false) {
    if (time < lesson.start - .1 || time > lesson.end + .1) return;
    const second = Math.floor(time);
    if (force || second !== lastRecordedSecond) {
      state.position = Math.max(lesson.start, Math.min(lesson.end, time));
      lastRecordedSecond = second;
      save();
    }
  }

  function syncAudio() {
    if (!lesson || view.audio.seeking) return;
    const time = currentAudioTime();
    if (!view.audio.paused && loopCue !== null) {
      const cue = cues[loopCue];
      if (time >= cue.end || time < cue.start - .2) {
        seekTo(cue.start);
        return;
      }
    }
    if (time >= lesson.end && !view.audio.paused) {
      view.audio.pause();
      seekTo(lesson.end);
      recordPosition(lesson.end, true);
      state.completed[lesson.id] = true;
      save();
      renderLibrary();
    } else {
      renderTime(time);
      if (!view.audio.paused) recordPosition(time);
    }
  }

  async function startAudio() {
    if (currentAudioTime() >= lesson.end - .12) seekTo(lesson.start);
    try {
      await view.audio.play();
      notice();
    } catch (error) {
      if (error.name !== 'AbortError') notice('无法播放录音。请确认网站文件夹完整，再用 Edge 或 Chrome 打开。');
    }
  }

  function togglePlayback() {
    if (view.audio.paused) startAudio();
    else view.audio.pause();
  }

  function animate() {
    syncAudio();
    if (!view.audio.paused) frame = requestAnimationFrame(animate);
  }

  function updatePlaybackButtons(playing) {
    view.playLabel.textContent = playing ? '暂停' : '播放';
    view.play.setAttribute('aria-label', playing ? '暂停' : '播放');
    view.play.classList.toggle('is-playing', playing);
  }

  view.audio.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) seekTo(pendingSeek);
  });
  view.audio.addEventListener('play', () => {
    updatePlaybackButtons(true);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(animate);
  });
  view.audio.addEventListener('pause', () => {
    updatePlaybackButtons(false);
    cancelAnimationFrame(frame);
    if (lesson) recordPosition(currentAudioTime(), true);
  });
  view.audio.addEventListener('timeupdate', syncAudio);
  view.audio.addEventListener('seeked', syncAudio);
  view.audio.addEventListener('ended', () => {
    if (view.audio.currentTime < lesson.end - .2) return;
    state.completed[lesson.id] = true;
    save();
    renderLibrary();
  });
  view.audio.addEventListener('error', () => notice('本地录音未能加载。请确认 audio 文件夹与 index.html 放在同一个文件夹内。'));

  view.play.addEventListener('click', togglePlayback);
  view.prev.addEventListener('click', () => playCue(activeCue < 0 ? lesson.sentences.length - 1 : activeCue - 1));
  view.next.addEventListener('click', () => playCue(activeCue < 0 ? lesson.sentences.length : activeCue + 1));
  view.loop.addEventListener('click', toggleLoop);
  view.rate.addEventListener('change', () => {
    state.rate = view.rate.value;
    view.audio.playbackRate = Number(state.rate);
    save();
  });
  view.seek.addEventListener('input', () => {
    const target = lesson.start + Number(view.seek.value);
    clearLoop();
    seekTo(target);
    recordPosition(target, true);
  });
  view.follow.addEventListener('change', () => {
    state.follow = view.follow.checked;
    followCue();
    save();
  });
  view.modes.addEventListener('click', (event) => {
    const mode = event.target.closest('button')?.dataset.mode;
    if (mode) setMode(mode);
  });
  find('restore-subtitles').addEventListener('click', () => {
    setMode('bilingual');
    view.modes.querySelector('[data-mode="bilingual"]').focus();
  });
  view.transcript.addEventListener('click', (event) => {
    const row = event.target.closest('button[data-cue]');
    if (row) playCue(Number(row.dataset.cue));
  });

  function setLibraryOpen(open) {
    state.libraryOpen = open;
    view.libraryPanel.hidden = !open;
    view.workspace.classList.toggle('is-library-hidden', !open);
    view.libraryToggle.setAttribute('aria-expanded', String(open));
    view.libraryToggleLabel.textContent = open ? '隐藏目录' : '显示目录';
    save();
  }

  function setSupportOpen(open) {
    state.supportOpen = open;
    view.supportPanel.hidden = !open;
    view.supportJump.hidden = !open;
    view.studyLayout.classList.toggle('is-support-hidden', !open);
    view.supportToggle.setAttribute('aria-expanded', String(open));
    view.supportToggle.textContent = open ? '收起题目' : '显示题目';
    save();
  }

  function goToQuestions() {
    find('quiz-title').focus({ preventScroll: true });
    view.supportPanel.scrollIntoView({ block: 'start' });
  }
  view.supportToggle.addEventListener('click', () => {
    setSupportOpen(!state.supportOpen);
    if (state.supportOpen) goToQuestions();
  });
  view.supportJump.addEventListener('click', (event) => {
    event.preventDefault();
    goToQuestions();
  });
  view.supportClose.addEventListener('click', () => {
    setSupportOpen(false);
    view.supportToggle.focus();
  });
  view.libraryToggle.addEventListener('click', () => setLibraryOpen(!state.libraryOpen));
  view.library.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-lesson]');
    if (!button) return;
    selectLesson(lessons.find((item) => item.id === button.dataset.lesson));
    if (matchMedia('(max-width: 855px)').matches) {
      setLibraryOpen(false);
      view.libraryToggle.focus();
    } else {
      view.library.querySelector('[aria-current="true"]')?.focus();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (view.player.hidden || event.code !== 'Space' || event.repeat || event.target.closest?.('button, input, select, textarea, a, [contenteditable]')) return;
    event.preventDefault();
    togglePlayback();
  });
  window.addEventListener('pagehide', () => recordPosition(currentAudioTime(), true));

  view.rate.value = state.rate;
  view.audio.playbackRate = Number(state.rate);
  view.follow.checked = state.follow;
  selectLesson(lessons.find((item) => item.id === state.lastLesson) || lessons[0], true);
  setLibraryOpen(state.libraryOpen === true);
  setSupportOpen(state.supportOpen !== false);
  setMode(state.mode);
  new ResizeObserver(updateWaveSize).observe(view.canvas);
  updateWaveSize();
})();
