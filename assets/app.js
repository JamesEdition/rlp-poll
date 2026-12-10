/* RLP poll: renders every screen from questions.json. No build step. */
(function () {
  'use strict';

  var IMG = 'https://assets.jamesedition.com/images/';
  var params = new URLSearchParams(location.search);
  var PREVIEW = params.get('preview') === '1';
  var AGENT_TOKEN = (params.get('a') || '').slice(0, 64);
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var cfg, screens, storeKey;
  var state = { index: 0, profile: { name: '', email: '', team: '' }, answers: {}, dir: 1 };

  var $stage = document.getElementById('stage');
  var $nav = document.getElementById('nav');
  var $next = document.getElementById('next');
  var $back = document.getElementById('back');
  var $kbd = document.getElementById('kbd');
  var $progress = document.getElementById('progress');
  var $toast = document.getElementById('toast');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    $toast.textContent = msg;
    $toast.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { $toast.classList.remove('show'); }, 3200);
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function load(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function optId(o) { return typeof o === 'string' ? o : o.id; }
  function optLabel(o) { return typeof o === 'string' ? o : o.label; }
  function isQuestion(s) { return s.type === 'single' || s.type === 'multi' || s.type === 'text'; }

  // Plain-text body keeps the request "simple", so browsers skip the CORS preflight.
  function post(payload) {
    return fetch(cfg.submit_url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
        return j;
      });
    });
  }

  /* ---------- Boot ---------- */
  fetch('questions.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      cfg = data.settings;
      screens = data.screens;
      cfg.version = data.version;
      storeKey = cfg.storage_key + (PREVIEW ? '-preview' : '');
      if (PREVIEW) {
        var rb = document.createElement('div');
        rb.className = 'ribbon';
        rb.textContent = 'Preview';
        document.body.appendChild(rb);
      }
      var draft = load(storeKey + '-draft');
      if (draft && draft.profile) { state.profile = draft.profile; state.answers = draft.answers || {}; }
      var done = load(storeKey + '-submitted');
      if (AGENT_TOKEN) prefill();
      // Warm the image cache so info-screen visuals are ready when they slide in.
      ['image%208.jpg', 'image%2017.png', 'image%201.png', 'image%2010.jpeg', 'image%202.png'].forEach(function (f) { new Image().src = IMG + f; });
      if (done && !PREVIEW) renderReturning(done);
      else render();
    })
    .catch(function () {
      $stage.innerHTML = '<h1>Something went wrong</h1><p class="lead">Please reload the page.</p>';
    });

  function prefill() {
    if (!cfg.agent_url) return;
    fetch(cfg.agent_url + '?a=' + encodeURIComponent(AGENT_TOKEN))
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) {
        if (!j || !j.email) return;
        ['name', 'email', 'team'].forEach(function (k) { if (j[k] && !state.profile[k]) state.profile[k] = j[k]; });
        if (screens[state.index].type === 'welcome') render();
      })
      .catch(function () {});
  }

  /* ---------- Rendering ---------- */
  function render() {
    var s = screens[state.index];
    var html = '';
    if (s.type === 'welcome') html = viewWelcome(s);
    else if (s.type === 'info') html = viewInfo(s);
    else if (s.type === 'end') html = viewEnd(s);
    else html = viewQuestion(s);

    if (PREVIEW && s.type !== 'end') html += viewSuggest(s);

    $toast.classList.remove('show');
    $stage.innerHTML = '<section class="screen' + (state.dir < 0 ? ' back' : '') + ' ' + esc(s.type) + '">' + html + '</section>';
    window.scrollTo(0, 0);

    var pct = Math.round(state.index / (screens.length - 1) * 100);
    $progress.style.width = pct + '%';

    var isEnd = s.type === 'end';
    $nav.hidden = isEnd;
    $back.style.display = state.index === 0 ? 'none' : '';
    $next.textContent = s.type === 'welcome' ? 'Start' : (isLastQuestion() ? 'Submit' : 'Continue');
    wire(s);
    updateNext();
    var first = $stage.querySelector('input, textarea');
    if (first && window.matchMedia('(hover: hover)').matches) first.focus({ preventScroll: true });
  }

  function isLastQuestion() {
    for (var i = state.index + 1; i < screens.length; i++) if (screens[i].type !== 'end') return false;
    return true;
  }

  function qNumber(s) {
    var n = 0, total = 0;
    screens.forEach(function (x, i) { if (isQuestion(x)) { total++; if (i <= state.index) n++; } });
    return 'Question ' + n + ' of ' + total;
  }

  function viewWelcome(s) {
    var p = state.profile;
    return '<img class="hero-img" src="' + IMG + 'image%206.png" alt="White Mediterranean villa illuminated at dusk with palm trees and a swimming pool">' +
      '<h1>' + esc(s.title) + '</h1>' +
      '<p class="sub">' + esc(s.body) + '</p>' +
      field('name', 'Your name', 'text', p.name, 'name') +
      field('email', 'Email', 'email', p.email, 'email') +
      field('team', 'Team', 'text', p.team, 'organization-title') +
      '<p class="shared-note"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#878787" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>' + esc(s.note) + '</p>' +
      '<p class="meta">' + esc(s.time) + '</p>';
  }
  function field(id, label, type, val, ac) {
    return '<div class="field"><label for="f-' + id + '">' + label + '</label>' +
      '<input id="f-' + id + '" data-k="' + id + '" type="' + type + '" value="' + esc(val) + '" autocomplete="' + ac + '" maxlength="120"' +
      (type === 'email' ? ' inputmode="email" autocapitalize="off"' : '') + ' required></div>';
  }

  function viewInfo(s) {
    return '<p class="eyebrow">Did you know</p>' +
      '<h1>' + esc(s.title) + '</h1>' +
      '<p class="lead">' + esc(s.body) + '</p>' +
      '<div class="visual">' + visual(s) + '</div>';
  }

  function visual(s) {
    if (s.image) return '<img class="supplied-img" src="' + esc(s.image) + '" alt="' + esc(s.title) + '">';
    var name = (state.profile.name || 'Your Name').trim();
    var initials = name.split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
    switch (s.visual) {
      case 'stats':
        return '<div class="stats">' + (s.stats || []).map(function (x) {
          return '<div class="stat"><div class="v">' + esc(x.value) + '</div><div class="l">' + esc(x.label) + '</div></div>';
        }).join('') + '</div>';
      case 'threshold':
        return '<div class="thresh"><div class="thresh-track">' +
          '<div class="thresh-fill"></div>' +
          '<span class="thresh-label top" style="left:22%"><strong>CAD 670k</strong>JamesEdition minimum</span>' +
          '<span class="thresh-pin" style="left:22%"></span>' +
          '<span class="thresh-label bottom" style="left:62%"><strong>Your bar</strong>you choose next</span>' +
          '<span class="thresh-pin gold" style="left:62%"></span>' +
          '</div></div>';
      case 'listing':
        return '<div class="mock">' +
          '<img class="mock-img" src="' + IMG + 'image%208.jpg" alt="Contemporary villa with cantilevered roof, swimming pool and mature olive tree">' +
          '<div class="mock-body"><div class="mock-price">CAD 4,950,000</div>' +
          '<div class="mock-title">5 bed · 6 bath · Lakeshore estate</div>' +
          '<div class="mock-agent"><div class="avatar">' + esc(initials) + '</div>' +
          '<div><div class="who">' + esc(name) + '</div><div class="org">Royal LePage Real Estate Associates</div></div>' +
          '<div class="brokerlogo">Brokerage<br>logo</div></div>' +
          '<div class="mock-cta">Contact ' + esc(name.split(' ')[0]) + '</div></div></div>';
      case 'promoted':
        return '<div class="results-mock"><div class="rm-head"><span>Mississauga · luxury homes</span><span>Sort: recommended</span></div>' +
          rmRow('image%2017.png', true) + rmRow('image%201.png') + rmRow('image%2010.jpeg') + '</div>';
      case 'newsletter':
        return '<div class="news"><div class="news-head"><img src="assets/je-logo.svg" alt="JamesEdition"><span>Weekly · 1.3M readers</span></div>' +
          '<img class="news-img" src="' + IMG + 'image%202.png" alt="Cliffside ultramodern home at dusk with infinity pool">' +
          '<div class="news-body"><div class="news-kicker">Broker interview</div>' +
          '<div class="news-title">Inside Ontario\'s Lakeshore Market</div>' +
          '<div class="news-text">What buyers are paying for along the water, from an agent who sells there every week.</div>' +
          '<div class="news-read">Read the story</div></div></div>';
      default: return '';
    }
  }
  function rmRow(img, top) {
    return '<div class="rm-row' + (top ? ' top' : ' dim') + '"><img src="' + IMG + img + '" alt="">' +
      '<div class="grow">' + (top ? '<span class="shield">PROMOTED</span>' : '') +
      '<div class="ln" style="width:70%"></div><div class="ln" style="width:45%"></div></div></div>';
  }

  function viewQuestion(s) {
    var html = '<p class="eyebrow">' + qNumber(s) + '</p><h1>' + esc(s.title) + '</h1>';
    if (s.body) html += '<p class="lead">' + esc(s.body) + '</p>';
    else html += '<div style="height:16px"></div>';
    if (s.type === 'text') {
      var v = state.answers[s.id] || '';
      html += '<textarea id="f-text" maxlength="' + (s.maxLength || 500) + '" placeholder="Type here">' + esc(v) + '</textarea>' +
        '<div class="counter"><span id="count">' + v.length + '</span> / ' + (s.maxLength || 500) + '</div>';
      return html;
    }
    var multi = s.type === 'multi';
    var sel = state.answers[s.id];
    html += '<div class="options" role="' + (multi ? 'group' : 'radiogroup') + '">';
    s.options.forEach(function (o, i) {
      var id = optId(o);
      var on = multi ? (sel || []).indexOf(id) >= 0 : sel === id;
      html += '<button type="button" class="option' + (multi ? ' multi' : '') + '" data-i="' + i + '" aria-pressed="' + on + '">' +
        '<span class="mark"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg></span>' +
        '<span>' + esc(optLabel(o)) + '</span></button>';
    });
    html += '</div><p class="hint" id="hint"></p>';
    return html;
  }

  function viewEnd(s) {
    return '<div class="done-mark"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#b9a16f" stroke-width="1.5" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg></div>' +
      '<h1>' + esc(s.title) + '</h1><p class="lead">' + esc(s.body) + '</p>' +
      (PREVIEW ? '<p class="hint">Preview mode: this answer is stored as a preview and is not counted in the results.</p>' : '');
  }

  function renderReturning(done) {
    $nav.hidden = true;
    $progress.style.width = '100%';
    $stage.innerHTML = '<section class="screen">' +
      '<div class="done-mark"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#b9a16f" stroke-width="1.5" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg></div>' +
      '<h1>Thanks, Your Answers Are In</h1>' +
      '<p class="lead">Want to change them? Your new answers replace the old ones.</p>' +
      '<button class="btn btn-primary" id="change" type="button" style="flex:none">Change my answers</button></section>';
    document.getElementById('change').onclick = function () {
      state.profile = done.profile || state.profile;
      state.answers = done.answers || {};
      state.index = 0;
      render();
    };
  }

  function viewSuggest(s) {
    return '<div class="suggest"><button type="button" class="suggest-link" id="sg-open">Suggest a change to this screen</button>' +
      '<div class="suggest-box" id="sg-box"><textarea id="sg-text" maxlength="1000" placeholder="What should we add, remove or reword?"></textarea>' +
      '<div class="suggest-actions"><button type="button" class="btn btn-ghost" id="sg-send">Send note</button><span class="suggest-sent" id="sg-sent"></span></div></div></div>';
  }

  /* ---------- Interaction ---------- */
  function wire(s) {
    $stage.querySelectorAll('input[data-k]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        state.profile[inp.dataset.k] = inp.value;
        inp.classList.remove('invalid');
        persistDraft(); updateNext();
      });
    });
    var ta = document.getElementById('f-text');
    if (ta) ta.addEventListener('input', function () {
      state.answers[s.id] = ta.value;
      document.getElementById('count').textContent = ta.value.length;
      persistDraft(); updateNext();
    });
    $stage.querySelectorAll('.option').forEach(function (b) {
      b.addEventListener('click', function () { choose(s, +b.dataset.i); });
    });
    var open = document.getElementById('sg-open');
    if (open) {
      open.onclick = function () { document.getElementById('sg-box').classList.toggle('open'); document.getElementById('sg-text').focus(); };
      document.getElementById('sg-send').onclick = function () { sendSuggestion(s); };
    }
  }

  function choose(s, i) {
    var id = optId(s.options[i]);
    if (s.type === 'single') {
      state.answers[s.id] = id;
      paintOptions(s);
      persistDraft(); updateNext();
      clearTimeout(choose.t);
      choose.t = setTimeout(function () { if (screens[state.index] === s) go(1); }, 320);
      return;
    }
    var cur = (state.answers[s.id] || []).slice();
    var excl = s.exclusive || [];
    var at = cur.indexOf(id);
    if (at >= 0) cur.splice(at, 1);
    else {
      if (excl.indexOf(id) >= 0) cur = [];
      else cur = cur.filter(function (x) { return excl.indexOf(x) < 0; });
      if (s.max && cur.length >= s.max) { hint('You can pick up to ' + s.max + '. Untick one first.'); return; }
      cur.push(id);
    }
    state.answers[s.id] = cur;
    hint('');
    paintOptions(s);
    persistDraft(); updateNext();
  }

  function paintOptions(s) {
    var sel = state.answers[s.id];
    $stage.querySelectorAll('.option').forEach(function (b) {
      var id = optId(s.options[+b.dataset.i]);
      var on = s.type === 'multi' ? (sel || []).indexOf(id) >= 0 : sel === id;
      b.setAttribute('aria-pressed', on);
      if (s.type === 'multi' && s.max) {
        b.classList.toggle('disabled', !on && (sel || []).length >= s.max);
      }
    });
  }
  function hint(t) { var h = document.getElementById('hint'); if (h) h.textContent = t; }

  function valid(s) {
    if (s.type === 'welcome') {
      var p = state.profile;
      return p.name.trim().length > 1 && EMAIL_RE.test(p.email.trim()) && p.team.trim().length > 0;
    }
    if (!isQuestion(s) || !s.required) return true;
    var a = state.answers[s.id];
    if (s.type === 'multi') return Array.isArray(a) && a.length > 0;
    if (s.type === 'text') return typeof a === 'string' && a.trim().length > 0;
    return !!a;
  }
  function updateNext() {
    var s = screens[state.index];
    if (s.type === 'welcome') { $next.disabled = false; return; } // show field errors on click instead
    $next.disabled = !valid(s);
    if (s.type === 'multi' && s.max) paintOptions(s);
  }

  function go(dir) {
    var s = screens[state.index];
    if (dir > 0 && !valid(s)) {
      if (s.type === 'welcome') flagWelcome();
      return;
    }
    if (dir > 0 && isLastQuestion() && isQuestion(s)) return submit();
    state.dir = dir;
    state.index = Math.max(0, Math.min(screens.length - 1, state.index + dir));
    render();
  }

  function flagWelcome() {
    var p = state.profile, first = null;
    [['name', p.name.trim().length > 1], ['email', EMAIL_RE.test(p.email.trim())], ['team', p.team.trim().length > 0]].forEach(function (x) {
      var el = document.getElementById('f-' + x[0]);
      if (!x[1]) { el.classList.add('invalid'); first = first || el; }
    });
    if (first) first.focus();
    toast('Please add your name, a valid email and your team.');
  }

  function persistDraft() { save(storeKey + '-draft', { profile: state.profile, answers: state.answers }); }

  function cleanAnswers() {
    var out = {};
    screens.forEach(function (s) {
      if (!isQuestion(s)) return;
      var a = state.answers[s.id];
      if (s.type === 'text') a = (a || '').trim().slice(0, s.maxLength || 500);
      if (a !== undefined && a !== '' && !(Array.isArray(a) && !a.length)) out[s.id] = a;
    });
    return out;
  }

  function submit() {
    $next.disabled = true;
    $next.textContent = 'Sending…';
    var answers = cleanAnswers();
    var profile = { name: state.profile.name.trim(), email: state.profile.email.trim().toLowerCase(), team: state.profile.team.trim() };
    post({ kind: 'response', poll_version: cfg.version, is_preview: PREVIEW, agent_token: AGENT_TOKEN, profile: profile, answers: answers })
      .then(function () {
        save(storeKey + '-submitted', { profile: profile, answers: answers, at: new Date().toISOString() });
        try { localStorage.removeItem(storeKey + '-draft'); } catch (e) {}
        state.dir = 1;
        state.index = screens.length - 1;
        render();
      })
      .catch(function () {
        $next.disabled = false;
        $next.textContent = 'Submit';
        toast('Your answers could not be sent. Please check your connection and try again.');
      });
  }

  function sendSuggestion(s) {
    var ta = document.getElementById('sg-text');
    var note = ta.value.trim();
    if (!note) { ta.focus(); return; }
    var btn = document.getElementById('sg-send');
    btn.disabled = true;
    post({ kind: 'feedback', screen_id: s.id, note: note.slice(0, 1000), author: (state.profile.name || '').trim().slice(0, 120) })
      .then(function () {
        ta.value = '';
        document.getElementById('sg-sent').textContent = 'Thanks, note saved.';
      })
      .catch(function () { toast('The note could not be sent. Please try again.'); })
      .then(function () { btn.disabled = false; });
  }

  $next.addEventListener('click', function () { go(1); });
  $back.addEventListener('click', function () { go(-1); });

  document.addEventListener('keydown', function (e) {
    if (!screens || $nav.hidden) return;
    var t = e.target;
    var inSuggest = t && t.id === 'sg-text';
    if (e.key === 'Enter') {
      if (inSuggest) return;
      if (t && t.tagName === 'TEXTAREA' && !(e.metaKey || e.ctrlKey)) return;
      if (t && t.classList && t.classList.contains('option')) return; // native button click handles it
      e.preventDefault();
      go(1);
      return;
    }
    var s = screens[state.index];
    if (/^[1-9]$/.test(e.key) && (s.type === 'single' || s.type === 'multi') && !(t && /INPUT|TEXTAREA/.test(t.tagName))) {
      var i = +e.key - 1;
      if (i < s.options.length) choose(s, i);
    }
  });
})();
