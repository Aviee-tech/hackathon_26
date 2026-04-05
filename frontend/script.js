/**
 * AI Academic Companion — script.js v2
 * Profile, Friends, Dark Mode + all original features
 */
'use strict';

const API = 'http://localhost:5000/api';
const AVATAR_COLORS = ['#f0b429','#3ecf8e','#6b8cff','#f06161','#c084fc','#fb923c','#22d3ee','#f472b6'];

const S = {
  token: null, user: null,
  currentSection: 'dashboard',
  quiz: null,           // active quiz state
  subjectChart: null, activityChart: null,
  progRadar: null, progActivity: null,
  recognition: null, isRecording: false,
  summaryData: null,
};

/* ════════════════════════════════════════
   API HELPERS
════════════════════════════════════════ */
async function api(path, opts = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (S.token) h['Authorization'] = `Bearer ${S.token}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers: { ...h, ...opts.headers } });
  const d = await res.json();
  if (!res.ok) throw new Error(d.message || `HTTP ${res.status}`);
  return d;
}
async function apiUpload(path, fd) {
  const h = {};
  if (S.token) h['Authorization'] = `Bearer ${S.token}`;
  const res = await fetch(`${API}${path}`, { method: 'POST', headers: h, body: fd });
  const d = await res.json();
  if (!res.ok) throw new Error(d.message || `HTTP ${res.status}`);
  return d;
}

/* ════════════════════════════════════════
   UI HELPERS
════════════════════════════════════════ */
function toast(msg, type = 'info', ms = 3500) {
  const c = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${type === 'success' ? 'ok' : type === 'error' ? 'err' : 'info'}`;
  el.innerHTML = `<span>${type === 'success' ? '✓' : type === 'error' ? '✕' : '◈'}</span><span>${msg}</span>`;
  c.appendChild(el);
  setTimeout(() => { el.style.animation = 'toastOut .3s ease forwards'; setTimeout(() => el.remove(), 300); }, ms);
}
function setLoading(btn, on) {
  btn.disabled = on;
  btn.querySelector('.btn-text')?.classList.toggle('hidden', on);
  btn.querySelector('.btn-loader')?.classList.toggle('hidden', !on);
}
function fmtDate(d) { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
function fmtTime(s) { return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }
function accColor(p) { return p >= 80 ? 'var(--green)' : p >= 60 ? 'var(--accent)' : 'var(--red)'; }
function initials(name) { return (name||'?').split(' ').map(w=>w[0]).join('').toUpperCase().substring(0,2); }
function avatarStyle(user) { return `background:${user?.avatarColor||'#f0b429'}`; }

/* ════════════════════════════════════════
   DARK / LIGHT MODE
════════════════════════════════════════ */
function initTheme() {
  const saved = localStorage.getItem('aac_theme') || 'dark';
  applyTheme(saved);
}
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('aac_theme', theme);
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀' : '☾';
}
document.getElementById('theme-toggle').addEventListener('click', () => {
  const curr = document.documentElement.getAttribute('data-theme');
  applyTheme(curr === 'dark' ? 'light' : 'dark');
});

/* ════════════════════════════════════════
   NAVIGATION
════════════════════════════════════════ */
const TITLES = {
  dashboard:'Dashboard', summarize:'Summarize', quiz:'Quiz Generator',
  progress:'Progress', planner:'Revision Planner', voice:'Voice Notes',
  'concept-graph':'Mind Map', 'job-mode':'Job Seeker Mode',
  'spaced-rep':'Spaced Repetition', friends:'Friends', profile:'My Profile'
};

function navigateTo(sec) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const el = document.getElementById(`section-${sec}`);
  if (!el) return;
  el.classList.add('active');
  S.currentSection = sec;
  const ni = document.querySelector(`.nav-item[data-section="${sec}"]`);
  if (ni) ni.classList.add('active');
  document.getElementById('topbar-title').textContent = TITLES[sec] || sec;
  if (sec === 'progress')    loadProgress();
  if (sec === 'planner')     loadActivePlan();
  if (sec === 'spaced-rep')  loadSpacedRep();
  if (sec === 'friends')     loadFriends();
  if (sec === 'profile')     loadProfile();
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo(0, 0);
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-section]');
  if (el && el.dataset.section) { e.preventDefault(); navigateTo(el.dataset.section); }
});
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => { e.preventDefault(); navigateTo(item.dataset.section); });
});
document.getElementById('sidebar-toggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

/* ════════════════════════════════════════
   AUTH
════════════════════════════════════════ */
function initAuth() {
  document.querySelectorAll('.auth-tab').forEach(t => {
    t.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(x => x.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(x => x.classList.remove('active'));
      t.classList.add('active');
      document.getElementById(`${t.dataset.tab}-form`).classList.add('active');
    });
  });

  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    setLoading(btn, true);
    try {
      const d = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: document.getElementById('login-email').value, password: document.getElementById('login-password').value }) });
      loginSuccess(d.token, d.user);
    } catch(err) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
    finally { setLoading(btn, false); }
  });

  document.getElementById('signup-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const errEl = document.getElementById('signup-error');
    errEl.classList.add('hidden');
    setLoading(btn, true);
    try {
      const d = await api('/auth/signup', { method: 'POST', body: JSON.stringify({ name: document.getElementById('signup-name').value, email: document.getElementById('signup-email').value, password: document.getElementById('signup-password').value, role: document.getElementById('signup-role').value }) });
      loginSuccess(d.token, d.user);
    } catch(err) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
    finally { setLoading(btn, false); }
  });

  const t = localStorage.getItem('aac_token'), u = localStorage.getItem('aac_user');
  if (t && u) { S.token = t; S.user = JSON.parse(u); showApp(); }
}

function loginSuccess(token, user) {
  S.token = token; S.user = user;
  localStorage.setItem('aac_token', token);
  localStorage.setItem('aac_user', JSON.stringify(user));
  showApp();
}

function showApp() {
  document.getElementById('auth-overlay').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  updateUserUI();
  loadDashboard();
  loadQuizHistory();
  loadTodayPlan();
  loadFriendBadge();
}

