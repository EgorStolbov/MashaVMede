const HistoryExercises = (function () {
  function shuffle(arr) {
    return arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  }

  function renderTermTasks(containerId, data) {
    const box = document.getElementById(containerId);
    box.innerHTML = data.map((t, i) => `
      <div class="term-card">
        <div class="def">${t.def}</div>
        <div class="term-row">
          <input type="text" id="${containerId}-input-${i}" placeholder="Ваш ответ...">
          <button id="${containerId}-btn-${i}">Проверить</button>
        </div>
        <div class="term-result" id="${containerId}-result-${i}"></div>
      </div>`).join('');

    data.forEach((t, i) => {
      document.getElementById(`${containerId}-btn-${i}`).addEventListener('click', () => {
        const input = document.getElementById(`${containerId}-input-${i}`);
        const result = document.getElementById(`${containerId}-result-${i}`);
        const isOk = input.value.trim().toLowerCase() === t.term.toLowerCase();
        result.className = 'term-result ' + (isOk ? 'correct' : 'wrong');
        result.textContent = isOk ? '✅ Верно!' : `❌ Правильный ответ: ${t.term}`;
        input.disabled = true;
        document.getElementById(`${containerId}-btn-${i}`).disabled = true;
      });
    });
  }

  function renderMatching(containerId, pairs) {
    const box = document.getElementById(containerId);
    box.innerHTML = `<div class="match-wrap">
        <div class="match-col" id="${containerId}-left"></div>
        <div class="match-col" id="${containerId}-right"></div>
      </div>
      <div class="match-progress" id="${containerId}-progress">0 / ${pairs.length} пар найдено</div>`;

    const left = document.getElementById(`${containerId}-left`);
    const right = document.getElementById(`${containerId}-right`);
    left.innerHTML = pairs.map((p, i) => `<button class="match-item" data-idx="${i}" data-side="left">${p.left}</button>`).join('');
    const order = shuffle(pairs.map((_, i) => i));
    right.innerHTML = order.map(i => `<button class="match-item" data-idx="${i}" data-side="right">${pairs[i].right}</button>`).join('');

    let selectedLeft = null, matched = 0;
    box.querySelectorAll('.match-item').forEach(btn => btn.addEventListener('click', () => {
      if (btn.classList.contains('correct')) return;
      const side = btn.getAttribute('data-side');
      const idx = parseInt(btn.getAttribute('data-idx'), 10);

      if (side === 'left') {
        box.querySelectorAll('.match-item[data-side="left"]').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedLeft = idx;
        return;
      }
      if (selectedLeft === null) return;
      if (selectedLeft === idx) {
        btn.classList.add('correct');
        box.querySelector(`.match-item[data-side="left"][data-idx="${idx}"]`).classList.add('correct');
        matched++;
        document.getElementById(`${containerId}-progress`).textContent = `${matched} / ${pairs.length} пар найдено`;
      } else {
        btn.classList.add('wrong');
        setTimeout(() => btn.classList.remove('wrong'), 300);
      }
      box.querySelectorAll('.match-item[data-side="left"]').forEach(b => b.classList.remove('selected'));
      selectedLeft = null;
    }));
  }

  function renderChronology(containerId, items, correctOrder) {
    const box = document.getElementById(containerId);
    let placed = []; // id событий по слотам, слева-справа = по хронологии

    function draw() {
      let html = `<div class="chrono-slots">`;
      correctOrder.forEach((correctId, i) => {
        const dateLabel = items.find(it => it.id === correctId).date;
        const placedId = placed[i];
        const eventText = placedId
          ? items.find(it => it.id === placedId).event
          : '<span class="chrono-placeholder">— выберите событие —</span>';
        html += `<div class="chrono-slot${placedId ? ' filled' : ''}" data-slot="${i}">
          <span class="chrono-date">${dateLabel}</span>
          <span class="chrono-event">${eventText}</span>
        </div>`;
      });
      html += `</div><div class="chrono-pool"></div>
        <div class="chrono-actions">
          <button class="btn-primary chr-check">Проверить</button>
          <button class="btn-secondary chr-reset">Сбросить</button>
        </div>
        <div class="chrono-result"></div>`;
      box.innerHTML = html;

      box.querySelectorAll('.chrono-slot.filled').forEach(el => {
        el.addEventListener('click', () => {
          const i = parseInt(el.getAttribute('data-slot'), 10);
          placed.splice(i, 1);
          draw();
        });
      });

      const pool = box.querySelector('.chrono-pool');
      const remaining = items.filter(it => !placed.includes(it.id));
      pool.innerHTML = remaining.map(it => `<button class="chrono-chip" data-id="${it.id}">${it.event}</button>`).join('');
      pool.querySelectorAll('.chrono-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          if (placed.length >= correctOrder.length) return;
          placed.push(chip.getAttribute('data-id'));
          draw();
        });
      });

      box.querySelector('.chr-check').addEventListener('click', () => {
        if (placed.length < correctOrder.length) { alert('Сначала распределите все события по датам.'); return; }
        const slots = box.querySelectorAll('.chrono-slot');
        let allOk = true;
        placed.forEach((id, i) => {
          const ok = id === correctOrder[i];
          slots[i].classList.add(ok ? 'correct' : 'wrong');
          if (!ok) allOk = false;
        });
        const res = box.querySelector('.chrono-result');
        res.className = 'chrono-result ' + (allOk ? 'correct' : 'wrong');
        res.textContent = allOk ? '✅ Все события распределены верно!' : '❌ Есть ошибки — неверные позиции подсвечены красным.';
      });
      box.querySelector('.chr-reset').addEventListener('click', () => { placed = []; draw(); });
    }
    draw();
  }

  function renderOpenQuestions(containerId, questions) {
    const box = document.getElementById(containerId);
    box.innerHTML = questions.map((q, i) => `
      <div class="oq-card">
        <div class="oq-q"><b>Вопрос ${i + 1}.</b> ${q.q}</div>
        <textarea class="oq-input" id="${containerId}-ta-${i}" rows="3" placeholder="Сформулируйте ответ своими словами, затем проверьте себя ниже..."></textarea>
        <button class="oq-reveal-btn" id="${containerId}-btn-${i}">Показать эталонный ответ</button>
        <div class="oq-answer" id="${containerId}-ans-${i}" style="display:none;"></div>
      </div>`).join('');

    questions.forEach((q, i) => {
      document.getElementById(`${containerId}-btn-${i}`).addEventListener('click', () => {
        const ans = document.getElementById(`${containerId}-ans-${i}`);
        ans.style.display = 'block';
        ans.classList.add('correct');
        ans.innerHTML = `<div class="oq-answer-label">Эталонный ответ</div>${q.a}`;
        const btn = document.getElementById(`${containerId}-btn-${i}`);
        btn.disabled = true;
        btn.textContent = 'Ответ показан';
      });
    });
  }

  function renderToggleTabs(containerId, tabs, initial) {
    const box = document.getElementById(containerId);
    let active = initial || 0;
    function draw() {
      let html = `<div class="toggle-tabs-bar">`;
      tabs.forEach((t, i) => {
        html += `<button class="toggle-tab-btn${i === active ? ' active' : ''}" data-i="${i}">${t.label}</button>`;
      });
      html += `</div><div class="toggle-tab-body">${tabs[active].html}</div>`;
      box.innerHTML = html;
      box.querySelectorAll('.toggle-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => { active = parseInt(btn.getAttribute('data-i'), 10); draw(); });
      });
    }
    draw();
  }

  function renderQuickCheck(containerId, q, a) {
    const box = document.getElementById(containerId);
    box.innerHTML = `
      <div class="qc-q">🤔 ${q}</div>
      <button class="qc-reveal">Проверить себя</button>
      <div class="qc-a" style="display:none;">${a}</div>`;
    const btn = box.querySelector('.qc-reveal');
    btn.addEventListener('click', () => {
      box.querySelector('.qc-a').style.display = 'block';
      box.querySelector('.qc-a').classList.add('correct');
      btn.style.display = 'none';
    });
  }

  function renderStepAccordion(containerId, steps, openFirst) {
    const box = document.getElementById(containerId);
    let openIdx = openFirst ? 0 : -1;
    function draw() {
      box.innerHTML = steps.map((s, i) => `
        <div class="step-track-item${i === openIdx ? ' open' : ''}${i === steps.length - 1 ? ' last' : ''}">
          <div class="step-track-head" data-i="${i}">
            <span class="step-track-dot">${i + 1}</span>
            <span class="step-track-year">${s.year}</span>
            <span class="step-track-title">${s.title}</span>
            <span class="step-track-chevron">${i === openIdx ? '−' : '+'}</span>
          </div>
          <div class="step-track-body">${s.text}</div>
        </div>`).join('');
      box.querySelectorAll('.step-track-head').forEach(h => {
        h.addEventListener('click', () => {
          const i = parseInt(h.getAttribute('data-i'), 10);
          openIdx = openIdx === i ? -1 : i;
          draw();
        });
      });
    }
    draw();
  }

  function renderRulerStrip(containerId, rulers, detailId) {
    const box = document.getElementById(containerId);
    const detailBox = document.getElementById(detailId);
    let active = 0;
    function showDetail() {
      const r = rulers[active];
      detailBox.innerHTML = `<b>${r.name} (${r.years}).</b> ${r.detail}`;
    }
    function draw() {
      box.innerHTML = rulers.map((r, i) => `
        <button class="ruler-chip${i === active ? ' active' : ''}" data-i="${i}">
          <span class="ruler-emoji">${r.emoji}</span>
          <span class="ruler-name">${r.name}</span>
          <span class="ruler-years">${r.years}</span>
        </button>`).join('');
      box.querySelectorAll('.ruler-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          active = parseInt(btn.getAttribute('data-i'), 10);
          draw();
          showDetail();
        });
      });
    }
    draw();
    showDetail();
  }

  // ---------------------------------------------------------------------
  // Тренажёр лексического минимума (в духе Quizlet): блоки слов, ввод
  // с клавиатуры в обе стороны (РУ→ЛАТ / ЛАТ→РУ), статистика по каждому
  // слову в localStorage, отдельная от общего прогресса по вкладкам.
  // ---------------------------------------------------------------------
  function normalizeLatin(s) {
    return s.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // combining marks
      .replace(/[āăâ]/g, 'a').replace(/[ēĕê]/g, 'e').replace(/[īĭî]/g, 'i')
      .replace(/[ōŏô]/g, 'o').replace(/[ūŭû]/g, 'u')
      .trim();
  }
  function primaryRu(ru) {
    let s = ru.split(',')[0].split(';')[0];
    s = s.replace(/\(.*?\)/g, '').trim();
    return s.toLowerCase();
  }
  function checkAnswer(dir, word, userInput) {
    const val = userInput.trim();
    if (!val) return false;
    if (dir === 'ru-la') {
      return normalizeLatin(val) === normalizeLatin(word.la);
    }
    const userLower = val.toLowerCase();
    const primary = primaryRu(word.ru);
    const full = word.ru.toLowerCase();
    if (userLower === primary || userLower === full) return true;
    if (userLower.length >= 3 && (primary.includes(userLower) || userLower.includes(primary))) return true;
    return false;
  }

  function renderMultiSelectQuiz(containerId, exercises) {
    const box = document.getElementById(containerId);
    box.innerHTML = exercises.map((ex, i) => `
      <div class="ms-card">
        <div class="ms-q"><b>${i + 1}.</b> ${ex.q}</div>
        <div class="ms-options">
          ${ex.options.map((o, j) => `
            <label class="ms-option" id="${containerId}-opt-${i}-${j}">
              <input type="checkbox" data-ex="${i}" data-opt="${j}">
              <span>${o.text}</span>
            </label>`).join('')}
        </div>
        <button class="ms-check" id="${containerId}-check-${i}">Проверить</button>
        <div class="ms-result" id="${containerId}-res-${i}" style="display:none;"></div>
      </div>`).join('');

    exercises.forEach((ex, i) => {
      document.getElementById(`${containerId}-check-${i}`).addEventListener('click', () => {
        let allCorrect = true;
        ex.options.forEach((o, j) => {
          const label = document.getElementById(`${containerId}-opt-${i}-${j}`);
          const input = label.querySelector('input');
          input.disabled = true;
          const checked = input.checked;
          if (checked && o.correct) { label.classList.add('correct'); }
          else if (checked && !o.correct) { label.classList.add('wrong'); allCorrect = false; }
          else if (!checked && o.correct) { label.classList.add('missed'); allCorrect = false; }
        });
        document.getElementById(`${containerId}-check-${i}`).style.display = 'none';
        const res = document.getElementById(`${containerId}-res-${i}`);
        res.style.display = 'block';
        res.className = 'ms-result ' + (allCorrect ? 'correct' : 'wrong');
        res.textContent = allCorrect ? '✅ Верно!' : '❌ Есть ошибки — правильные варианты подсвечены зелёным, лишние или пропущенные отмечены.';
      });
    });
  }

  function renderStressPick(containerId, words) {
    const box = document.getElementById(containerId);
    box.innerHTML = `<div class="sp-grid">` + words.map((w, i) => `
      <div class="sp-card" id="${containerId}-card-${i}">
        <div class="sp-word">${w.plain}</div>
        <div class="sp-options">
          ${w.options.map((label, j) => `<button class="sp-opt" data-i="${i}" data-j="${j}">${label}</button>`).join('')}
        </div>
        <div class="sp-answer" id="${containerId}-ans-${i}" style="display:none;"></div>
      </div>`).join('') + `</div>`;

    words.forEach((w, i) => {
      box.querySelectorAll(`#${containerId}-card-${i} .sp-opt`).forEach(btn => {
        btn.addEventListener('click', () => {
          const j = parseInt(btn.getAttribute('data-j'), 10);
          const ok = j === w.correctIndex;
          box.querySelectorAll(`#${containerId}-card-${i} .sp-opt`).forEach(b => b.disabled = true);
          btn.classList.add(ok ? 'correct' : 'wrong');
          if (!ok) {
            const correctBtn = box.querySelectorAll(`#${containerId}-card-${i} .sp-opt`)[w.correctIndex];
            correctBtn.classList.add('correct');
          }
          const ans = document.getElementById(`${containerId}-ans-${i}`);
          ans.style.display = 'block';
          ans.innerHTML = `Верная форма: <b>${w.stressed}</b>`;
        });
      });
    });
  }

  function renderVocabList(containerId, words) {
    const box = document.getElementById(containerId);
    const order = []; const groups = {};
    words.forEach(w => { if (!groups[w.group]) { groups[w.group] = []; order.push(w.group); } groups[w.group].push(w); });
    let html = '';
    order.forEach(g => {
      html += `<div class="vl-group-title">${g}</div><div class="vl-table">`;
      groups[g].forEach(w => {
        html += `<div class="vl-row"><span class="vl-la">${w.la}</span><span class="vl-tr">${w.tr ? '[' + w.tr + ']' : ''}</span><span class="vl-ru">${w.ru}</span></div>`;
      });
      html += `</div>`;
    });
    box.innerHTML = html;
  }

  function renderPronunciationCards(containerId, words) {
    const box = document.getElementById(containerId);
    let idx = 0;
    function draw() {
      const w = words[idx];
      box.innerHTML = `
        <div class="pc-counter">${idx + 1} / ${words.length}</div>
        <div class="pc-card" id="${containerId}-flip">
          <div class="pc-face pc-front">${w.la}</div>
          <div class="pc-face pc-back" style="display:none;">
            <div class="pc-tr">${w.tr ? '[' + w.tr + ']' : ''}</div>
            <div class="pc-ru">${w.ru}</div>
          </div>
        </div>
        <div class="pc-hint">Нажмите на карточку, чтобы увидеть транскрипцию и перевод</div>
        <div class="pc-nav">
          <button class="vt-btn-secondary" id="${containerId}-prev" ${idx === 0 ? 'disabled' : ''}>← Назад</button>
          <button class="vt-btn-primary" id="${containerId}-next">${idx === words.length - 1 ? 'Сначала' : 'Далее →'}</button>
        </div>`;
      const flip = document.getElementById(`${containerId}-flip`);
      let flipped = false;
      flip.addEventListener('click', () => {
        flipped = !flipped;
        flip.querySelector('.pc-front').style.display = flipped ? 'none' : 'block';
        flip.querySelector('.pc-back').style.display = flipped ? 'block' : 'none';
      });
      document.getElementById(`${containerId}-prev`).addEventListener('click', () => { idx = Math.max(0, idx - 1); draw(); });
      document.getElementById(`${containerId}-next`).addEventListener('click', () => { idx = idx === words.length - 1 ? 0 : idx + 1; draw(); });
    }
    draw();
  }

  function renderVocabPractice(containerId, words) {
    const box = document.getElementById(containerId);
    const STAT_KEY = 'pomogator:latin:vocab:' + containerId;
    function loadStats() { try { return JSON.parse(localStorage.getItem(STAT_KEY)) || {}; } catch (e) { return {}; } }
    function saveStats(s) { try { localStorage.setItem(STAT_KEY, JSON.stringify(s)); } catch (e) {} }
    function wordStat(la) { const s = loadStats(); return s[la] || { correct: 0, wrong: 0, streak: 0 }; }
    function isMastered(la) { return wordStat(la).streak >= 2; }
    function recordResult(la, ok) {
      const s = loadStats();
      const cur = s[la] || { correct: 0, wrong: 0, streak: 0 };
      if (ok) { cur.correct++; cur.streak++; } else { cur.wrong++; cur.streak = 0; }
      s[la] = cur; saveStats(s);
    }

    let selected = new Set(words.map(w => w.la));
    let session = null;

    function shuffle(arr) { return arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]); }

    function drawPicker() {
      const mastered = words.filter(w => isMastered(w.la)).length;
      let html = `
        <div class="vp-toolbar">
          <button class="vt-btn-secondary" id="${containerId}-selall">Выбрать все</button>
          <button class="vt-btn-secondary" id="${containerId}-selnone">Снять все</button>
          <span class="vp-selcount">Выбрано: <b id="${containerId}-selcount">${selected.size}</b> из ${words.length}</span>
          <span class="vt-stats-badge">Изучено: <b>${mastered}/${words.length}</b></span>
          <button class="vt-reset-btn" id="${containerId}-reset">Сбросить прогресс</button>
        </div>
        <div class="vp-checklist">`;
      const order = []; const groups = {};
      words.forEach(w => { if (!groups[w.group]) { groups[w.group] = []; order.push(w.group); } groups[w.group].push(w); });
      order.forEach(g => {
        html += `<div class="vp-group-title">${g}</div><div class="vp-check-grid">`;
        groups[g].forEach(w => {
          html += `<label class="vp-check-item${isMastered(w.la) ? ' mastered' : ''}">
            <input type="checkbox" data-la="${w.la}" ${selected.has(w.la) ? 'checked' : ''}>
            <span>${w.la}</span>${isMastered(w.la) ? ' <span class="vp-mastered-tag">✓</span>' : ''}
          </label>`;
        });
        html += `</div>`;
      });
      html += `</div>
        <div class="vp-modes">
          <button class="vt-btn-primary vp-mode-btn" data-mode="la-ru">Перевод на русский</button>
          <button class="vt-btn-primary vp-mode-btn" data-mode="ru-la">Перевод на латынь</button>
          <button class="vt-btn-primary vp-mode-btn" data-mode="match">Соответствия (блочная схема)</button>
        </div>
        <div class="vp-session" id="${containerId}-session"></div>`;
      box.innerHTML = html;

      box.querySelectorAll('input[type=checkbox]').forEach(cb => {
        cb.addEventListener('change', () => {
          const la = cb.getAttribute('data-la');
          if (cb.checked) selected.add(la); else selected.delete(la);
          document.getElementById(`${containerId}-selcount`).textContent = selected.size;
        });
      });
      document.getElementById(`${containerId}-selall`).addEventListener('click', () => { words.forEach(w => selected.add(w.la)); drawPicker(); });
      document.getElementById(`${containerId}-selnone`).addEventListener('click', () => { selected.clear(); drawPicker(); });
      document.getElementById(`${containerId}-reset`).addEventListener('click', () => {
        if (confirm('Сбросить прогресс по этому лексическому минимуму?')) { localStorage.removeItem(STAT_KEY); drawPicker(); }
      });
      box.querySelectorAll('.vp-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const chosen = words.filter(w => selected.has(w.la));
          if (!chosen.length) { alert('Выберите хотя бы одно слово.'); return; }
          startMode(btn.getAttribute('data-mode'), chosen);
        });
      });
    }

    function startMode(mode, chosen) {
      const sessBox0 = document.getElementById(`${containerId}-session`);
      if (mode === 'match') {
        sessBox0.innerHTML = `<div class="vp-match-wrap"><div id="${containerId}-matchbox"></div>
          <button class="vt-btn-secondary" id="${containerId}-matchclose" style="margin-top:14px;">Закрыть</button></div>`;
        renderMatching(`${containerId}-matchbox`, shuffle(chosen).map(w => ({ left: w.ru, right: w.la })));
        document.getElementById(`${containerId}-matchclose`).addEventListener('click', () => { sessBox0.innerHTML = ''; });
        sessBox0.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }
      const queue = shuffle(chosen).map(w => ({ word: w, dir: mode }));
      session = { queue, pos: 0, correct: 0, wrong: [] };
      drawSession();
      sessBox0.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function drawSession() {
      const sessBox = document.getElementById(`${containerId}-session`);
      if (session.pos >= session.queue.length) {
        const total = session.correct + session.wrong.length;
        sessBox.innerHTML = `
          <div class="vt-summary">
            <div class="vt-summary-title">${session.wrong.length === 0 ? '🎉 Все верно!' : 'Раунд завершён'}</div>
            <div class="vt-summary-score">Правильно: ${session.correct} / ${total}</div>
            <div class="vt-summary-actions">
              ${session.wrong.length ? `<button class="vt-btn-primary" id="${containerId}-retry">Повторить ошибки (${session.wrong.length})</button>` : ''}
              <button class="vt-btn-secondary" id="${containerId}-back">Назад к выбору слов</button>
            </div>
          </div>`;
        if (session.wrong.length) {
          document.getElementById(`${containerId}-retry`).addEventListener('click', () => {
            const dir = session.queue[0].dir;
            const queue = shuffle(session.wrong).map(w => ({ word: w, dir }));
            session = { queue, pos: 0, correct: 0, wrong: [] };
            drawSession();
          });
        }
        document.getElementById(`${containerId}-back`).addEventListener('click', () => { session = null; drawPicker(); });
        return;
      }

      const item = session.queue[session.pos];
      const prompt = item.dir === 'ru-la' ? item.word.ru : item.word.la;
      const label = item.dir === 'ru-la' ? 'Переведите на латынь:' : 'Переведите на русский:';
      sessBox.innerHTML = `
        <div class="vt-progress-line">Слово ${session.pos + 1} из ${session.queue.length}</div>
        <div class="vt-card">
          <div class="vt-prompt-label">${label}</div>
          <div class="vt-prompt">${prompt}</div>
          <div class="vt-input-row">
            <input type="text" id="${containerId}-input" autocomplete="off" placeholder="Ваш ответ...">
            <button class="vt-btn-primary" id="${containerId}-check">Проверить</button>
          </div>
          <div class="vt-feedback" id="${containerId}-feedback" style="display:none;"></div>
        </div>`;
      const input = document.getElementById(`${containerId}-input`);
      input.focus();
      const doCheck = () => {
        const ok = checkAnswer(item.dir, item.word, input.value);
        recordResult(item.word.la, ok);
        const fb = document.getElementById(`${containerId}-feedback`);
        fb.style.display = 'block';
        input.disabled = true;
        document.getElementById(`${containerId}-check`).style.display = 'none';
        if (ok) {
          session.correct++;
          fb.className = 'vt-feedback correct';
          fb.innerHTML = `✅ Верно! <button class="vt-btn-next" id="${containerId}-next">Далее →</button>`;
        } else {
          session.wrong.push(item.word);
          fb.className = 'vt-feedback wrong';
          fb.innerHTML = `❌ Правильный ответ: <b>${item.dir === 'ru-la' ? item.word.la : item.word.ru}</b> <button class="vt-btn-next" id="${containerId}-next">Далее →</button>`;
        }
        document.getElementById(`${containerId}-next`).addEventListener('click', () => { session.pos++; drawSession(); });
      };
      document.getElementById(`${containerId}-check`).addEventListener('click', doCheck);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') doCheck(); });
    }

    drawPicker();
  }

  function renderVariantPicker(containerId, variantLabels, onSelect) {
    const box = document.getElementById(containerId);
    box.innerHTML = `<div class="var-picker">${variantLabels.map((l, i) => `<button class="var-btn${i === 0 ? ' active' : ''}" data-i="${i}">${l}</button>`).join('')}</div><div class="var-body" id="${containerId}-body"></div>`;
    function select(i) {
      box.querySelectorAll('.var-btn').forEach((b, j) => b.classList.toggle('active', j === i));
      onSelect(`${containerId}-body`, i);
    }
    box.querySelectorAll('.var-btn').forEach(btn => btn.addEventListener('click', () => select(parseInt(btn.getAttribute('data-i'), 10))));
    select(0);
  }

  return { renderTermTasks, renderMatching, renderChronology, renderOpenQuestions, renderToggleTabs, renderQuickCheck, renderStepAccordion, renderRulerStrip, renderMultiSelectQuiz, renderStressPick, renderVocabList, renderPronunciationCards, renderVocabPractice, renderVariantPicker };
})();

if (typeof window !== 'undefined') window.HistoryExercises = HistoryExercises;
