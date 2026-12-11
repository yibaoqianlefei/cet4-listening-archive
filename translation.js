(() => {
  "use strict";
  const { topics, groups, cards } = window.translationReview;
  const byId = new Map(cards.map(card => [card.id, card]));
  const groupById = new Map(groups.map(group => [group.id, group]));
  const rank = new Map(cards.map((card,i) => [card.id,i]));
  const names = Object.fromEntries(topics.map(([id, title]) => [id, title]));
  const modes = { writing:"默写", translation:"汉译英" };
  const storageKey = "cet4.translation.review.v2";
  const $ = selector => document.querySelector(selector);
  const area = $("#workspace");
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const norm = value => String(value).normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'").replace(/[‐‑–—]/g,"-").replace(/[.!?。！？]+$/g, "").trim().replace(/\s+/g," ");
  function freshState() {
    return { view:"practice", topic:"all", mode:"writing", marks:{writing:{}, translation:{}}, sessions:{} };
  }
  let state = freshState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && modes[saved.mode] && ["practice","library","mistakes","exam"].includes(saved.view) &&
        (saved.topic === "all" || names[saved.topic]) && saved.marks?.writing && saved.marks?.translation && saved.sessions) {
      state = saved;
    } else {
      const previous = JSON.parse(localStorage.getItem("cet4.translation.review.v1"));
      for (const card of cards) {
        if (previous?.marks?.[card.id] === "due") {
          state.marks.writing[card.id] = "due";
          state.marks.translation[card.id] = "due";
        }
      }
    }
  } catch { $("#storage-note").hidden = false; }
  // Old saves have mastery marks, but no reliable count of submitted mistakes.
  state.errorCounts ??= {writing:{}, translation:{}};
  function errorCount(id, mode) {
    return state.errorCounts[mode][id] || 0;
  }
  function recordError(id, mode) {
    state.errorCounts[mode][id] = errorCount(id,mode) + 1;
  }
  function errorLabel(id, mode) {
    const count = errorCount(id,mode);
    return `<small class="error-count" data-has-errors="${count > 0}">${modes[mode]}累计答错 ${count} 次</small>`;
  }
  const cues = {known:$("#sound-known"), due:$("#sound-due")};
  function stopCue() {
    for (const audio of Object.values(cues)) {
      audio.pause();
      audio.currentTime = 0;
    }
  }
  function playCue(result) {
    if (state.soundEnabled === false) return;
    stopCue();
    cues[result].play().catch(() => {});
  }
  function syncSoundButton() {
    const enabled = state.soundEnabled !== false;
    $("#answer-sound").setAttribute("aria-pressed", String(enabled));
    $("#answer-sound").textContent = enabled ? "音效开" : "音效关";
  }
  syncSoundButton();
  let reading = null;
  function stopReading() {
    if (!reading) return;
    const {audio, button} = reading;
    reading = null;
    audio.onended = audio.onerror = null;
    audio.pause();
    button.setAttribute("aria-pressed", "false");
    button.querySelector("span").textContent = button.dataset.label;
  }
  function playReading(button) {
    const same = reading?.button === button;
    stopReading();
    if (same) return;
    stopCue();
    const audio = new Audio("audio/translation-readings/" + button.dataset.read + ".mp3");
    reading = {audio, button};
    button.setAttribute("aria-pressed", "true");
    button.querySelector("span").textContent = "停止";
    const note = button.parentElement.querySelector(".reading-error");
    note.textContent = "";
    function failed() {
      if (reading?.audio !== audio) return;
      stopReading();
      note.textContent = "音频未能播放，请再点一次。";
    }
    audio.onended = () => { if (reading?.audio === audio) stopReading(); };
    audio.onerror = failed;
    audio.play().catch(failed);
  }
  window.addEventListener("pagehide", stopReading);
  area.addEventListener("toggle", event => {
    if (event.target.tagName === "DETAILS" && !event.target.open && reading && event.target.contains(reading.button)) stopReading();
  }, true);
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch { $("#storage-note").hidden = false; }
  }
  const reviewScope = () => state.reviewScope || "due";
  const key = () => [state.view, state.topic, state.mode, state.group,
    state.view === "mistakes" && reviewScope() !== "due" ? reviewScope() : ""].filter(Boolean).join("/");
  function inReview(card) {
    const mark = marks()[card.id];
    return reviewScope() === "studied" ? mark === "due" || mark === "known" : mark === reviewScope();
  }
  const inScope = () => cards.filter(c => (state.topic === "all" || c.topic === state.topic) && (!state.group || c.group === state.group));
  const marks = () => state.marks[state.view === "exam" ? "writing" : state.mode];
  const reviewOrder = () => state.reviewOrder === "book" ? "book" : "errors";
  function orderReview(round) {
    // Keep completed questions and any draft or revealed answer in place.
    const current = round.list[round.at];
    const keep = round.at + (current && (current.draft || current.shown) ? 1 : 0);
    const order = reviewOrder();
    const rest = round.list.slice(keep).sort((a,b) => {
      const difference = order === "errors" ? errorCount(b.id,state.mode) - errorCount(a.id,state.mode) : 0;
      return difference || rank.get(a.id) - rank.get(b.id);
    });
    round.list = [...round.list.slice(0,keep), ...rest];
    round.order = order;
  }
  function start() {
    const scope = inScope();
    const pool = state.view === "mistakes" ? scope.filter(inReview) : scope;
    const list = pool.map(card => ({id:card.id, draft:"", result:null, shown:false}));
    state.sessions[key()] = {list, at:0, grouped:true};
    if (state.view === "mistakes") orderReview(state.sessions[key()]);
    save();
    return state.sessions[key()];
  }
  function session() {
    const existing = state.sessions[key()];
    if (!existing || !Array.isArray(existing.list) || !existing.list.every(t => byId.has(t.id))) return start();
    // An empty review list may have gained new mistakes since the last visit.
    if (state.view === "mistakes" && !existing.list.length && inScope().some(inReview)) return start();
    if (!existing.grouped) {
      // Keep the finished prefix and any active answer, then regroup the remaining cards.
      const current = existing.list[existing.at];
      const keepCurrent = current && (current.draft || current.shown || existing.at > 0);
      const keep = existing.at + (keepCurrent ? 1 : 0);
      const currentGroup = keepCurrent ? byId.get(current.id).group : null;
      const rest = existing.list.slice(keep).sort((a,b) =>
        Number(byId.get(b.id).group === currentGroup) - Number(byId.get(a.id).group === currentGroup) || rank.get(a.id) - rank.get(b.id));
      existing.list = existing.list.slice(0,keep).concat(rest);
      existing.grouped = true;
      save();
    }
    if (state.view === "mistakes" && existing.order !== reviewOrder()) {
      orderReview(existing);
      save();
    }
    // A previously revealed translation may still be waiting for the old self-assessment.
    const pending = existing.list[existing.at];
    if (pending?.shown && !pending.result) {
      gradeTask(pending);
      save();
    }
    return existing;
  }
  function stats() {
    const known = cards.filter(c => marks()[c.id] === "known").length;
    $("#master-label").textContent = (state.view === "exam" ? "默写" : modes[state.mode]) + "已掌握 ";
    $("#master-count").textContent = known;
    $("#master-total").textContent = " / " + cards.length;
    $("#master-progress").max = cards.length;
    $("#master-progress").value = known;
    $("#due-count").textContent = cards.filter(c => marks()[c.id] === "due").length;
    document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === state.view));
  }
  function drawTopics() {
    const allLabel = "全部知识点";
    const visible = state.view === "mistakes" ? cards.filter(inReview) : cards;
    const entries = [["all",allLabel,visible.length],...topics.map(([id,title]) => [id,title,visible.filter(c => c.topic === id).length])];
    $("#topic-list").innerHTML = entries.map(([id,label,n]) => `<button class="topic lesson-link" aria-current="${state.topic === id}" data-topic="${id}" aria-pressed="${state.topic === id}"><span class="lesson-name">${label}</span><small class="lesson-range">${n}</small></button>`).join("");
    $("#topic-select").innerHTML = entries.map(([id,label,n]) => `<option value="${id}" ${id === state.topic ? "selected" : ""}>${label} · ${n}</option>`).join("");
  }
  function title() {
    if (state.view === "library") return state.topic === "all" ? "速查本" : names[state.topic] + " · 速查";
    if (state.view === "mistakes") return "待复习" + (state.topic === "all" ? "" : " · " + names[state.topic]);
    return names[state.topic] || "全部知识点";
  }
  function header(withModes) {
    const buttons = Object.entries(modes).map(([id,label]) => {
      const done = cards.filter(c => state.marks[id][c.id] === "known").length;
      return `<button data-mode="${id}" aria-pressed="${state.mode === id}">${label} <small>${done}/${cards.length}</small></button>`;
    }).join("");
    const options = groups.filter(g => (state.topic === "all" || g.topic === state.topic) &&
      (state.view !== "mistakes" || g.id === state.group || g.members.some(inReview)));
    const scopePicker = state.view === "mistakes" ? '<label class="group-picker">复习范围 <select id="review-scope">' +
      [["due","待巩固"],["known","已答对"],["studied","错题＋已答对"]].map(([id,label]) => {
        const n = cards.filter(c => id === "studied" ? !!marks()[c.id] : marks()[c.id] === id).length;
        return `<option value="${id}" ${id === reviewScope() ? "selected" : ""}>${label}（${n}）</option>`;
      }).join("") + '</select></label>' : "";
    const sortPicker = state.view === "mistakes" ? `<label class="group-picker">出题顺序 <select id="review-order"><option value="errors" ${reviewOrder() === "errors" ? "selected" : ""}>错误次数从多到少</option><option value="book" ${reviewOrder() === "book" ? "selected" : ""}>讲义顺序</option></select></label>` : "";
    const picker = '<label class="group-picker">按意思练 <select id="group-select"><option value="">全部分组 · 连续复习</option>' +
      options.map(g => `<option value="${g.id}" ${state.group === g.id ? 'selected' : ''}>${esc(g.title)}</option>`).join("") + '</select></label>';
    return `<div class="section-head"><h2>${title()}</h2>${withModes ? '<div class="segmented" role="group" aria-label="选择练习题型">' + buttons + '</div>' : ''}</div>${scopePicker}${sortPicker}${picker}`;
  }
  function pageLink(card) {
    const page = parseInt(card.page, 10);
    return `<a href="assets/cet4-translation-handout.pdf#page=${page}" target="_blank" rel="noopener" title="打开原讲义第 ${page} 页">PDF 第 ${esc(card.page)} 页</a>`;
  }
  function evidence(card) {
    return `<p class="tip">${esc(card.tip)}</p><p class="source">${esc(card.source)} · ${pageLink(card)}</p>`;
  }
  function readingLine(card, part, text, label) {
    return `<div class="reading-line"><p class="answer-en" lang="en">${esc(text)}</p><button type="button" class="reading-button" aria-label="${label} · ${esc(text)}" aria-pressed="false" data-label="${label}" data-read="${card.id}-${part}"><span>${label}</span></button><small class="reading-error" role="status"></small></div>`;
  }
  function answers(card, sentenceFirst = false) {
    const same = card.en === card.sentenceEn;
    const sentence = readingLine(card, same ? "term" : "sentence", card.sentenceEn, "读例句");
    const term = same ? "" : readingLine(card, "term", card.en, card.en.includes(" ") ? "读短语" : "读单词");
    const aliases = card.aliases.length ? '<p class="tip">相关表达</p>' + card.aliases.map((text,i) => readingLine(card, "alt-" + i, text, "读表达")).join("") : "";
    const example = (!same && !sentenceFirst ? '<p class="tip">' + esc(card.sentenceZh) + '</p>' : '') + sentence;
    return (sentenceFirst ? example + term + aliases : term + aliases + example) + evidence(card);
  }
  let query = "";
  function libraryEntries() {
    stopReading();
    const q = norm(query);
    const list = inScope().filter(c => norm([c.zh,c.en,...c.aliases,c.sentenceZh,c.sentenceEn,c.tip,groupById.get(c.group).title].join(" ")).includes(q));
    $("#lib-count").textContent = list.length + " 项";
    $("#entries").innerHTML = list.length ? groups.map(g => {
      const matches = list.filter(c => c.group === g.id);
      if (!matches.length) return "";
      return `<section><h3 class="group-heading">${esc(g.title)}</h3><p class="group-note">${esc(g.note)}</p>${matches.map(c => `<details class="library-entry"><summary>${esc(c.zh)}</summary>${answers(c)}</details>`).join("")}</section>`;
    }).join("") : '<p class="empty">没有匹配的词句，换个中文或英文关键词试试。</p>';
  }
  function markedAnswer(draft, edits) {
    let html = "", cursor = 0;
    for (const {start, end, expected} of edits) {
      html += esc(draft.slice(cursor,start));
      if (start === end) {
        html += `<ins class="missing-word" aria-label="漏写 ${esc(expected)}"><small lang="zh-CN">漏</small> ${esc(expected)}</ins>`;
      } else {
        const actual = esc(draft.slice(start,end));
        html += expected
          ? `<span class="word-change"><mark class="wrong-word">${actual}</mark><span class="word-fix" aria-label="应为 ${esc(expected)}"> → ${esc(expected)}</span></span>`
          : `<del class="extra-word" aria-label="多写 ${actual}">${actual}</del>`;
      }
      cursor = end;
    }
    return '<div class="marked-answer" lang="en" role="group" aria-label="我的作答与错处标记">' + html + esc(draft.slice(cursor)) + '</div>';
  }
  function examPool(scope) {
    if (scope === "due" || scope === "known") return cards.filter(c => state.marks.writing[c.id] === scope);
    return scope === "all" ? cards : cards.filter(c => c.topic === scope);
  }
  function updateExamSize() {
    const count = examPool($("#exam-scope").value).length;
    const sizes = [10,20].filter(n => n < count);
    $("#exam-size").innerHTML = sizes.map(n => `<option value="${n}">随机 ${n} 题</option>`).join("") +
      `<option value="${count}">全部 ${count} 题</option>`;
    $("#exam-start").disabled = !count;
  }
  function beginExam(pool, count, label) {
    const order = [...pool];
    for (let i = order.length-1; i > 0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [order[i],order[j]] = [order[j],order[i]];
    }
    state.exam = {label, at:0, finished:false, items:order.slice(0,count).map(c => ({id:c.id, draft:""}))};
    save(); render(); $("#exam-draft").focus();
  }
  function updateExamProgress() {
    const {items, at} = state.exam;
    const answered = items.filter(t => t.draft.trim()).length;
    $("#exam-progress").textContent = `已答 ${answered} / ${items.length} 题`;
    const number = $("#exam-map").children[at], filled = !!items[at].draft.trim();
    number.classList.toggle("filled", filled);
    number.setAttribute("aria-label", `第 ${at+1} 题，${filled ? "已答" : "未答"}`);
    $("#exam-confirm").hidden = true;
  }
  function renderExam() {
    const exam = state.exam;
    const heading = '<div class="section-head"><h2>默写考试</h2></div>';
    if (!exam) {
      const due = examPool("due").length, known = examPool("known").length;
      area.innerHTML = heading + `<section class="exam-setup"><p>看中文写英文，交卷后查看成绩、错词和发音。每题等分，未答题计零分。</p>
        <div class="exam-fields"><label>考试范围 <select id="exam-scope"><option value="all">全部知识点</option>${topics.map(([id,label]) => `<option value="${id}">${esc(label)}</option>`).join("")}<option value="due" ${due ? "" : "disabled"}>默写待复习（${due}）</option><option value="known" ${known ? "" : "disabled"}>默写已答对（${known}）</option></select></label>
        <label>题量 <select id="exam-size"></select></label></div>
        <button id="exam-start" class="quiz-submit" data-exam="start">开始考试</button></section>`;
      updateExamSize(); return;
    }
    const items = exam.items;
    if (exam.finished) {
      const correct = items.filter(t => t.result === "known").length;
      const blanks = items.filter(t => !t.draft.trim()).length;
      area.innerHTML = heading + `<div class="exam-score"><p>${esc(exam.label)} · 共 ${items.length} 题</p><h3>${Math.round(correct*100/items.length)} <small>/ 100 分</small></h3>
        <p>答对 ${correct} 题　答错 ${items.length-correct-blanks} 题　未答 ${blanks} 题</p>
        <div class="actions">${correct < items.length ? '<button class="quiz-submit" data-exam="retry">重考错题与未答题</button>' : ''}<button class="control-button" data-exam="new">重新组卷</button></div></div>
        <h3 class="group-heading">逐题回顾</h3>${items.map((t,i) => {
          const c = byId.get(t.id);
          const label = t.result === "known" ? "✓ 正确" : t.draft.trim() ? "× 答错" : "未答";
          const response = t.draft.trim() && t.result !== "known" ? markedAnswer(t.draft,window.translationGrader.locateErrors(c,"writing",t.draft)) : '<p class="tip">我的答案　' + esc(t.draft.trim() || "未作答") + '</p>';
          return `<details class="library-entry exam-review"><summary><span class="exam-verdict" data-result="${t.result}">${label}</span> ${i+1}. ${esc(c.zh)}　${errorLabel(c.id,"writing")}</summary>${response}${answers(c)}</details>`;
        }).join("")}`;
      return;
    }
    const {at} = exam, item = items[at], card = byId.get(item.id);
    area.innerHTML = heading + `<div class="card-top"><span>${esc(exam.label)} · 第 ${at+1} / ${items.length} 题</span>${errorLabel(card.id,"writing")}<span id="exam-progress"></span></div>
      <div class="question"><p class="prompt">根据中文默写英文</p><h3 id="exam-question">${esc(card.zh)}</h3><textarea id="exam-draft" aria-labelledby="exam-question" placeholder="在这里默写英文" lang="en" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(item.draft)}</textarea>
      <div class="actions"><button class="control-button" data-exam="jump" data-at="${at-1}" ${at===0 ? "disabled" : ""}>上一题</button>${at+1 < items.length ? `<button class="quiz-submit" data-exam="jump" data-at="${at+1}">下一题</button>` : ''}<button class="control-button" data-exam="finish">交卷评分</button></div>
      <div id="exam-confirm" class="exam-confirm" hidden><p id="exam-warning" role="status"></p><div class="actions"><button class="control-button" data-exam="first-blank">回到未答题</button><button class="quiz-submit" data-exam="confirm">确认交卷</button></div></div></div>
      <section class="exam-sheet"><h3>答题卡 <small>深色为已答，方框为当前题</small></h3><div id="exam-map">${items.map((t,i) => `<button class="${t.draft.trim() ? "filled" : ""}" data-exam="jump" data-at="${i}" aria-current="${at===i}" aria-label="第 ${i+1} 题，${t.draft.trim() ? "已答" : "未答"}">${i+1}</button>`).join("")}</div></section>`;
    updateExamProgress();
  }
  function examAction(btn) {
    const action = btn.dataset.exam, exam = state.exam;
    if (action === "start" && !exam) {
      const scope = $("#exam-scope");
      beginExam(examPool(scope.value),Number($("#exam-size").value),scope.selectedOptions[0].textContent);
      return;
    }
    if (!exam) return;
    if (exam.finished) {
      if (action === "new") { delete state.exam; save(); render(); }
      if (action === "retry") {
        const missed = exam.items.filter(t => t.result !== "known").map(t => byId.get(t.id));
        if (missed.length) beginExam(missed,missed.length,"默写错题重考");
      }
      return;
    }
    const blankAt = exam.items.findIndex(t => !t.draft.trim());
    if (action === "jump" || action === "first-blank") {
      const target = action === "jump" ? Number(btn.dataset.at) : blankAt;
      if (!exam.items[target]) return;
      exam.at = target; save(); render(); $("#exam-draft").focus(); return;
    }
    if (action === "finish" && blankAt >= 0) {
      const count = exam.items.filter(t => !t.draft.trim()).length;
      $("#exam-warning").textContent = `还有 ${count} 题未答，直接交卷将按零分计入这些题。`;
      $("#exam-confirm").hidden = false;
      $("#exam-confirm button").focus();
      return;
    }
    if (action === "finish" || action === "confirm") {
      for (const t of exam.items) {
        const ok = t.draft.trim() && window.translationGrader.grade(byId.get(t.id),"writing",t.draft).known;
        t.result = ok ? "known" : "due";
        state.marks.writing[t.id] = t.result;
        if (!ok && t.draft.trim()) recordError(t.id,"writing");
      }
      exam.finished = true; save(); render();
      $(".exam-score").scrollIntoView({block:"nearest"});
    }
  }
  function render() {
    stopReading();
    const examMode = state.view === "exam";
    document.body.classList.toggle("dictation-exam", examMode);
    if (examMode) { stats(); renderExam(); return; }
    const s = state.view === "library" ? null : session();
    stats(); drawTopics();
    if (state.view === "library") {
      area.innerHTML = header(false) + `<div class="library-tools"><input id="search" type="search" aria-label="搜索本专题的中英文词句" placeholder="搜索中文、英文或搭配" value="${esc(query)}"><small id="lib-count" style="white-space:nowrap"></small></div><div id="entries"></div>`;
      libraryEntries(); return;
    }
    const task = s.list[s.at];
    const previousButton = `<button type="button" class="control-button" data-act="previous" ${s.at === 0 ? "disabled" : ""}>← 上一题</button>`;
    if (!task) {
      const n = s.list.filter(t => t.result === "known").length;
      const due = s.list.filter(t => t.result === "due").length;
      const passed = s.list.length - n - due;
      area.innerHTML = header(true) + `<div class="empty"><h3>${s.list.length ? "本轮完成" : "当前复习范围内还没有题目"}</h3><p>${s.list.length ? "共 " + s.list.length + " 题，已掌握 " + n + " 题，待巩固 " + due + " 题" + (passed ? "，已跳过 " + passed + " 题" : "") + "。" : "可以切换复习范围，或先到「做练习」完成几道题。"}</p><div class="actions">${s.list.length ? previousButton : ""}${s.list.length ? '<button class="primary quiz-submit" data-act="restart">再练一轮</button>' : ''}<button class="secondary control-button" data-act="${state.view === 'practice' && due > 0 ? 'review' : 'quick'}">${state.view === 'practice' && due > 0 ? '重练待复习题' : '回到全部知识点'}</button></div></div>`;
      return;
    }
    const card = byId.get(task.id);
    const group = groupById.get(card.group);
    const writing = state.mode === "writing";
    const prompt = writing ? card.zh : card.sentenceZh;
    const hint = writing ? "根据中文默写英文。需要时可先看一遍，再合上默写。" : "把下面的中文译成完整的英文句子。";
    let body = `<p class="prompt">${hint}</p><h3 id="question-text" tabindex="-1">${esc(prompt)}</h3>`;
    if (writing && !task.shown) {
      body += '<button type="button" class="text-button" data-act="peek" aria-expanded="false" aria-controls="model">先看一遍</button><div id="model" class="answer-en" lang="en" hidden>' + esc(card.en) + '</div>';
    }
    const advanceLabel = s.at+1 === s.list.length ? "看本轮结果" : "下一题 →";
    const edits = task.shown && task.result === "due" && !task.skipped && task.draft.trim()
      ? window.translationGrader.locateErrors(card, state.mode, task.draft) : [];
    if (edits.length) body += markedAnswer(task.draft, edits);
    else body += `<form id="answer-form"><textarea required id="draft" aria-label="${writing ? "我的默写" : "我的译文"}" placeholder="${writing ? "默写英文" : "写下完整译文"}" lang="en" autocomplete="off" spellcheck="false" ${task.shown ? "readonly" : ""}>${esc(task.draft)}</textarea>${!task.shown ? '<div class="actions"><button class="quiz-submit" type="submit">' + (writing ? '提交默写' : '提交译文') + '</button><button class="control-button" type="button" data-act="skip">想不起来</button>' + previousButton + '<button class="control-button" type="button" data-act="next">' + advanceLabel + '</button></div>' : ''}</form>`;
    if (task.shown) {
      const outcome = task.result === "known" ? "答对了 · 已掌握" : task.draft.trim() && !task.skipped ? "未匹配收录表达 · 已加入待复习" : "已加入待复习";
      const symbol = task.skipped ? "" : task.result === "known" ? "✓" : "×";
      const feedback = answers(card, !writing);
      body += `<div class="reveal" data-outcome="${task.skipped ? "skip" : task.result}" role="status"><h4><span aria-hidden="true">${symbol}</span> ${outcome}</h4>${feedback}<p class="group-note"><strong>同组辨析</strong>${esc(group.note)}</p></div><div class="actions">${previousButton}<button class="quiz-submit" data-act="next">${advanceLabel}</button><button class="control-button" data-act="retry">${task.result === "due" ? "重写本题" : "再练一次"}</button></div>`;
    }
    area.innerHTML = header(true) + `<article class="card"><div class="card-top"><span>${modes[state.mode]}　·　${esc(group.title)}</span>${errorLabel(task.id,state.mode)}<span>第 ${s.at+1} / ${s.list.length} 题</span></div><div class="question">${body}</div><div class="card-footer"><span>原讲义 · ${pageLink(card)}</span></div></article>`;
  }
  function applyMark(task, result) {
    task.result = result;
    marks()[task.id] = result;
  }
  function gradeTask(task) {
    const outcome = window.translationGrader.grade(byId.get(task.id), state.mode, task.draft);
    applyMark(task,outcome.known ? "known" : "due");
  }
  function setTopic(id) { state.group = ""; state.topic = id; query = ""; save(); render(); }
  function moveFocus() {
    const target = $("#question-text") || $(".empty h3");
    if (target) { target.tabIndex = -1; target.focus({preventScroll:true}); }
    const bounds=window.CET_MOBILE_LANDSCAPE?.rect(area) ?? area.getBoundingClientRect();
    if (bounds.top < 0) area.scrollIntoView({block:"start"});
  }
  function moveQuestion(s, offset) {
    s.at = Math.max(0, Math.min(s.list.length, s.at + offset));
    save(); render(); moveFocus();
  }
  document.addEventListener("click", event => {
    const btn = event.target.closest("button");
    if (!btn) return;
    if (btn.dataset.read) { playReading(btn); return; }
    if (btn.dataset.exam && state.view === "exam") { examAction(btn); return; }
    if (btn.id === "answer-sound") {
      state.soundEnabled = state.soundEnabled === false;
      if (!state.soundEnabled) stopCue();
      syncSoundButton(); save(); return;
    }
    if (btn.id === "directory-toggle") {
      const hide = !$("#directory").hidden;
      $("#directory").hidden = hide;
      $("#paper-layout").classList.toggle("is-library-hidden", hide);
      btn.setAttribute("aria-expanded", String(!hide));
      btn.textContent = hide ? "显示目录" : "收起目录";
      return;
    }
    if (btn.dataset.mode) {
      if (btn.dataset.mode === state.mode) return;
      state.mode = btn.dataset.mode;
      if (state.view === "mistakes") delete state.sessions[key()];
      save(); render(); return;
    }
    if (btn.dataset.view) {
      if (state.view !== btn.dataset.view && btn.dataset.view === "mistakes") {
        state.group = "";
        state.topic = "all";
        if (state.view === "exam") state.mode = "writing";
        state.reviewScope = state.reviewScope || (cards.some(c=>marks()[c.id] === "due") ? "due" : "studied");
      }
      const enteringReview = btn.dataset.view === "mistakes" && state.view !== "mistakes";
      state.view = btn.dataset.view;
      if (enteringReview) delete state.sessions[key()];
      query = ""; save(); render(); return;
    }
    if (btn.dataset.topic) { setTopic(btn.dataset.topic); return; }
    if (!btn.dataset.act) return;
    const s = session(), task = s.list[s.at];
    switch (btn.dataset.act) {
        case "peek": {
          const show = $("#model").hidden;
          $("#model").hidden = !show;
          btn.setAttribute("aria-expanded", show);
          btn.textContent = show ? "合上并默写" : "先看一遍";
          $("#answer-form").hidden = show;
          if (!show) $("#draft").focus();
          return;
        }
        case "quick": state.group = ""; state.view = "practice"; state.topic = "all"; if (session().at === session().list.length) start(); break;
        case "review": state.view = "mistakes"; state.reviewScope = "due"; start(); break;
        case "restart": start(); break;
        case "skip": task.shown = true; task.skipped = true; applyMark(task,"due"); break;
        case "retry": Object.assign(task, {draft:"", result:null, shown:false, skipped:false}); break;
        case "previous": moveQuestion(s, -1); return;
        case "next": moveQuestion(s, 1); return;
        default: return;
    }
    save(); render();
  });
  document.addEventListener("change", e => {
    if (e.target.id === "review-order") {
      state.reviewOrder = e.target.value; save(); render(); return;
    }
    if (e.target.id === "review-scope") {
      state.reviewScope = e.target.value; state.group = ""; start(); render(); return;
    }
    if (e.target.id === "exam-scope") updateExamSize();
    if (e.target.id === "group-select") { state.group = e.target.value; query = ""; save(); render(); }
    if (e.target.id === "topic-select") setTopic(e.target.value);
  });
  document.addEventListener("input", e => {
    if (e.target.id === "exam-draft") {
      const exam = state.exam;
      if (exam && !exam.finished) {
        exam.items[exam.at].draft = e.target.value;
        updateExamProgress(); save();
      }
      return;
    }
    if (e.target.id === "draft") { const s = session(); s.list[s.at].draft = e.target.value; save(); }
    if (e.target.id === "search") { query = e.target.value; libraryEntries(); }
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "answer-form") return;
    e.preventDefault();
    const s = session(), task = s.list[s.at];
    if (task.shown) return;
    task.draft = $("#draft").value;
    if (!task.draft.trim()) { $("#draft").value = ""; $("#draft").reportValidity(); return; }
    task.shown = true;
    gradeTask(task);
    if (task.result === "due") recordError(task.id,state.mode);
    playCue(task.result);
    save(); render();
  });
  render();
})();