function updateUserUI() {
  const u = S.user; if (!u) return;
  const init = initials(u.name);
  const color = u.avatarColor || '#f0b429';

  ['s-avatar','tb-avatar','prof-avatar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.textContent = init; el.style.background = color; }
  });

  const sn = document.getElementById('s-name-text');
  const sc = document.getElementById('s-college-text');
  if (sn) sn.textContent = u.name.split(' ')[0];
  if (sc) sc.textContent = u.collegeName || '—';

  document.getElementById('dash-name').textContent = u.name.split(' ')[0];
  document.getElementById('top-streak').textContent = `🔥 ${u.streak||0}`;
  document.getElementById('top-accuracy').textContent = `${u.overallAccuracy||0}%`;
}

document.getElementById('logout-btn').addEventListener('click', () => {
  S.token = null; S.user = null;
  localStorage.removeItem('aac_token'); localStorage.removeItem('aac_user');
  document.getElementById('auth-overlay').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
  toast('Signed out', 'info');
});

/* ════════════════════════════════════════
   DASHBOARD
════════════════════════════════════════ */
async function loadDashboard() {
  try {
    const d = await api('/progress');
    const ov = d.overview;
    document.getElementById('stat-quizzes').textContent  = ov.totalQuizzes;
    document.getElementById('stat-accuracy').textContent = `${ov.overallAccuracy}%`;
    document.getElementById('stat-streak').textContent   = ov.streak;
    document.getElementById('stat-weak').textContent     = ov.weakAreas.length;
    document.getElementById('top-streak').textContent    = `🔥 ${ov.streak}`;
    document.getElementById('top-accuracy').textContent  = `${ov.overallAccuracy}%`;
    document.getElementById('weak-badge').textContent    = ov.weakAreas.length;

    const weakEl = document.getElementById('dash-weak');
    weakEl.innerHTML = ov.weakAreas.length
      ? ov.weakAreas.map(w => `<span class="tag weak">${w.topic} (${w.accuracy}%)</span>`).join('')
      : '<span class="empty">No weak areas yet!</span>';

    const pc = d.peerComparison;
    document.getElementById('peer-you').textContent   = `${pc.userAccuracy}%`;
    document.getElementById('peer-avg').textContent   = `${pc.globalAverage}%`;
    document.getElementById('pct-fill').style.width   = `${pc.percentile}%`;
    document.getElementById('pct-text').textContent   = `Top ${100-pc.percentile}% of ${pc.totalPeers} learners`;

    renderDashCharts(d.subjectProgress, d.activityData);
  } catch(err) { console.error('Dashboard:', err); }
}

function renderDashCharts(subjects, activity) {
  Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--t2').trim() || '#9b9ab6';
  Chart.defaults.borderColor = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#2a2a38';

  const sc = document.getElementById('subject-chart');
  if (S.subjectChart) S.subjectChart.destroy();
  if (subjects.length) {
    S.subjectChart = new Chart(sc, {
      type: 'bar',
      data: { labels: subjects.map(s=>s.subject), datasets: [{ label: 'Accuracy %', data: subjects.map(s=>s.accuracy), backgroundColor: subjects.map(s => s.accuracy>=80?'rgba(62,207,142,.7)':s.accuracy>=60?'rgba(240,180,41,.7)':'rgba(240,97,97,.7)'), borderRadius: 6 }] },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, max:100 }, x:{ grid:{ display:false } } } }
    });
  }

  const ac = document.getElementById('activity-chart');
  if (S.activityChart) S.activityChart.destroy();
  if (activity.length) {
    S.activityChart = new Chart(ac, {
      type: 'line',
      data: { labels: activity.map(d=>d._id), datasets: [{ label:'Quizzes', data:activity.map(d=>d.count), borderColor:'rgba(240,180,41,.9)', backgroundColor:'rgba(240,180,41,.1)', borderWidth:2, fill:true, tension:.4, pointBackgroundColor:'#f0b429' }] },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true }, x:{ grid:{ display:false } } } }
    });
  }
}

/* ════════════════════════════════════════
   SUMMARIZE
════════════════════════════════════════ */
document.querySelectorAll('.mode-tab').forEach(t => {
  t.addEventListener('click', () => {
    const card = t.closest('.card');
    card.querySelectorAll('.mode-tab').forEach(x=>x.classList.remove('active'));
    card.querySelectorAll('.mode-panel').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    document.getElementById(`sum-${t.dataset.mode}-mode`).classList.add('active');
  });
});

document.getElementById('pdf-input').addEventListener('change', e => {
  const f = e.target.files[0];
  document.getElementById('pdf-fname').textContent = f ? f.name : 'Max 10MB';
});

document.getElementById('summarize-btn').addEventListener('click', async () => {
  const btn = document.getElementById('summarize-btn');
  const isPdf = document.querySelector('.mode-tab.active')?.dataset.mode === 'pdf';
  setLoading(btn, true);
  try {
    let d;
    if (isPdf) {
      const file = document.getElementById('pdf-input').files[0];
      if (!file) { toast('Select a PDF', 'error'); return; }
      const fd = new FormData(); fd.append('pdf', file);
      const topic = document.getElementById('sum-pdf-topic').value.trim();
      if (topic) fd.append('topic', topic);
      d = await apiUpload('/summarize/pdf', fd);
    } else {
      const topic = document.getElementById('sum-topic').value.trim();
      const content = document.getElementById('sum-content').value.trim();
      if (!topic && !content) { toast('Enter topic or content', 'error'); return; }
      d = await api('/summarize/text', { method:'POST', body:JSON.stringify({ topic, content }) });
    }
    S.summaryData = d.summary;
    renderSummary(d.summary);
    toast('Summary ready!', 'success');
  } catch(err) { toast(err.message, 'error'); }
  finally { setLoading(btn, false); }
});

function renderSummary(s) {
  document.getElementById('summary-result').classList.remove('hidden');
  document.getElementById('sum-title').textContent = s.title || 'Summary';
  document.getElementById('sum-diff').textContent  = s.difficulty || '—';
  document.getElementById('sum-time').textContent  = s.estimatedReadTime || '—';
  document.getElementById('sum-overview').textContent = s.overview || '';
  document.getElementById('sum-kp').innerHTML   = (s.keyPoints||[]).map(p=>`<li>${p}</li>`).join('');
  document.getElementById('sum-defs').innerHTML = (s.definitions||[]).map(d=>`<dt>${d.term}</dt><dd>${d.definition}</dd>`).join('');
  document.getElementById('sum-ex').innerHTML   = (s.examples||[]).map(e=>`<li>${e}</li>`).join('');
  document.getElementById('sum-form').innerHTML = (s.formulas||[]).map(f=>`<li>${f}</li>`).join('');
}

