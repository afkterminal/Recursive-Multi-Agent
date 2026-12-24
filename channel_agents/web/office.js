'use strict';
const team = {
  creator: {name:'Mochi', role:'Creator', fur:'#dfaa72', dark:'#b77e4d', shirt:'#f4e7cc', accent:'#bf7953', description:'Mochi assembles each Python lesson from the shared syllabus, including code, an exercise, a solution, and the next lesson. Every package goes through independent review.'},
  reviewer: {name:'Cleo', role:'Reviewer', fur:'#a4a8b2', dark:'#787e8d', shirt:'#ece5ef', accent:'#929277', description:'Cleo checks lesson artifacts without seeing the creator’s reasoning. Fixed checks look for missing materials, syntax errors, transcript mismatches, accessibility metadata, and missing rights records.'},
  manager: {name:'Jasper', role:'Manager', fur:'#e3c798', dark:'#bd9b68', shirt:'#dde4cc', accent:'#68876a', description:'Jasper proposes bounded improvements, compares candidates with the baseline on training and held-out lessons, and accepts only changes that pass. Limits and review criteria cannot be changed by the agents.'}
};
function catSVG(role) {
  const c = team[role];
  return `<svg class="cat-svg" viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${c.name}, a bipedal cat wearing office clothes">
  <ellipse cx="62" cy="172" rx="34" ry="5" fill="#6b624a" opacity=".12"/>
  <path d="M87 133 C119 146 113 106 102 114" fill="none" stroke="${c.fur}" stroke-width="11" stroke-linecap="round"/>
  <path d="M43 132 L41 164 Q45 172 56 166 L58 137 M65 137 L66 166 Q78 172 82 164 L79 132" fill="${c.dark}" stroke="#665c4b" stroke-opacity=".15" stroke-width="2"/>
  <ellipse cx="47" cy="167" rx="13" ry="5" fill="#514f43"/><ellipse cx="75" cy="167" rx="13" ry="5" fill="#514f43"/>
  <path d="M36 89 Q59 81 84 89 L91 134 Q61 145 30 134 Z" fill="${c.shirt}" stroke="${c.dark}" stroke-width="1.4"/>
  <path d="M35 94 Q21 103 24 124 Q29 132 35 124 L40 109 M83 94 Q98 104 96 123 Q92 132 85 124 L79 108" fill="${c.shirt}" stroke="${c.dark}" stroke-width="1.4"/>
  <ellipse cx="28" cy="125" rx="7" ry="8" fill="${c.fur}"/><ellipse cx="91" cy="125" rx="7" ry="8" fill="${c.fur}"/>
  <path d="M44 86 L60 100 L76 86 L71 107 L60 100 L49 107 Z" fill="#fff9ec"/>
  ${role === 'manager' ? '<path d="M57 100 L64 100 L67 122 L61 130 L55 122 Z" fill="#68876a"/>' : `<path d="M43 110 Q60 118 78 110 L79 136 Q61 143 41 135 Z" fill="${c.accent}" opacity=".8"/><path d="M46 92 L44 115 M76 92 L78 115" stroke="${c.accent}" stroke-width="4"/>`}
  <path d="M27 50 L22 14 Q22 8 29 14 L48 29 Q60 25 75 29 L94 13 Q101 8 99 19 L96 52 Q101 83 78 92 Q59 101 39 91 Q18 81 27 50 Z" fill="${c.fur}" stroke="${c.dark}" stroke-width="1.6"/>
  <path d="M28 21 L31 44 L43 32 Z M91 21 L79 33 L94 43 Z" fill="#d99f8e"/>
  <path d="M49 29 L52 41 M61 28 L61 40 M72 30 L69 41" stroke="${c.dark}" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="60" cy="77" rx="22" ry="15" fill="#f5e7d0" opacity=".85"/>
  <path d="M37 58 Q43 54 48 58 M73 58 Q79 54 84 58" stroke="#534f42" stroke-width="2" fill="none" stroke-linecap="round"/>
  <ellipse cx="44" cy="63" rx="3" ry="4" fill="#414a3f"/><ellipse cx="78" cy="63" rx="3" ry="4" fill="#414a3f"/>
  <circle cx="45" cy="62" r="1" fill="white"/><circle cx="79" cy="62" r="1" fill="white"/>
  <path d="M55 73 Q60 70 65 73 L60 78 Z" fill="#b77b71"/><path d="M60 78 L60 82 Q55 87 52 82 M60 82 Q65 87 69 82" fill="none" stroke="#7d6654" stroke-width="1.3" stroke-linecap="round"/>
  <path d="M24 70 L39 73 M22 78 L38 78 M82 73 L99 69 M83 79 L101 79" stroke="${c.dark}" stroke-width="1.1"/>
  ${role === 'reviewer' ? '<g fill="none" stroke="#555d61" stroke-width="2"><rect x="32" y="54" width="23" height="19" rx="7"/><rect x="67" y="54" width="23" height="19" rx="7"/><path d="M55 60 Q61 56 67 60"/></g>' : ''}
  </svg>`;
}
document.querySelectorAll('[data-cat]').forEach(el => el.innerHTML = catSVG(el.dataset.cat));
document.querySelectorAll('[data-portrait]').forEach(el => el.innerHTML = catSVG(el.dataset.portrait));
const dialog = document.querySelector('#agent-dialog');
document.querySelectorAll('[data-agent]').forEach(button => button.addEventListener('click', () => {
  const role = button.dataset.agent, cat = team[role];
  document.querySelector('#dialog-portrait').innerHTML = catSVG(role);
  document.querySelector('#dialog-role').textContent = cat.role.toUpperCase();
  document.querySelector('#dialog-name').textContent = cat.name;
  document.querySelector('#dialog-description').textContent = cat.description;
  dialog.showModal();
}));
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());

