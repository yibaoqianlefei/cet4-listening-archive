(() => {
  'use strict';
  const { sessions, papers, formats, collection } = window.CET_CATALOG;
  const index = document.getElementById('paper-index');
  const status = document.getElementById('cabinet-status');
  const buttons = new Map();
  const directory = document.getElementById('paper-fallback');
  const directoryToggle = directory.querySelector('summary');
  const allButton = document.getElementById('case-all');
  const allLabel = document.getElementById('case-all-label');
  const autoRotateButton = document.getElementById('cabinet-auto-rotate');
  const partButtons = Array.from(document.querySelectorAll('[data-part]'));
  let cabinet = null;
  let previousTap = null;

  function clearTaps() { previousTap = null; }

  function confirmTap(key, event) {
    const now = performance.now();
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

  function onButtonAction(button, action) {
    button.addEventListener('click', () => {
      clearTaps();
      action();
    });
  }
  function updateAllButton() {
    const openCount=partButtons.filter(button=>button.getAttribute('aria-pressed')==='true').length;
    const allOpen=openCount===partButtons.length;
    allButton.dataset.state=allOpen?'open':openCount?'mixed':'closed';
    allLabel.textContent=allOpen?'全关':'全开';
    allButton.setAttribute('aria-label',allOpen?'关闭全部柜门和抽屉':'打开全部柜门和抽屉');
  }
  function showSceneControls(available) {
    for (const button of [...partButtons,allButton,autoRotateButton,document.getElementById('case-reset')]) button.disabled = !available;
    document.getElementById('cabinet-canvas').classList.toggle('unavailable',!available);
    if (!available) directory.open = true;
  }
  directory.addEventListener('toggle', () => {
    clearTaps();
    directoryToggle.title = directory.open ? '收起取卷索引' : '展开取卷索引';
    cabinet?.setRotationPaused('directory', directory.open);
  });
  directory.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !directory.open) return;
    event.preventDefault();
    directory.open = false;
    directoryToggle.focus({ preventScroll: true });
  });
  window.addEventListener('blur', clearTaps);

  function node(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }
  function takePaper(id, rect) {
    const paper = id===collection.id ? collection : papers.find((item) => item.id === id);
    if (!paper) return;
    const button = buttons.get(id);
    const fromDirectory = directory.open;
    const focusTarget = fromDirectory ? directoryToggle : document.getElementById('cabinet-canvas');
    directory.open = false;
    const open = (origin) => window.CET_PACKET.open(paper, focusTarget || button, origin || rect);
    if (cabinet) cabinet.take(id, open, {revealFront:fromDirectory,prepare:()=>window.CET_PACKET.prepare?.(paper)});
    else { window.CET_SOUND?.play('carton'); open(); }
  }

  for (const format of formats) for (const session of sessions) {
    const group = node('section','paper-index-group');
    group.append(node('h3','paper-index-date',format.name + ' · ' + session.year + ' 年 ' + session.month + ' 月'));
    for (const paper of papers.filter((item) => item.session === session.id && item.format === format)) {
      const button = node('button','paper-index-row');
      button.type = 'button';
      button.dataset.id = paper.id;
      button.setAttribute('aria-label','取出' + format.name + ' ' + paper.label);
      button.append(node('span','paper-title',paper.shortLabel),node('small','paper-meta',paper.topic));
      onButtonAction(button, () => takePaper(paper.id, button.getBoundingClientRect()));
      group.append(button);
      buttons.set(paper.id, button);
    }
    index.append(group);
  }

  const collectionButton=document.getElementById('collection-index');
  buttons.set(collection.id,collectionButton);
  onButtonAction(collectionButton,()=>takePaper(collection.id,collectionButton.getBoundingClientRect()));

  try {
    cabinet = window.CET_CABINET_VIEW.create({
      canvas: document.getElementById('cabinet-canvas'), papers, autoRotateButton,
      onTake: takePaper,
      confirmTap, clearTaps,
      onAvailability: showSceneControls,
      onStatus: (text) => {status.textContent = text;},
      onPart: (id, open) => {
        const btn = document.querySelector('[data-part="' + id + '"]');
        btn?.setAttribute('aria-pressed', String(open));
        updateAllButton();
      }
    });
  } catch (error) {
    status.textContent = '当前浏览器未能显示立体柜，可从试卷目录取卷。';
    showSceneControls(false);
    console.warn('3D cabinet unavailable', error);
  }
  onButtonAction(document.getElementById('case-reset'), () => cabinet?.reset());
  onButtonAction(allButton, () => cabinet?.toggleAll());
  for (const button of partButtons) {
    button.setAttribute('aria-pressed','false');
    onButtonAction(button, () => cabinet?.toggle(button.dataset.part));
  }
  const packetDialog=document.getElementById('opening'), reviewDialog=document.getElementById('collection');
  function returnToDrawerOrShelf() {
    if(!packetDialog.open && !reviewDialog.open) cabinet?.putBack();
  }
  packetDialog.addEventListener('close',returnToDrawerOrShelf);
  reviewDialog.addEventListener('close',returnToDrawerOrShelf);
  window.addEventListener('pageshow', (event) => { if (event.persisted) returnToDrawerOrShelf(); });
})();
