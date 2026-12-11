(() => {
  'use strict';
  const dialog = document.getElementById('collection');
  const panel = document.getElementById('collection-list');
  const status = document.getElementById('collection-status');
  const tabs = [...dialog.querySelectorAll('[role="tab"]')];
  let category = 'word', opener, player = null, frame = 0;

  function stop() {
    cancelAnimationFrame(frame);
    if (!player) return;
    const { audio, button } = player;
    player = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    button.setAttribute('aria-pressed','false');
  }
  function replay(item,paper,button) {
    const same = player?.button === button;
    stop();
    if (same) return;
    const audio = new Audio(paper.audio);
    player = { audio, button };
    status.textContent='';
    audio.playbackRate=.85;
    audio.currentTime=item.start;
    button.setAttribute('aria-pressed','true');
    function check() {
      if (player?.audio !== audio) return;
      if (audio.currentTime >= item.end || audio.ended) { stop(); return; }
      if (!audio.paused) frame=requestAnimationFrame(check);
    }
    audio.addEventListener('playing',()=>{ cancelAnimationFrame(frame); check(); });
    audio.addEventListener('timeupdate',()=>{
      if (player?.audio===audio && audio.currentTime>=item.end) stop();
    });
    function failed() {
      if (player?.audio!==audio) return;
      stop(); status.textContent='原声暂时无法播放，请再试一次。';
    }
    audio.addEventListener('error',failed);
    audio.play().catch(failed);
  }
  function node(tag, cls, value) {
    const el=document.createElement(tag);
    el.className=cls;el.textContent=value;return el;
  }
  function render() {
    stop(); panel.replaceChildren();status.textContent='';
    for(const tab of tabs) {
      const selected=tab.dataset.kind===category;
      tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
      if(selected)panel.setAttribute('aria-labelledby',tab.id);
    }
    let entries;
    try {entries=window.CET_FAVORITES.list(category);}
    catch {status.textContent='浏览器未能读取本地收藏。';return;}
    const heading=category==='word'?'词汇':'句子';
    if(!entries.length){
      panel.append(node('p','collection-empty',`还没有收藏的${heading}。在精听页点${heading}旁的 ☆，就能放进这里。`));
      return;
    }
    for(const item of entries) {
      const paper=window.CET_CATALOG.papers.find(p=>p.id===item.paper);
      if(!paper)continue;
      const row=node('article','collection-item','');
      const source=node('small','collection-source',paper.format.name+' · '+paper.label+' · '+item.title);
      const sentence=category==='sentence';
      const entry=node(sentence?'button':'div','collection-entry','');
      if(sentence) {
        entry.type='button'; entry.setAttribute('aria-label','重听原声 '+item.en);
        entry.setAttribute('aria-pressed','false');
        entry.addEventListener('click',()=>replay(item,paper,entry));
      }
      const english=node('span','collection-en',item.en);english.lang='en';
      entry.append(english,node('span','collection-zh',item.zh));
      const remove=node('button','collection-remove','移除');
      remove.type='button';remove.setAttribute('aria-label','移除收藏 '+item.en);
      remove.addEventListener('click',()=>{
        try{window.CET_FAVORITES.remove(item);render();dialog.querySelector('[aria-selected="true"]').focus();}
        catch{status.textContent='暂时无法移除这条收藏。';}
      });
      row.append(source,entry,remove);panel.append(row);
    }
  }
  for(const [i,tab] of tabs.entries()) {
    tab.addEventListener('click',()=>{category=tab.dataset.kind;render();});
    tab.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const next=tabs[e.key==='Home'?0:e.key==='End'?1:1-i];
      next.click();next.focus();
    });
  }
  document.getElementById('collection-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{stop();opener?.focus({preventScroll:true});});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('storage',e=>{if(dialog.open && (!e.key||e.key.startsWith(window.CET_FAVORITES.prefix)))render();});
  window.CET_COLLECTION={measure(){
    render();
    dialog.classList.add('measuring');
    const rect=window.CET_MOBILE_LANDSCAPE?.rect(dialog) ?? dialog.getBoundingClientRect();
    dialog.classList.remove('measuring');
    return rect;
  },open(from){
    if(dialog.open)return;
    opener=from;render();dialog.showModal();dialog.querySelector('[aria-selected="true"]').focus();
  }};
})();