let token, seen = 0, runNumber = -1, queue = [], animating = false, latestReport = null, serverBusy = false;
const demoButton = document.querySelector('#run'), productionButton = document.querySelector('#production');
function setControls() {
  const busy = serverBusy || animating || queue.length > 0;
  demoButton.disabled = productionButton.disabled = busy || !token;
  demoButton.querySelector('span').textContent = busy ? 'Team at work…' : 'Start a demo';
  document.querySelector('#office-status').textContent = busy ? 'Following the run log' : 'Team is ready';
  document.querySelector('#live-badge').textContent = busy ? 'RUN LOG' : 'READY';
}
function addEvent(event) {
  const role = team[event.agent] ? event.agent : 'manager', cat = team[role];
  document.querySelector('.empty-activity')?.remove();
  const row = document.createElement('div'); row.className = 'event';
  const icon = document.createElement('div'); icon.className = 'event-icon'; icon.textContent = cat.name[0];
  const content = document.createElement('div'), title = document.createElement('strong'), clock = document.createElement('time'), message = document.createElement('p');
  title.textContent = cat.name; clock.textContent = new Date(event.time * 1000).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}); message.textContent = event.message;
  content.append(title, clock, message); row.append(icon, content);
  const list = document.querySelector('#activity-list'); list.append(row); list.scrollTop = list.scrollHeight;
  document.querySelectorAll('.station').forEach(el => el.classList.remove('working'));
  document.querySelector(`.${role}-station`).classList.add('working');
  document.querySelector(`#${role}-bubble`).textContent = event.message;
  document.querySelector(`#${role}-state`).textContent = '● ' + (role === 'creator' ? 'Creating lessons' : role === 'reviewer' ? 'Checking the work' : 'Coordinating improvements');
}
function drainQueue() {
  if (animating || !queue.length) return;
  animating = true; setControls();
  function next() {
    if (queue.length) {
      addEvent(queue.shift());
      window.setTimeout(next, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
    } else {
      animating = false;
      document.querySelectorAll('.station').forEach(el => el.classList.remove('working'));
      Object.keys(team).forEach(role => document.querySelector(`#${role}-state`).textContent = '● Ready for the next task');
      setControls(); renderReport();
    }
  } next();
}
function renderReport() {
  if (!latestReport || animating || queue.length) return;
  document.querySelector('#iterations').textContent = latestReport.experiments.filter(e => e.accepted).length;
  document.querySelector('#lessons').textContent = latestReport.evaluation ? Object.keys(latestReport.evaluation.findings).length : 0;
  document.querySelector('#result').textContent = latestReport.status === 'completed'
    ? `${latestReport.demo ? 'Demo complete. Policy changes were staged only.' : 'Lessons saved. Evaluated policy is active.'} Report and lesson packages are in runtime/runs/${latestReport.run_id}/.`
    : `Stopped: ${latestReport.reason}. The active policy was retained. Check the local alerts log.`;
  document.querySelector('#report').disabled = false;
}
async function poll() {
  try {
    const response = await fetch('/api/state'); if (!response.ok) throw Error('Office unavailable');
    const state = await response.json(); token = state.token; serverBusy = state.busy;
    document.querySelector('#connection').textContent = 'Connected · Local workflow';
    if (state.run_number !== runNumber) {
      runNumber = state.run_number; seen = 0; queue = [];
      if (runNumber > 0) document.querySelector('#activity-list').replaceChildren();
    }
    if (state.events.length < seen) seen = 0;
    queue.push(...state.events.slice(seen)); seen = state.events.length;
    latestReport = state.report;
    if (state.error) document.querySelector('#result').textContent = `Run failed: ${state.error}`;
    drainQueue(); setControls(); renderReport();
  } catch (error) {
    token = null; setControls();
    document.querySelector('#connection').textContent = 'Disconnected · Check the local server';
  } finally { window.setTimeout(poll, 900); }
}
async function start(mode) {
  demoButton.disabled = productionButton.disabled = true;
  try {
    const response = await fetch('/api/run', {method:'POST', headers:{'Content-Type':'application/json', 'X-Office-Token':token}, body:JSON.stringify({mode})});
    if (!response.ok) { const data = await response.json(); throw Error(data.error); }
    seen = 0; queue = []; latestReport = null; serverBusy = true;
    document.querySelector('#activity-list').replaceChildren();
    document.querySelector('#report').disabled = true;
    document.querySelector('#iterations').textContent = '0'; document.querySelector('#lessons').textContent = '0';
    document.querySelector('#result').textContent = 'Following real workflow events. The office plays the log at a readable pace; execution may finish sooner.';
  } catch (error) { document.querySelector('#result').textContent = error.message; }
  setControls();
}
demoButton.addEventListener('click', () => start('demo'));
productionButton.addEventListener('click', () => start('run'));
document.querySelector('#report').addEventListener('click', () => {
  if (!latestReport) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(latestReport, null, 2)], {type:'application/json'}));
  const link = document.createElement('a'); link.href = url; link.download = `pawspace-${latestReport.run_id}.json`; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});
setControls(); poll();