document.getElementById('quiz-from-sum-btn').addEventListener('click', () => {
  if (!S.summaryData) return;
  document.getElementById('quiz-topic').value   = S.summaryData.title||'';
  document.getElementById('quiz-content').value = (S.summaryData.keyPoints||[]).join('\n');
  navigateTo('quiz');
  toast('Ready to quiz from summary!', 'info');
});

/* ════════════════════════════════════════
   QUIZ
════════════════════════════════════════ */
document.getElementById('generate-quiz-btn').addEventListener('click', async () => {
  const btn = document.getElementById('generate-quiz-btn');
  const topic = document.getElementById('quiz-topic').value.trim();
  if (!topic) { toast('Enter a topic', 'error'); return; }
  setLoading(btn, true);
  try {
    const d = await api('/quiz/generate', { method:'POST', body:JSON.stringify({ topic, subject: document.getElementById('quiz-subject').value.trim()||'General', content: document.getElementById('quiz-content').value.trim(), numQuestions: parseInt(document.getElementById('quiz-count').value) }) });
    startQuiz(d.quiz);
    toast(`${d.quiz.totalQuestions} questions ready!`, 'success');
  } catch(err) { toast(err.message, 'error'); }
  finally { setLoading(btn, false); }
});

function startQuiz(quiz) {
  S.quiz = { quiz, currentQ: 0, answers: {}, elapsed: 0, timer: null };
  document.getElementById('quiz-setup-card').classList.add('hidden');
  document.getElementById('quiz-results-card').classList.add('hidden');
  document.getElementById('quiz-active-card').classList.remove('hidden');
  document.getElementById('quiz-ttl').textContent = `${quiz.subject}: ${quiz.topic}`;
  S.quiz.timer = setInterval(() => { S.quiz.elapsed++; document.getElementById('quiz-timer').textContent = fmtTime(S.quiz.elapsed); }, 1000);
  renderQ();
}

function renderQ() {
  const { quiz, currentQ, answers } = S.quiz;
  const q = quiz.questions[currentQ];
  const total = quiz.questions.length;
  document.getElementById('quiz-prog-lbl').textContent = `Q${currentQ+1} of ${total}`;
  document.getElementById('quiz-fill').style.width = `${((currentQ+1)/total)*100}%`;
  document.getElementById('quiz-submit').style.display = currentQ===total-1 ? 'inline-flex' : 'none';
  document.getElementById('quiz-next').style.display   = currentQ<total-1 ? 'inline-flex' : 'none';
  document.getElementById('quiz-prev').style.display   = currentQ>0 ? 'inline-flex' : 'none';

  const container = document.getElementById('quiz-q-container');
  const typeLabel = { mcq:'Multiple Choice', short_answer:'Short Answer', fill_blank:'Fill in the Blank' };
  const block = document.createElement('div'); block.className = 'q-block';
  block.innerHTML = `<div class="q-type">${typeLabel[q.type]||q.type}</div><div class="q-text">${q.question}</div>`;

  if (q.type === 'mcq') {
    const opts = document.createElement('div'); opts.className = 'opts';
    (q.options||[]).forEach(opt => {
      const letter = opt.charAt(0);
      const btn = document.createElement('button'); btn.className = 'opt-btn' + (answers[q._id]===letter?' sel':'');
      btn.innerHTML = `<span class="opt-key">${letter}</span><span>${opt.substring(3)}</span>`;
      btn.addEventListener('click', () => {
        opts.querySelectorAll('.opt-btn').forEach(b=>b.classList.remove('sel'));
        btn.classList.add('sel'); S.quiz.answers[q._id] = letter;
      });
      opts.appendChild(btn);
    });
    block.appendChild(opts);
  } else {
    const inp = document.createElement('input'); inp.type='text'; inp.className='quiz-text-inp';
    inp.placeholder = q.type==='fill_blank'?'Fill in the blank…':'Your answer…';
    inp.value = answers[q._id]||'';
    inp.addEventListener('input', ()=>{ S.quiz.answers[q._id]=inp.value; });
    block.appendChild(inp);
  }
  container.innerHTML = ''; container.appendChild(block);
}

document.getElementById('quiz-prev').addEventListener('click', () => { if(S.quiz.currentQ>0){S.quiz.currentQ--;renderQ();} });
document.getElementById('quiz-next').addEventListener('click', () => { if(S.quiz.currentQ<S.quiz.quiz.questions.length-1){S.quiz.currentQ++;renderQ();} });
document.getElementById('quiz-submit').addEventListener('click', submitQuiz);

async function submitQuiz() {
  const { quiz, answers, elapsed, timer } = S.quiz; clearInterval(timer);
  const answersArr = Object.entries(answers).map(([qid,a])=>({questionId:qid,answer:a}));
  try {
    const d = await api('/quiz/submit', { method:'POST', body:JSON.stringify({ quizId:quiz._id, answers:answersArr, timeTaken:elapsed }) });
    document.getElementById('quiz-active-card').classList.add('hidden');
    renderResults(d.results);
    loadDashboard(); loadTodayPlan();
    reviewSRAfterQuiz(quiz.subject, quiz.topic, d.results.accuracy);
  } catch(err) { toast(err.message, 'error'); }
}

function renderResults(r) {
  document.getElementById('quiz-results-card').classList.remove('hidden');
  const pct = r.accuracy;
  document.getElementById('res-score').textContent    = `${pct}%`;
  document.getElementById('res-score').style.color    = accColor(pct);
  document.getElementById('res-verdict').textContent  = pct>=90?'Excellent! 🎉':pct>=75?'Great work! 👍':pct>=60?'Keep going! 💪':'Needs practice!';
  document.getElementById('res-correct').textContent  = r.score;
  document.getElementById('res-wrong').textContent    = r.total-r.score;
  document.getElementById('res-time').textContent     = fmtTime(r.timeTaken||0);
  document.getElementById('res-review').innerHTML     = r.questions.map(q=>`
    <div class="rev-item ${q.isCorrect?'ok':'bad'}">
      <div class="rev-q">${q.question}</div>
      <div class="rev-a"><span class="${q.isCorrect?'rev-correct':'rev-wrong'}">Your answer: ${q.userAnswer||'(blank)'}</span>${!q.isCorrect?` · Correct: <span class="rev-correct">${q.correctAnswer}</span>`:''}</div>
      ${q.explanation?`<div class="rev-exp">${q.explanation}</div>`:''}
    </div>`).join('');
  loadQuizHistory();
}

