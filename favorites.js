(() => {
  'use strict';
  const prefix = 'cet-listening-archive/favorites/v1/';
  function key(item) {
    return prefix + [item.paper, item.lesson, item.kind, item.index].map(encodeURIComponent).join('/');
  }
  function has(item) {
    try { return localStorage.getItem(key(item)) !== null; } catch { return false; }
  }
  function remove(item) {
    localStorage.removeItem(key(item));
  }
  function list(kind) {
    const result = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(prefix)) continue;
      let item;
      try { item = JSON.parse(localStorage.getItem(k)); } catch { continue; }
      if (!item || item.kind !== kind || !item.en || !item.zh || key(item) !== k) continue;
      result.push(item);
    }
    return result.sort((a,b) => b.added - a.added);
  }
  function makeButton(item, report) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'favorite-mark';
    const noun = item.kind === 'word' ? '词汇' : '句子';
    function paint(saved) {
      button.setAttribute('aria-pressed',String(saved));
      button.setAttribute('aria-label',(saved ? '取消收藏' : '收藏') + noun + ' ' + item.en);
      button.title = saved ? '取消收藏' : '收藏' + noun;
      button.textContent = saved ? '★' : '☆';
    }
    button.dataset.favoriteKey = key(item);
    button.refreshFavorite = () => paint(has(item));
    button.refreshFavorite();
    button.addEventListener('click', () => {
      try {
        const saved = has(item);
        if (saved) remove(item);
        else localStorage.setItem(key(item),JSON.stringify({...item,added:Date.now()}));
        paint(!saved);
        report(saved ? '已取消收藏' : '已放入收藏档案盒');
      } catch { report('浏览器未能保存收藏，请检查本地存储设置。'); }
    });
    return button;
  }
  function refresh() {
    for (const button of document.querySelectorAll('[data-favorite-key]')) button.refreshFavorite();
  }
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',event => { if (!event.key || event.key.startsWith(prefix)) refresh(); });
  window.CET_FAVORITES = { prefix, list, remove, makeButton };
})();
