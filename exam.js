(() => {
  'use strict';

  const lessons = window.CET_LISTENING;
  if (!Array.isArray(lessons) || !lessons.length) return;

  const find = (id) => document.getElementById(id);
  const scrollTop=()=>(window.CET_MOBILE_LANDSCAPE?.scroller ?? document.scrollingElement)
    .scrollTo({top:0,behavior:'instant'});
  const audio = find('exam-audio');
  const practiceAudio = find('audio');
  const practicePlayer = document.querySelector('.player');
  const confirm = find('exam-confirm');
  const paper = find('exam-paper');
  const map = find('exam-map');
  const letters = ['A', 'B', 'C', 'D'];
  const format = window.CET_PAPER.format;
  const groupNames = Object.fromEntries(format.sections.map((name,i) => ['Section ' + 'ABC'[i], name]));
  const questions = lessons.flatMap((lesson) => lesson.questions);
  const spanByGroup = new Map();
  for (const lesson of lessons) {
    if (!spanByGroup.has(lesson.group)) spanByGroup.set(lesson.group, []);
    spanByGroup.get(lesson.group).push(...lesson.questions);
  }

  const recording = window.CET_AUDIO_INFO ?? {};
  const isOriginalPaper = window.CET_PAPER.id === '202506-2';
  const durationFallback = recording.duration ?? (isOriginalPaper ? 1426.312 : lessons.at(-1).end + 15);
  const lastStage = recording.ending ?? (isOriginalPaper ? 1423.42 : durationFallback - 3);
  const stages = [
    { start: 0, title: '考前说明', detail: '原录音开场与 Section A 答题说明' },
    ...Array.from(spanByGroup, ([name, items]) => {
      const fallback = lessons.find(lesson => lesson.group === name).start;
      const starts = { 'Section B': recording.stageB ?? (isOriginalPaper ? 432.61 : fallback),
        'Section C': recording.stageC ?? (isOriginalPaper ? 840.04 : fallback) };
      return { start: starts[name] ?? fallback, title: name + ' · ' + groupNames[name],
        detail: `第 ${items[0].n}–${items.at(-1).n} 题` };
    }),
    { start: lastStage, title: '听力结束提示', detail: '录音播完后自动交卷' }
  ];
  const directions = recording.opening ?? (format.level === 6 ? [
    ['College English Test, Band Six. Part Two. Listening Comprehension. Section A. Directions.', '大学英语六级考试。第二部分，听力理解。A 节，答题说明。'],
    ['In this section, you will hear two long conversations. At the end of each conversation, you will hear four questions.', '本节有两篇长对话，每篇结束后将听到四个问题。'],
    ['Both the conversation and the questions will be spoken only once.', '对话和问题均只播放一遍。'],
    ['After you hear a question, you must choose the best answer from the four choices marked A, B, C and D. Then mark the corresponding letter on Answer Sheet 1 with a single line through the centre.', '听完问题，从四个选项中选出最佳答案，在答题卡 1 的对应字母中间划一条横线。'],
    ['Conversation One.', '第一篇长对话。']
  ] : [
    ['College English Test, Band Four. Part Two. Listening Comprehension. Section A. Directions.', '大学英语四级考试。第二部分，听力理解。A 节，答题说明。'],
    ['In this section, you will hear three news reports. At the end of each news report, you will hear two or three questions.', '本节有三篇短篇新闻。每篇新闻结束后，你将听到两到三个问题。'],
    ['Both the news report and the questions will be spoken only once.', '新闻和问题均只播放一遍。'],
    ['After you hear a question, you must choose the best answer from the four choices marked A, B, C and D. Then mark the corresponding letter on Answer Sheet 1 with a single line through the centre.', '听到问题后，请从 A、B、C、D 四个选项中选出最佳答案，并在答题卡 1 上用一条横线划过相应的字母。'],
    ['News Report One.', '第一篇新闻。']
  ]);

  const resultKey = window.CET_PAPER.storage + '/latest-exam';
  let lastResult = null;
  try {
    const saved = JSON.parse(localStorage.getItem(resultKey) || 'null');
    if (saved?.answers && typeof saved.answers === 'object') lastResult = saved;
  } catch {
    // The exam can still run when browser storage is restricted.
  }

  let phase = lastResult ? 'results' : 'ready';
  let answers = {};
  let submitDestination = 'results';
  let visibleStage = null;
  const mapButtons = new Map();

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function timestamp(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function showError(message = '') {
    const status = find('exam-error');
    status.textContent = message;
    status.hidden = !message;
  }

  function activeExam() {
    return phase === 'starting' || phase === 'running';
  }

  function showMode(mode) {
    const exam = mode === 'exam';
    if (exam) practiceAudio.pause();
    document.body.classList.toggle('exam-active', exam);
    find('practice-tools').hidden = exam;
    find('workspace').hidden = exam;
    practicePlayer.hidden = exam;
    find('exam-view').hidden = !exam;
    find('mode-practice').setAttribute('aria-pressed', String(!exam));
    find('mode-exam').setAttribute('aria-pressed', String(exam));
    scrollTop();
  }

  function renderPhase() {
    find('exam-start').disabled = phase === 'starting';
    find('exam-start').textContent = phase === 'starting' ? '准备录音…' : '开始考试';
    find('exam-intro').hidden = phase !== 'ready';
    find('exam-prep').hidden = phase !== 'ready';
    find('exam-run').hidden = !activeExam();
    find('exam-results').hidden = phase !== 'results';
  }

  function renderDirections() {
    const blocks = directions.map(([english, chinese]) => {
      const row = element('div', 'exam-direction-pair');
      const line = element('p', 'exam-direction-en', english);
      line.lang = 'en';
      row.append(line, element('p', 'exam-direction-zh', chinese));
      return row;
    });
    find('exam-directions-text').replaceChildren(...blocks);
  }

  function renderPaper() {
    mapButtons.clear();
    const groups = [];
    const buttons = [];
    for (const [group, entries] of spanByGroup) {
      const section = element('section', 'exam-question-group');
      const heading = element('h3', 'exam-group-title', `${group} · ${groupNames[group]}`);
      heading.id = `exam-group-${group.at(-1).toLowerCase()}`;
      section.setAttribute('aria-labelledby', heading.id);
      section.append(heading);

      for (const question of entries) {
        const field = element('fieldset', 'exam-question');
        const legend = element('legend', 'exam-question-number', `${question.n}.`);
        field.id = `exam-question-${question.n}`;
        legend.tabIndex = -1;
        legend.setAttribute('aria-label', `第 ${question.n} 题`);
        field.append(legend);
        for (const [index, option] of question.options.entries()) {
          const label = element('label', 'exam-option');
          const input = element('input');
          input.type = 'radio';
          input.name = `exam-answer-${question.n}`;
          input.value = String(index);
          input.dataset.question = String(question.n);
          const text = element('span', 'exam-option-text', `${letters[index]}. ${option}`);
          text.lang = 'en';
          label.append(input, text);
          field.append(label);
        }
        section.append(field);

        const jump = element('button', 'exam-map-button', String(question.n));
        jump.type = 'button';
        jump.dataset.question = String(question.n);
        jump.setAttribute('aria-label', `第 ${question.n} 题，未答`);
        mapButtons.set(question.n, jump);
        buttons.push(jump);
      }
      groups.push(section);
    }
    paper.replaceChildren(...groups);
    map.replaceChildren(...buttons);
  }

  function updateAnswerCard() {
    for (const [number, button] of mapButtons) {
      const choice = letters[answers[number]];
      button.classList.toggle('is-answered', Boolean(choice));
      button.setAttribute('aria-label', `第 ${number} 题，${choice ? `已选 ${choice}` : '未答'}`);
    }
    find('exam-answer-count').textContent = `已答 ${Object.keys(answers).length} / ${questions.length} 题`;
  }

  function updatePlayback() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : durationFallback;
    const position = audio.currentTime;
    const stage = stages.findLast((entry) => position >= entry.start) ?? stages[0];
    const progress = find('exam-progress');
    progress.max = duration;
    progress.value = position;
    find('exam-time-text').textContent = `${timestamp(position)} / ${timestamp(duration)}`;
    if (stage !== visibleStage) {
      visibleStage = stage;
      find('exam-stage').textContent = stage.title;
      find('exam-stage-detail').textContent = stage.detail;
    }
  }

  async function begin() {
    if (phase !== 'ready') return;
    answers = {};
    visibleStage = null;
    paper.reset();
    updateAnswerCard();
    showError();
    practiceAudio.pause();
    audio.defaultPlaybackRate = 1;
    audio.playbackRate = 1;
    audio.currentTime = 0;
    phase = 'starting';
    renderPhase();
    updatePlayback();
    find('exam-stage').focus({ preventScroll: true });
    try {
      await audio.play();
      if (phase === 'starting') phase = 'running';
    } catch {
      if (phase !== 'starting') return;
      phase = 'ready';
      renderPhase();
      showError('录音未能播放。请检查本地 audio 文件夹，然后重新开始。');
      find('exam-start').focus();
    }
  }

  function results() {
    const submitted = lastResult.answers;
    const answered = questions.filter((question) => letters[submitted[question.n]]);
    const correct = answered.filter((question) => submitted[question.n] === question.answer).length;
    find('exam-score').textContent = `答对 ${correct} / ${questions.length} 题`;
    const label = lastResult.early ? '提前交卷' : '录音结束 · 自动交卷';
    find('exam-result-meta').textContent = `${label} · 已答 ${answered.length} 题 · 未答 ${questions.length - answered.length} 题`;

    const items = questions.map((question) => {
      const choice = letters[submitted[question.n]];
      const status = !choice ? '未答' : submitted[question.n] === question.answer ? '正确' : '错误';
      const row = element('details', 'exam-review-item');
      const summary = element('summary', 'exam-review-summary');
      summary.append(element('span', 'exam-review-number', `第 ${question.n} 题`));
      summary.append(element('span', 'exam-review-state', `${status} · ${choice ? `你的答案 ${choice} · ` : ''}正确答案 ${letters[question.answer]}`));
      const body = element('div', 'exam-review-body');
      const prompt = element('p', 'exam-review-en', question.en);
      prompt.lang = 'en';
      const rightAnswer = element('p', 'exam-review-en', `${letters[question.answer]}. ${question.options[question.answer]}`);
      rightAnswer.lang = 'en';
      body.append(prompt, element('p', null, question.zh), rightAnswer, element('p', null, question.note));
      row.append(summary, body);
      return row;
    });
    find('exam-review').replaceChildren(...items);
  }

  function submit(early) {
    if (!activeExam()) return;
    phase = 'results';
    audio.pause();
    if (confirm.open) confirm.close('finished');
    find('exam-resume').hidden = true;
    showError();
    lastResult = { answers: { ...answers }, early };
    try {
      localStorage.setItem(resultKey, JSON.stringify(lastResult));
    } catch {
      // The current result still appears before navigating away.
    }
    results();
    renderPhase();
    scrollTop();
    find('exam-result-title').focus({ preventScroll: true });
  }

  function askToSubmit(destination) {
    submitDestination = destination;
    const messages = {
      practice: '返回精听会结束本次考试，并按目前的作答交卷。',
      library: '返回试卷库会结束本次考试，并按目前的作答交卷。',
      results: '结束后会按目前的作答生成成绩。'
    };
    find('exam-confirm-copy').textContent = messages[destination];
    confirm.returnValue = '';
    confirm.showModal();
  }

  find('mode-exam').addEventListener('click', () => {
    if (find('exam-view').hidden) showMode('exam');
  });
  find('mode-practice').addEventListener('click', () => {
    if (find('exam-view').hidden) return;
    if (activeExam()) askToSubmit('practice');
    else showMode('practice');
  });
  find('exam-start').addEventListener('click', begin);
  find('exam-stop').addEventListener('click', () => askToSubmit('results'));
  for (const link of document.querySelectorAll('a[href="index.html"]')) {
    link.addEventListener('click', (event) => {
      if (!activeExam() || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      askToSubmit('library');
    });
  }
  find('exam-card-jump').addEventListener('click', () => {
    find('exam-answer-card').scrollIntoView({ block: 'start' });
    find('exam-card-title').focus({ preventScroll: true });
  });
  find('exam-retake').addEventListener('click', () => {
    phase = 'ready';
    renderPhase();
    showError();
    scrollTop();
    find('exam-start').focus({ preventScroll: true });
  });
  confirm.addEventListener('close', () => {
    if (confirm.returnValue !== 'confirm' || !activeExam()) return;
    submit(true);
    if (submitDestination === 'library') location.assign('index.html');
    if (submitDestination === 'practice') {
      showMode('practice');
      find('mode-practice').focus();
    }
  });

  paper.addEventListener('submit', (event) => event.preventDefault());
  paper.addEventListener('change', (event) => {
    const input = event.target;
    if (!activeExam() || !input.dataset.question) return;
    answers[input.dataset.question] = Number(input.value);
    updateAnswerCard();
  });
  map.addEventListener('click', (event) => {
    const number = event.target.closest('button')?.dataset.question;
    if (!number) return;
    const field = find(`exam-question-${number}`);
    field.scrollIntoView({ block: 'start' });
    field.querySelector('legend').focus({ preventScroll: true });
  });

  audio.addEventListener('loadedmetadata', updatePlayback);
  audio.addEventListener('timeupdate', updatePlayback);
  audio.addEventListener('play', () => {
    find('exam-resume').hidden = true;
    showError();
  });
  audio.addEventListener('pause', () => {
    if (phase === 'running' && !audio.ended) find('exam-resume').hidden = false;
  });
  audio.addEventListener('ended', () => submit(false));
  audio.addEventListener('error', () => {
    if (phase === 'running') {
      showError('录音播放中断。请尝试继续播放，或结束本次考试。');
      find('exam-resume').hidden = false;
    }
  });
  find('exam-resume').addEventListener('click', async () => {
    if (phase !== 'running') return;
    try {
      await audio.play();
    } catch {
      showError('暂时无法恢复录音，请检查本地音频文件。');
    }
  });

  renderDirections();
  find('exam-question-total').textContent = questions.length + ' 道选择题';
  find('exam-duration-label').textContent = '录音约 ' + Math.round(durationFallback / 60) + ' 分钟';
  renderPaper();
  if (lastResult) results();
  renderPhase();
})();