document.getElementById('quiz-retake').addEventListener('click', () => {
  S.quiz = null;
  document.getElementById('quiz-results-card').classList.add('hidden');
  document.getElementById('quiz-setup-card').classList.remove('hidden');
});

async function loadQuizHistory() {
  try {
    const d = await api('/quiz/history?limit=10');
    const el = document.getElementById('quiz-history');
    if (!d.quizzes.length) { el.innerHTML = '<p class="empty">No quizzes yet.</p>'; return; }
    el.innerHTML = d.quizzes.map(q=>`
      <div class="hist-item">
        <span class="hist-acc" style="color:${accColor(q.accuracy)}">${q.accuracy}%</span>
        <div class="hist-info"><div class="hist-topic">${q.topic}</div><div class="hist-meta">${q.subject} · ${q.score}/${q.totalQuestions} · ${fmtDate(q.attemptedAt)}</div></div>
      </div>`).join('');
  } catch(e) { console.error(e); }
}

function reviewSRAfterQuiz(subject, topic, accuracy) {
  const q = accuracy>=90?5:accuracy>=75?4:accuracy>=60?3:accuracy>=40?2:1;
  api('/spaced-rep/review', { method:'POST', body:JSON.stringify({ topic, subject, quality:q }) }).catch(console.error);
}

/* ════════════════════════════════════════
   PROGRESS
════════════════════════════════════════ */
async function loadProgress() {
  try {
    const d = await api('/progress');
    const subjects = d.subjectProgress;

    const rc = document.getElementById('prog-radar');
    if (S.progRadar) S.progRadar.destroy();
    if (subjects.length) {
      S.progRadar = new Chart(rc, {
        type:'radar',
        data:{ labels:subjects.map(s=>s.subject), datasets:[{ label:'Accuracy', data:subjects.map(s=>s.accuracy), borderColor:'rgba(240,180,41,.8)', backgroundColor:'rgba(240,180,41,.15)', borderWidth:2, pointBackgroundColor:'#f0b429' }] },
        options:{ responsive:true, scales:{ r:{ beginAtZero:true, max:100, grid:{ color:'#2a2a38' }, ticks:{ stepSize:20 } } }, plugins:{ legend:{ display:false } } }
      });
    }

    const ac = document.getElementById('prog-activity');
    if (S.progActivity) S.progActivity.destroy();
    if (d.activityData.length) {
      S.progActivity = new Chart(ac, {
        type:'bar',
        data:{ labels:d.activityData.map(x=>x._id), datasets:[{ label:'Quizzes', data:d.activityData.map(x=>x.count), backgroundColor:'rgba(107,140,255,.7)', borderRadius:4 }] },
        options:{ responsive:true, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true }, x:{ grid:{ display:false } } } }
      });
    }

    const bd = document.getElementById('subj-breakdown');
    bd.innerHTML = subjects.length ? subjects.map(s=>`
      <div class="subj-row">
        <div class="subj-nm">${s.subject}</div>
        <div class="acc-bar-wrap"><div class="acc-bar" style="width:${s.accuracy}%;background:${accColor(s.accuracy)}"></div></div>
        <div class="acc-pct" style="color:${accColor(s.accuracy)}">${s.accuracy}%</div>
      </div>
      <div style="font-size:.76rem;color:var(--t3);margin-bottom:.75rem">${s.attempts} attempts · ${s.weak?.length?`Weak: ${s.weak.slice(0,3).join(', ')}`:'No weak topics'}</div>
    `).join('') : '<p class="empty">Take quizzes to see progress.</p>';
  } catch(e) { console.error(e); }
}

/* ════════════════════════════════════════
   PLANNER
════════════════════════════════════════ */
document.getElementById('gen-plan-btn').addEventListener('click', async () => {
  const btn = document.getElementById('gen-plan-btn');
  const examName = document.getElementById('plan-name').value.trim();
  const examDate = document.getElementById('plan-date').value;
  const subjects = document.getElementById('plan-subjects').value.trim().split(',').map(s=>s.trim()).filter(Boolean);
  if (!examName||!examDate||!subjects.length) { toast('Fill exam name, date, and subjects', 'error'); return; }
  setLoading(btn, true);
  try {
    const d = await api('/planner/generate', { method:'POST', body:JSON.stringify({ examName, examDate, subjects, dailyHours:parseInt(document.getElementById('plan-hours').value) }) });
    renderFullPlan(d.plan, examName, examDate);
    loadTodayPlan();
    toast('Plan generated!', 'success');
    if (d.tips?.length) d.tips.forEach(t=>toast(t,'info',5000));
  } catch(err) { toast(err.message, 'error'); }
  finally { setLoading(btn, false); }
});

function renderFullPlan(plan, examName, examDate) {
  const card = document.getElementById('full-plan-card'); card.classList.remove('hidden');
  document.getElementById('plan-chip').textContent = `${examName} · ${fmtDate(examDate)}`;
  document.getElementById('full-plan').innerHTML = plan.plan.map((day,i) => {
    const lbl = day.label||`Day ${i+1} · ${fmtDate(day.date)}`;
    const min = day.tasks.reduce((s,t)=>s+(t.duration||30),0);
    return `<div class="plan-day">
      <div class="plan-day-hd" onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none'">
        <span>${lbl}</span><span style="color:var(--t3);font-size:.78rem">${day.tasks.length} tasks · ${min}min ▾</span>
      </div>
      <div class="plan-day-tasks">
        ${day.tasks.map(t=>`
          <div class="task-item">
            <div class="prio ${t.priority||'medium'}"></div>
            <div class="task-info"><div class="task-subj">${t.subject}</div><div class="task-topic">${t.topic}</div></div>
            <div class="task-meta"><span class="chip">${t.taskType}</span><span class="task-dur">${t.duration}m</span></div>
          </div>`).join('')}
      </div>
    </div>`;
  }).join('');
}

async function loadActivePlan() {
  try {
    const d = await api('/planner/active');
    if (d.plan) renderFullPlan(d.plan, d.plan.examName, d.plan.examDate);
  } catch(e) {}
}

