(() => {
  'use strict';

  const get = (id) => document.getElementById(id);
  const addScript = (file) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = file;
    script.onload = resolve;
    script.onerror = () => reject(new Error('无法载入 ' + file));
    document.head.append(script);
  });

  async function openPaper() {
    const id = new URLSearchParams(location.search).get('paper') || '202506-2';
    const paper = window.CET_CATALOG?.papers.find((entry) => entry.id === id);
    if (!paper) {
      get('paper-status').textContent = '请返回试卷库，选择已收录的听力试卷。';
      return;
    }
    window.CET_PAPER = paper;
    const heading = paper.format.name + '听力';
    document.title = heading + '精听 · ' + paper.label;
    document.querySelector('.brand h1').textContent = heading;
    get('exam-title').textContent = heading + '模拟考试';
    get('exam-view').setAttribute('aria-labelledby','exam-title');
    get('paper-label').textContent = paper.label;
    get('exam-paper-label').textContent = paper.label;
    try {
      for (const file of paper.files) await addScript(file);
      if (!Array.isArray(window.CET_LISTENING) || window.CET_LISTENING.length !== paper.contents.length) {
        throw new Error('听力内容不完整');
      }
      get('audio').src = paper.audio;
      get('exam-audio').src = paper.audio;
      get('workspace').hidden = false;
      document.querySelector('.player').hidden = false;
      await addScript('app.js');
      await addScript('exam.js');
      get('study-mode').hidden = false;
      get('practice-tools').hidden = false;
      get('paper-status').hidden = true;
    } catch {
      get('workspace').hidden = true;
      document.querySelector('.player').hidden = true;
      get('paper-status').textContent = '这套试卷的本地练习文件未能载入。请保留整个网站文件夹，再从试卷库进入。';
    }
  }

  openPaper().finally(() => window.CET_PAPER_HANDOFF?.arrive());
})();