async function loadTodayPlan() {
  try {
    const d = await api('/planner/today');
    const tasksHTML = !d.todayTasks.length ? '<p class="empty">No tasks today.</p>' :
      d.todayTasks.map(t=>`
        <div class="task-item" id="task-${t._id}">
          <div class="task-check ${t.isCompleted?'checked':''}" onclick="completeTask('${d.plan?._id}','${t._id}',this)">${t.isCompleted?'✓':''}</div>
          <div class="task-info"><div class="task-subj">${t.subject}</div><div class="task-topic">${t.topic}</div></div>
          <div class="task-meta"><div class="prio ${t.priority}"></div><span class="task-dur">${t.duration}m</span></div>
        </div>`).join('');
    document.getElementById('plan-today').innerHTML = tasksHTML;
    document.getElementById('dash-tasks').innerHTML = tasksHTML;
  } catch(e) {}
}

window.completeTask = async (planId, taskId, el) => {
  try {
    await api(`/planner/task/${planId}/${taskId}/complete`, { method:'PATCH' });
    el.classList.add('checked'); el.textContent = '✓';
    el.closest('.task-item').classList.add('done');
  } catch(err) { toast(err.message,'error'); }
};

/* ════════════════════════════════════════
   VOICE
════════════════════════════════════════ */
function initVoice() {
  const SR = window.SpeechRecognition||window.webkitSpeechRecognition;
  if (!SR) { document.getElementById('voice-hint').textContent='⚠ Not supported in this browser'; document.getElementById('voice-btn').disabled=true; return; }
  const rec = new SR(); rec.continuous=true; rec.interimResults=true; rec.lang='en-US';
  S.recognition = rec; let final='';
  rec.onresult = e => {
    let interim='';
    for(let i=e.resultIndex;i<e.results.length;i++) {
      if(e.results[i].isFinal) final+=e.results[i][0].transcript+' ';
      else interim+=e.results[i][0].transcript;
    }
    document.getElementById('voice-transcript').value = final+interim;
    document.getElementById('voice-process-btn').disabled = !final.trim();
  };
  rec.onerror = e => { toast(`Voice error: ${e.error}`,'error'); stopRec(); };
  rec.onend = ()=>{ if(S.isRecording) rec.start(); };
}

function startRec() {
  S.isRecording=true; S.recognition.start();
  const btn=document.getElementById('voice-btn'); btn.classList.add('rec'); btn.querySelector('#mic-ico').textContent='■';
  document.getElementById('voice-status').textContent='● Recording…';
  document.getElementById('voice-viz').classList.add('rec');
}

function stopRec() {
  S.isRecording=false; if(S.recognition) S.recognition.stop();
  const btn=document.getElementById('voice-btn'); btn.classList.remove('rec'); btn.querySelector('#mic-ico').textContent='🎙';
  document.getElementById('voice-status').textContent='Stopped. Process or re-record.';
  document.getElementById('voice-viz').classList.remove('rec');
  const t=document.getElementById('voice-transcript').value.trim();
  document.getElementById('voice-process-btn').disabled = !t;
}

document.getElementById('voice-btn').addEventListener('click', ()=>{ if(!S.recognition) return; S.isRecording?stopRec():startRec(); });

document.getElementById('voice-process-btn').addEventListener('click', async () => {
  const btn=document.getElementById('voice-process-btn');
  const transcript=document.getElementById('voice-transcript').value.trim();
  if(!transcript) return;
  setLoading(btn,true);
  try {
    const d=await api('/voice-notes/summarize',{method:'POST',body:JSON.stringify({transcript})});
    const n=d.notes;
    document.getElementById('voice-result').classList.remove('hidden');
    document.getElementById('voice-note-title').textContent = n.title||'Notes';
    document.getElementById('voice-note-sum').textContent   = n.summary||'';
    document.getElementById('voice-bullets').innerHTML = (n.bulletPoints||[]).map(b=>`<li>${b}</li>`).join('');
    document.getElementById('voice-actions').innerHTML = (n.actionItems||[]).map(a=>`<li>${a}</li>`).join('');
    document.getElementById('voice-kw').innerHTML      = (n.keywords||[]).map(k=>`<span class="tag kw">${k}</span>`).join('');
    toast('Notes ready!','success');
  } catch(err) { toast(err.message,'error'); }
  finally { setLoading(btn,false); }
});

/* ════════════════════════════════════════
   CONCEPT GRAPH
════════════════════════════════════════ */
document.getElementById('gen-graph-btn').addEventListener('click', async () => {
  const btn=document.getElementById('gen-graph-btn');
  const topic=document.getElementById('graph-topic').value.trim();
  if(!topic){toast('Enter a topic','error');return;}
  setLoading(btn,true);
  try {
    const d=await api('/concept-graph',{method:'POST',body:JSON.stringify({topic})});
    document.getElementById('graph-card').classList.remove('hidden');
    document.getElementById('graph-title').textContent = `${topic} — Mind Map`;
    renderGraph(d.graph);
    toast('Map ready!','success');
  } catch(err){ toast(err.message,'error'); }
  finally{ setLoading(btn,false); }
});

function renderGraph(graph) {
  const container=document.getElementById('graph-canvas'); container.innerHTML='';
  const W=container.offsetWidth||800, H=520;
  const NC={ root:'#f0b429', concept:'#6b8cff', detail:'#3ecf8e', example:'#f06161', formula:'#c084fc', default:'#9b9ab6' };

  const nodes=graph.nodes.map((n,i)=>({ ...n, x:W/2+Math.cos((i/graph.nodes.length)*2*Math.PI)*(W*.3), y:H/2+Math.sin((i/graph.nodes.length)*2*Math.PI)*(H*.3), vx:0, vy:0 }));
  const ri=nodes.findIndex(n=>n.type==='root'); if(ri>=0){nodes[ri].x=W/2;nodes[ri].y=H/2;}

  for(let it=0;it<150;it++) {
    for(let i=0;i<nodes.length;i++) for(let j=i+1;j<nodes.length;j++) {
      const dx=nodes[i].x-nodes[j].x, dy=nodes[i].y-nodes[j].y, dist=Math.max(1,Math.sqrt(dx*dx+dy*dy)), f=3000/(dist*dist);
      nodes[i].vx+=(dx/dist)*f; nodes[i].vy+=(dy/dist)*f; nodes[j].vx-=(dx/dist)*f; nodes[j].vy-=(dy/dist)*f;
    }
    graph.edges.forEach(e=>{ const s=nodes.find(n=>n.id===e.source),t=nodes.find(n=>n.id===e.target); if(!s||!t)return; const dx=t.x-s.x,dy=t.y-s.y,dist=Math.max(1,Math.sqrt(dx*dx+dy*dy)),f=(dist-140)*.05; s.vx+=(dx/dist)*f;s.vy+=(dy/dist)*f;t.vx-=(dx/dist)*f;t.vy-=(dy/dist)*f; });
    nodes.forEach(n=>{ if(n.type==='root')return; n.x=Math.max(60,Math.min(W-60,n.x+n.vx*.1)); n.y=Math.max(40,Math.min(H-40,n.y+n.vy*.1)); n.vx*=.7;n.vy*=.7; });
  }

  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('width','100%'); svg.setAttribute('height',H); svg.style.display='block';
  const defs=document.createElementNS('http://www.w3.org/2000/svg','defs');
  const mk=document.createElementNS('http://www.w3.org/2000/svg','marker'); mk.setAttribute('id','arr'); mk.setAttribute('markerWidth','8'); mk.setAttribute('markerHeight','8'); mk.setAttribute('refX','8'); mk.setAttribute('refY','3'); mk.setAttribute('orient','auto');
  const ap=document.createElementNS('http://www.w3.org/2000/svg','path'); ap.setAttribute('d','M0,0 L0,6 L8,3 z'); ap.setAttribute('fill','#363648'); mk.appendChild(ap); defs.appendChild(mk); svg.appendChild(defs);

  graph.edges.forEach(e=>{
    const s=nodes.find(n=>n.id===e.source),t=nodes.find(n=>n.id===e.target); if(!s||!t)return;
    const ln=document.createElementNS('http://www.w3.org/2000/svg','line'); ln.setAttribute('x1',s.x);ln.setAttribute('y1',s.y);ln.setAttribute('x2',t.x);ln.setAttribute('y2',t.y);ln.setAttribute('stroke','#363648');ln.setAttribute('stroke-width','1.5');ln.setAttribute('marker-end','url(#arr)'); svg.appendChild(ln);
    if(e.label){const mx=(s.x+t.x)/2,my=(s.y+t.y)/2;const tx=document.createElementNS('http://www.w3.org/2000/svg','text');tx.setAttribute('x',mx);tx.setAttribute('y',my-4);tx.setAttribute('text-anchor','middle');tx.setAttribute('font-size','9');tx.setAttribute('fill','#56546e');tx.textContent=e.label;svg.appendChild(tx);}
  });

  const tip=document.createElement('div'); tip.className='node-tip'; container.appendChild(tip);
  nodes.forEach(n=>{
    const color=NC[n.type]||NC.default, r=n.type==='root'?42:n.type==='concept'?34:26;
    const g=document.createElementNS('http://www.w3.org/2000/svg','g'); g.style.cursor='pointer';
    const c=document.createElementNS('http://www.w3.org/2000/svg','circle'); c.setAttribute('cx',n.x);c.setAttribute('cy',n.y);c.setAttribute('r',r);c.setAttribute('fill',color+'33');c.setAttribute('stroke',color);c.setAttribute('stroke-width',n.type==='root'?'3':'2'); g.appendChild(c);
    const tx=document.createElementNS('http://www.w3.org/2000/svg','text'); tx.setAttribute('x',n.x);tx.setAttribute('y',n.y);tx.setAttribute('text-anchor','middle');tx.setAttribute('dominant-baseline','central');tx.setAttribute('font-size',n.type==='root'?'12':'10');tx.setAttribute('fill','#f0eff6');tx.setAttribute('font-family','DM Sans,sans-serif');
    const wds=n.label.split(' ');
    if(wds.length>2){const t1=document.createElementNS('http://www.w3.org/2000/svg','tspan');t1.setAttribute('x',n.x);t1.setAttribute('dy','-.6em');t1.textContent=wds.slice(0,Math.ceil(wds.length/2)).join(' ');const t2=document.createElementNS('http://www.w3.org/2000/svg','tspan');t2.setAttribute('x',n.x);t2.setAttribute('dy','1.2em');t2.textContent=wds.slice(Math.ceil(wds.length/2)).join(' ');tx.appendChild(t1);tx.appendChild(t2);}
    else tx.textContent=n.label;
    g.appendChild(tx);
    g.addEventListener('mouseenter',()=>{if(n.description){tip.textContent=n.description;tip.style.display='block';}});
    g.addEventListener('mousemove',e=>{const rect=container.getBoundingClientRect();tip.style.left=`${e.clientX-rect.left+12}px`;tip.style.top=`${e.clientY-rect.top-20}px`;});
    g.addEventListener('mouseleave',()=>tip.style.display='none');
    svg.appendChild(g);
  });
  container.appendChild(svg);

  const types=[...new Set(nodes.map(n=>n.type))];
  document.getElementById('graph-legend').innerHTML = types.map(t=>`<div class="leg-item"><div class="leg-dot" style="background:${NC[t]||NC.default}"></div><span>${t}</span></div>`).join('');
}

/* ════════════════════════════════════════
   JOB MODE
════════════════════════════════════════ */
document.getElementById('analyze-job-btn').addEventListener('click', async () => {
  const btn=document.getElementById('analyze-job-btn');
  const desc=document.getElementById('job-desc').value.trim();
  if(!desc){toast('Paste a job description','error');return;}
  setLoading(btn,true);
  try {
    const d=await api('/job-analysis',{method:'POST',body:JSON.stringify({jobDescription:desc,currentSkills:document.getElementById('job-skills').value.trim()})});
    const a=d.analysis;
    document.getElementById('job-result').classList.remove('hidden');
    document.getElementById('job-ttl').textContent = a.jobTitle||'Analysis';
    const score=a.matchScore||0, circ=2*Math.PI*42, fill=(score/100)*circ;
    document.getElementById('match-ring').setAttribute('stroke-dasharray',`${fill} ${circ}`);
    document.getElementById('match-pct').textContent = `${score}%`;
    document.getElementById('miss-skills').innerHTML = (a.missingSkills||[]).map(s=>`<span class="tag miss">${s}</span>`).join('');
    document.getElementById('req-skills').innerHTML  = (a.requiredSkills||[]).map(s=>`<span class="tag req">${s}</span>`).join('');
    document.getElementById('job-roadmap').innerHTML = (a.roadmap?.weeklyPlan||[]).map(w=>`<div class="rm-week"><div class="rm-week-hd">Week ${w.week} — ${w.focus}</div><div class="rm-topics">${(w.topics||[]).map(t=>`<div class="rm-topic"><div class="prio ${t.priority||'medium'}"></div><span>${t.topic}</span><span style="color:var(--t3);font-size:.76rem;margin-left:auto">${t.estimatedHours}h</span></div>`).join('')}</div></div>`).join('');
    document.getElementById('job-recs').innerHTML = (a.recommendations||[]).map(r=>`<li>${r}</li>`).join('');
    toast('Analysis done!','success');
  } catch(err){toast(err.message,'error');}
  finally{setLoading(btn,false);}
});

/* ════════════════════════════════════════
   SPACED REP
════════════════════════════════════════ */
document.getElementById('sr-add').addEventListener('click', async () => {
  const topic=document.getElementById('sr-topic').value.trim();
  const subject=document.getElementById('sr-subject').value.trim();
  if(!topic){toast('Enter a topic','error');return;}
  try {
    await api('/spaced-rep/add',{method:'POST',body:JSON.stringify({topic,subject})});
    toast(`"${topic}" added`,'success');
    document.getElementById('sr-topic').value=''; document.getElementById('sr-subject').value='';
    loadSpacedRep();
  } catch(err){toast(err.message,'error');}
});

async function loadSpacedRep() {
  try {
    const [due,all]=await Promise.all([api('/spaced-rep/due'),api('/spaced-rep/all')]);
    document.getElementById('sr-due-count').textContent=due.total;
    document.getElementById('sr-due').innerHTML=due.dueItems.length ? due.dueItems.map(srItemHTML).join('') : '<p class="empty">Nothing due!</p>';
    const sorted=[...all.items].sort((a,b)=>new Date(a.nextReview)-new Date(b.nextReview));
    document.getElementById('sr-all').innerHTML=sorted.length ? sorted.map(srItemHTML).join('') : '<p class="empty">No topics yet.</p>';
  } catch(e){console.error(e);}
}

function srItemHTML(item) {
  const due=new Date(item.nextReview)<=new Date();
  const lbl=due?'Due now':`Next: ${fmtDate(item.nextReview)}`;
  const intv=item.interval===1?'1 day':`${item.interval} days`;
  return `<div class="sr-item ${due?'due':''}">
    <div class="sr-info"><div class="sr-topic">${item.topic}</div><div class="sr-subj">${item.subject}</div><div class="sr-meta">${lbl} · EF:${item.easeFactor?.toFixed(1)} · Rep#${item.repetitions}</div></div>
    <div class="sr-interval">${intv}</div>
    <div class="sr-btns">
      <button class="sr-btn hard"  title="Hard"  onclick="srReview('${item.topic}','${item.subject}',1)">✗</button>
      <button class="sr-btn ok"    title="OK"    onclick="srReview('${item.topic}','${item.subject}',3)">~</button>
      <button class="sr-btn easy"  title="Easy"  onclick="srReview('${item.topic}','${item.subject}',5)">✓</button>
    </div>
  </div>`;
}

window.srReview = async (topic, subject, quality) => {
  try {
    await api('/spaced-rep/review',{method:'POST',body:JSON.stringify({topic,subject,quality})});
    const labels={1:'Marked hard',3:'Got it!',5:'Perfect!'};
    toast(labels[quality]||'Reviewed','success');
    loadSpacedRep();
  } catch(err){toast(err.message,'error');}
};

/* ════════════════════════════════════════
   FRIENDS
════════════════════════════════════════ */
document.getElementById('friend-search-btn').addEventListener('click', searchFriends);
document.getElementById('friend-search').addEventListener('keydown', e=>{ if(e.key==='Enter') searchFriends(); });

async function searchFriends() {
  const q=document.getElementById('friend-search').value.trim();
  if(!q){toast('Enter a name or email','error');return;}
  try {
    const d=await api(`/friends/search?q=${encodeURIComponent(q)}`);
    document.getElementById('friend-results').innerHTML = !d.users.length
      ? '<p class="empty">No users found.</p>'
      : d.users.map(u=>personCardHTML(u, 'search')).join('');
  } catch(err){toast(err.message,'error');}
}

async function loadFriends() {
  try {
    const d=await api('/friends');
    document.getElementById('friends-count').textContent = d.friends.length;
    document.getElementById('req-count').textContent     = d.received.length;

    document.getElementById('friends-list').innerHTML = d.friends.length
      ? d.friends.map(u=>personCardHTML(u,'friend')).join('')
      : '<p class="empty">No friends yet.</p>';

    document.getElementById('friend-requests').innerHTML = d.received.length
      ? d.received.map(u=>`
          <div class="req-item">
            <div class="req-avatar" style="background:${u.avatarColor||'#f0b429'}">${initials(u.name)}</div>
            <div class="req-info"><div class="req-name">${u.name}</div><div class="req-college">${u.collegeName||'—'}</div></div>
            <div class="req-btns">
              <button class="btn-secondary btn-sm" onclick="acceptFriend('${u._id}')">✓ Accept</button>
              <button class="btn-secondary btn-sm" style="border-color:var(--red);color:var(--red)" onclick="rejectFriend('${u._id}')">✕</button>
            </div>
          </div>`).join('')
      : '<p class="empty">No pending requests.</p>';

    // Update nav badge
    const badge=document.getElementById('req-nav-badge');
    if(d.received.length){badge.textContent=d.received.length;badge.classList.remove('hidden');}
    else badge.classList.add('hidden');
  } catch(e){console.error(e);}
}

async function loadFriendBadge() {
  try {
    const d=await api('/friends');
    const badge=document.getElementById('req-nav-badge');
    if(d.received.length){badge.textContent=d.received.length;badge.classList.remove('hidden');}
    else badge.classList.add('hidden');
  } catch(e){}
}

function personCardHTML(u, context) {
  let actionBtn='';
  if(context==='search') {
    if(u.friendStatus==='friend')        actionBtn=`<span class="chip green">Friends ✓</span>`;
    else if(u.friendStatus==='sent')     actionBtn=`<span class="chip">Request Sent</span>`;
    else if(u.friendStatus==='received') actionBtn=`<button class="btn-secondary btn-sm" onclick="acceptFriend('${u._id}')">✓ Accept</button>`;
    else                                  actionBtn=`<button class="btn-secondary btn-sm" onclick="addFriend('${u._id}',this)">+ Add Friend</button>`;
  } else if(context==='friend') {
    actionBtn=`<button class="btn-secondary btn-sm" style="border-color:var(--red);color:var(--red)" onclick="removeFriend('${u._id}',this)">Remove</button>`;
  }
  return `<div class="person-card">
    <div class="pc-top">
      <div class="pc-avatar" style="background:${u.avatarColor||'#f0b429'}">${initials(u.name)}</div>
      <div class="pc-info"><div class="pc-name">${u.name}</div><div class="pc-college">${u.collegeName||'—'}</div></div>
    </div>
    <div class="pc-stats">
      <div class="pc-stat"><span>${u.totalQuizzesTaken||0}</span><label>Quizzes</label></div>
      <div class="pc-stat"><span style="color:${accColor(u.overallAccuracy||0)}">${u.overallAccuracy||0}%</span><label>Accuracy</label></div>
    </div>
    <div class="pc-actions">${actionBtn}</div>
  </div>`;
}

window.addFriend = async (id, btn) => {
  btn.disabled=true; btn.textContent='Sending…';
  try { await api(`/friends/request/${id}`,{method:'POST'}); btn.textContent='Sent ✓'; toast('Friend request sent!','success'); }
  catch(err){ toast(err.message,'error'); btn.disabled=false; btn.textContent='+ Add Friend'; }
};
window.acceptFriend = async (id) => {
  try { await api(`/friends/accept/${id}`,{method:'POST'}); toast('Friend added!','success'); loadFriends(); }
  catch(err){ toast(err.message,'error'); }
};
window.rejectFriend = async (id) => {
  try { await api(`/friends/reject/${id}`,{method:'POST'}); toast('Request rejected','info'); loadFriends(); }
  catch(err){ toast(err.message,'error'); }
};
window.removeFriend = async (id, btn) => {
  btn.disabled=true;
  try { await api(`/friends/${id}`,{method:'DELETE'}); toast('Friend removed','info'); loadFriends(); }
  catch(err){ toast(err.message,'error'); btn.disabled=false; }
};

/* ════════════════════════════════════════
   PROFILE
════════════════════════════════════════ */
// Avatar color picker
function initAvatarColors() {
  const row=document.getElementById('avatar-colors');
  if(!row) return;
  row.innerHTML = AVATAR_COLORS.map(c=>`<div class="av-color ${S.user?.avatarColor===c?'active':''}" style="background:${c}" onclick="selectAvatarColor('${c}')"></div>`).join('');
}

window.selectAvatarColor = (color) => {
  document.querySelectorAll('.av-color').forEach(el=>el.classList.toggle('active', el.style.background===color||el.style.backgroundColor===color));
  document.getElementById('prof-avatar').style.background = color;
  if(S.user) S.user.avatarColor = color;
};

// Bio character count
document.getElementById('pf-bio')?.addEventListener('input', function() {
  document.getElementById('bio-cnt').textContent = `${this.value.length}/300`;
});

async function loadProfile() {
  try {
    const d=await api('/profile');
    const u=d.profile;
    S.user = { ...S.user, ...u };

    // Display side
    const init=initials(u.name), color=u.avatarColor||'#f0b429';
    document.getElementById('prof-avatar').textContent   = init;
    document.getElementById('prof-avatar').style.background = color;
    document.getElementById('prof-name-disp').textContent  = u.name||'—';
    document.getElementById('prof-email-disp').textContent = u.email||'—';
    document.getElementById('prof-bio-disp').textContent   = u.bio||'No bio yet.';

    // Links
    const links=[];
    if(u.githubLink)    links.push(`<a class="prof-link" href="${u.githubLink}" target="_blank"><span>⌥</span><span>${u.githubLink}</span></a>`);
    if(u.linkedinLink)  links.push(`<a class="prof-link" href="${u.linkedinLink}" target="_blank"><span>in</span><span>${u.linkedinLink}</span></a>`);
    if(u.portfolioLink) links.push(`<a class="prof-link" href="${u.portfolioLink}" target="_blank"><span>◈</span><span>${u.portfolioLink}</span></a>`);
    document.getElementById('prof-links').innerHTML = links.join('');

    // Stats
    document.getElementById('ps-quizzes').textContent  = u.totalQuizzesTaken||0;
    document.getElementById('ps-accuracy').textContent = `${u.overallAccuracy||0}%`;
    const fd=await api('/friends');
    document.getElementById('ps-friends').textContent  = fd.friends?.length||0;

    // Edit form
    document.getElementById('pf-name').value      = u.name||'';
    document.getElementById('pf-bio').value       = u.bio||'';
    document.getElementById('bio-cnt').textContent = `${(u.bio||'').length}/300`;
    document.getElementById('pf-college').value   = u.collegeName||'';
    document.getElementById('pf-github').value    = u.githubLink||'';
    document.getElementById('pf-linkedin').value  = u.linkedinLink||'';
    document.getElementById('pf-portfolio').value = u.portfolioLink||'';
    document.getElementById('pf-role').value      = u.role||'student';

    initAvatarColors();

    // Weak areas
    const wa=(u.weakAreas||[]).filter(w=>w.accuracy<60);
    document.getElementById('prof-weak').innerHTML = wa.length
      ? wa.map(w=>`<span class="tag weak">${w.topic} (${w.accuracy}%)</span>`).join('')
      : '<span class="empty">No weak areas yet!</span>';

    updateUserUI();
  } catch(e){ console.error(e); }
}

document.getElementById('save-profile-btn').addEventListener('click', async () => {
  const btn=document.getElementById('save-profile-btn');
  setLoading(btn,true);
  try {
    const d=await api('/profile',{method:'PATCH',body:JSON.stringify({
      name:         document.getElementById('pf-name').value.trim(),
      bio:          document.getElementById('pf-bio').value.trim(),
      collegeName:  document.getElementById('pf-college').value.trim(),
      githubLink:   document.getElementById('pf-github').value.trim(),
      linkedinLink: document.getElementById('pf-linkedin').value.trim(),
      portfolioLink:document.getElementById('pf-portfolio').value.trim(),
      role:         document.getElementById('pf-role').value,
      avatarColor:  S.user?.avatarColor||'#f0b429'
    })});
    S.user={ ...S.user, ...d.user };
    localStorage.setItem('aac_user',JSON.stringify(S.user));
    toast('Profile saved!','success');
    loadProfile();
    updateUserUI();
  } catch(err){ toast(err.message,'error'); }
  finally{ setLoading(btn,false); }
});

/* ════════════════════════════════════════
   INIT
════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initAuth();
  initVoice();
  const today=new Date().toISOString().split('T')[0];
  const di=document.getElementById('plan-date');
  if(di) di.min=today;
});
