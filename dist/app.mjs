import {
  planChange,
  teams,
  roles,
  risk,
  conflict,
  person,
  act,
  seed,
  suggest,
} from './policy.mjs';
const $ = (q) => document.querySelector(q),
  modal = $('dialog');
const api = location.origin === 'http://127.0.0.1:8787',
  key = 'ig-lab-v2';
let s,
  version,
  volatile = false;
if (api) ({ state: s, version } = await (await fetch('/api/state')).json());
function local() {
  try {
    return JSON.parse(localStorage.getItem(key)) || seed();
  } catch {
    volatile = true;
    return seed();
  }
}
if (!api) s = local();
const pages = [
  'Overview',
  'Identities',
  'Access requests',
  'Access reviews',
  'Role catalog',
  'Audit log',
];
const icons = [
  'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'M16 21v-2a5 5 0 00-5-5H7a5 5 0 00-5 5v2 M13 7a4 4 0 11-8 0 4 4 0 018 0 M17 4q6 3 0 7 M18 14q5 1 4 7',
  'M3 5h18v15H3z M3 13h5l2 3h4l2-3h5',
  'M12 2l9 4v6q0 6-9 10-9-4-9-10V6z M8 12l3 3 5-6',
  'M14 4a6 6 0 00-7 8l-5 5v5h5v-3h3l3-3a6 6 0 101-12 M16 8h.1',
  'M3 11a9 9 0 119 10 M3 5v6h6 M12 7v6l4 2',
  'M12 3L2 21H22Z M12 10v4 M12 17v.1',
];
const icon = (i) =>
  `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[i]}"/></svg>`;
const esc = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const btn = (a, t, c = '', off = false) =>
  `<button data-a="${a}" class="${c}" ${off ? 'disabled' : ''}>${t}</button>`;
const pill = (v, c = '') => `<span class="pill ${c}">${v}</span>`;
const who = (u) =>
  `<section><b class="avatar ${['', 'blue', 'gold', ''][u.id % 4]}">${u.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(
      0,
      2,
    )}</b><div><b>${esc(u.name)}</b><small>IG-${u.id}</small></div></section>`;
const get = (id) => person(s, +id);
const pending = () => s.requests.filter((q) => q.status === 'Pending');
const blocked = (q) => conflict(get(q.id), q.role);
let page = 0,
  offset = 0,
  query = '',
  filter = '',
  timer;
function go(n, f = '') {
  page = n;
  offset = 0;
  query = '';
  filter = f;
  render();
}
function graph() {
  const dates = Array.from(
    { length: 14 },
    (_, i) => new Date(Date.now() - (13 - i) * 86400000),
  );
  const counts = dates.map(
    (d) =>
      s.log.filter((e) => new Date(e.time).toDateString() === d.toDateString())
        .length,
  );
  const step = Math.ceil(Math.max(4, ...counts) / 4);
  const points = counts.map((n, i) => [
    30 + i * 36,
    147 - (132 * n) / (4 * step),
  ]);
  const line = points
    .map(([x, y], i) =>
      i
        ? `C${x - 18} ${points[i - 1][1]} ${x - 18} ${y} ${x} ${y}`
        : `M${x} ${y}`,
    )
    .join(' ');
  return `<svg class="graph" viewBox="0 0 525 180" role="img" aria-label="Daily audit events for the past two weeks"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#8572ff" stop-opacity=".3"/><stop offset="1" stop-color="#8572ff" stop-opacity=".02"/></linearGradient></defs>
 ${[0, 1, 2, 3, 4].map((i) => `<path stroke="#e6e8f4" stroke-dasharray="4 4" d="M30 ${147 - i * 33}h468"/><text x="0" y="${151 - i * 33}" fill="#757b94" font-size="12">${i * step}</text>`).join('')}
 <path fill="url(#fade)" d="${line}V147H30Z"/><path stroke="#7058eb" stroke-width="3" fill="none" d="${line}"/>
 ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 13 ? 5 : 3}" fill="#7159ed" stroke="white"><title>${dates[i].toDateString()} · ${counts[i]} events</title></circle>${i % 3 === 0 ? `<text x="${x}" y="171" text-anchor="middle" fill="#757b94" font-size="12">${dates[i].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</text>` : ''}`).join('')}</svg>`;
}
function overview() {
  const q = pending(),
    r = s.reviews.filter((x) => x.status !== 'Cancelled'),
    n = r.length;
  const counts = ['Retained', 'Revoked', 'Open'].map(
    (st) => r.filter((x) => x.status === st).length,
  );
  const [kept, removed, open] = counts,
    done = (100 * (n - open)) / n;
  const colors = ['#7058eb', '#f6ae57', '#e4e6f4'];
  return `<div class="cards">${[
    [
      'Active identities',
      s.people.filter((u) => u.active).length,
      1,
      'Active',
      '',
    ],
    ['Pending requests', q.length, 2, 'Pending', 'gold'],
    ['Open reviews', open, 3, 'Open', 'blue'],
    ['Policy conflicts', q.filter(blocked).length, 6, 'Conflicts', 'red'],
  ]
    .map(([label, v, i, f, c]) =>
      btn(
        'go:' + (i === 6 ? 2 : i) + ':' + f,
        `<div class="row"><span class="badge ${c}">${icon(i)}</span>${label}</div><b class="num">${v}</b>`,
        'box',
      ),
    )
    .join('')}</div>
 <div class="charts"><div class="box"><div class="row"><h2>Access activity</h2><small>Last 14 days</small></div><small>Audit events per day</small>${graph()}</div>
 <div class="box"><h2>Review progress</h2><small>Quarterly access certification</small><section class="summary"><div class="ring" style="background:conic-gradient(${colors[0]} ${(100 * kept) / n}%,${colors[1]} 0 ${done}%,${colors[2]} 0)"><div><b class="num">${Math.round(done)}%</b><small>Complete</small></div></div><div class="legend">${counts.map((v, i) => `<div class="row"><span><i class="dot" style="background:${colors[i]}"></i>${['Retained', 'Revoked', 'Open'][i]}</span><b>${v}</b></div>`).join('')}</div></section></div></div>`;
}
const options = (list, v) =>
  list
    .map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`)
    .join('');
function render() {
  $('#mode').textContent =
    '●  ' +
    (api ? 'Local API' : volatile ? 'Temporary demo' : 'Demo workspace');
  $('#crumb').innerHTML =
    `<span class="muted">Governance　/　</span>${pages[page]}`;
  $('nav').innerHTML = pages
    .map(
      (t, i) =>
        (i === 0
          ? '<label>WORKSPACE</label>'
          : i === 3
            ? '<label>GOVERNANCE</label>'
            : '') +
        btn(
          'go:' + i,
          icon(i) + t + (i === 2 ? `<em>${pending().length}</em>` : ''),
          i === page ? 'active' : '',
        ),
    )
    .join('');
  const filters = [
    [],
    ['Active', 'Inactive'],
    ['Pending', 'Conflicts', 'Approved', 'Rejected', 'Cancelled'],
    ['Open', 'Retained', 'Revoked', 'Cancelled'],
    ['Standard', 'High'],
    [],
  ][page];
  $('article').innerHTML =
    `<div class="row top"><div><h1>${page ? pages[page] : 'Governance overview'}</h1><p>${['Monitor identity activity, approvals and policy conflicts.', 'Manage joiners, movers and leavers.', 'Check business reasons and conflicting duties before approval.', 'Confirm or revoke each assignment in the quarterly snapshot.', 'Department defaults and additional access rights.', 'Trace every decision in this simulation.'][page]}</p></div><div class="flex">${page === 1 ? btn('join', '＋ Add identity', 'primary') : page === 5 ? btn('export', '↓ Export JSON') : page === 3 ? '' : btn('request', '＋ New request', 'primary')}</div></div>
 ${page ? '' : overview()}<div class="box data"><div class="row bar">${page ? `<input id="query" aria-label="Search" placeholder="Search ${pages[page].toLowerCase()}…" value="${esc(query)}">${filters.length ? `<select id="filter" aria-label="Filter">${options(['All', ...filters], filter)}</select>` : ''}` : `<h2>Pending requests</h2>${btn('go:2:Pending', 'View all →', 'link')}`}</div><div id="grid"></div></div>`;
  if ($('#query'))
    $('#query').oninput = (e) => {
      query = e.target.value;
      offset = 0;
      grid();
    };
  if ($('#filter'))
    $('#filter').onchange = (e) => {
      filter = e.target.value;
      offset = 0;
      grid();
    };
  grid();
}
function grid() {
  const headers = [
    'Identity|Requested role|Department|Policy check|Action',
    'Identity|Department|Roles|Status|Action',
    'Identity|Requested role|Policy check|Status|Action',
    'Identity|Department|Role|Status|Decision',
    'Role|Default for|Risk|Assignments',
    'Timestamp|Identity|Event|Details|Actor',
  ][page].split('|');
  const data = [s.requests, s.people, s.requests, s.reviews, roles, s.log][
    page
  ];
  const rows = [];
  data.forEach((v, i) => {
    const u = page === 1 ? v : get(v.id),
      status =
        page === 1
          ? v.active
            ? 'Active'
            : 'Inactive'
          : page === 4
            ? risk(v)
            : v.status;
    const clash =
      (page === 0 || page === 2) && status === 'Pending' && blocked(v);
    if (!page && status !== 'Pending') return;
    if (
      filter &&
      filter !== 'All' &&
      (filter === 'Conflicts' ? !clash : status !== filter)
    )
      return;
    const dept =
      page === 4 ? Object.keys(teams).find((t) => teams[t] === v) : u.team;
    if (
      query &&
      ![
        u?.name,
        'IG-' + u?.id,
        dept,
        status,
        v.role,
        v.detail,
        v.event,
        v.actor,
        v.reason,
        page === 4 ? v : '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase())
    )
      return;
    rows.push(() => {
      const state = pill(
        status,
        ['Pending', 'Open'].includes(status)
          ? 'gold'
          : ['Rejected', 'Inactive', 'Revoked', 'High'].includes(status)
            ? 'red'
            : status === 'Cancelled'
              ? 'blue'
              : '',
      );
      if (page === 1)
        return [
          who(u),
          dept,
          u.access.length,
          state,
          btn('user:' + u.id, 'Manage'),
        ];
      if (page === 4)
        return [
          v,
          dept || 'By request',
          state,
          s.people.filter((p) => p.access.includes(v)).length,
        ];
      if (page === 5)
        return [
          new Date(v.time).toLocaleString('en-GB'),
          who(u),
          v.event,
          '<div class="wrap">' + esc(v.detail) + '</div>',
          v.actor,
        ];
      if (page === 3)
        return [
          who(u),
          dept,
          v.role,
          state,
          status === 'Open' ? btn('review:' + i, 'Decide') : '—',
        ];
      return [
        who(u),
        v.role,
        ...(page ? [] : [dept]),
        status !== 'Pending'
          ? '—'
          : clash
            ? pill('SoD conflict', 'red')
            : pill('Clear'),
        ...(page ? [state] : []),
        btn('decide:' + i, status === 'Pending' ? 'Review' : 'Details', 'link'),
      ];
    });
  });
  const size = page ? 10 : 5;
  if (offset >= rows.length) offset = 0;
  $('#grid').innerHTML =
    '<div class="scroll"><table><thead><tr>' +
    headers.map((h) => '<th>' + h + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows
      .slice(offset, offset + size)
      .map(
        (fn) =>
          '<tr>' +
          fn()
            .map((c, j) => '<td data-label="' + headers[j] + '">' + c + '</td>')
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div>' +
    (rows.length
      ? page
        ? `<div class="row bar"><small>${offset + 1}–${Math.min(offset + size, rows.length)} of ${rows.length}</small><section>${btn('prev', 'Previous', '', !offset)}${btn('next', 'Next', '', offset + size >= rows.length)}</section></div>`
        : ''
      : '<p class="bar">No matching records.</p>');
}
let submit,
  busy = false;
function show(title, body, save, label) {
  modal.innerHTML = `<div class="row"><h2>${title}</h2>${btn('close', '✕', 'link')}</div><form>${body}<p class="error" role="alert"></p>${label ? `<button class="primary" type="submit">${label}</button>` : ''}</form>`;
  submit = save;
  if (!modal.open) modal.showModal();
  $('form').onsubmit = (e) => {
    e.preventDefault();
    if (submit) submit();
  };
}
async function commit(action) {
  if (busy) return;
  busy = true;
  try {
    if (api) {
      const response = await fetch('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version, action }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data);
      s = data.state;
      version = data.version;
    } else {
      if (action.type === 'reset') s = seed();
      else act(s, action);
      try {
        localStorage.setItem(key, JSON.stringify(s));
      } catch {
        volatile = true;
      }
    }
    modal.close();
    render();
    clearTimeout(timer);
    if (action.type === 'move') go(2, 'Pending');
    $('#toast').textContent =
      action.type === 'reset'
        ? 'Demo restored'
        : 'Saved · View the audit log for details';
    timer = setTimeout(() => ($('#toast').textContent = ''), 2500);
  } catch (e) {
    $('.error').textContent = e.message;
  } finally {
    busy = false;
  }
}
function previewChange(u, moving) {
  const update = () => {
    const team = moving ? $('#team').value : undefined;
    const plan = planChange(s, u.id, team);
    const line = (label, items, style) =>
      items.length
        ? '<section class="impact"><b class="pill ' +
          style +
          '">' +
          label +
          '</b><span>' +
          items.map(esc).join(', ') +
          '</span></section>'
        : '';
    $('#impact').innerHTML =
      line('Revoke', plan.removed, 'red') +
      line('Cancel requests', plan.cancelled, 'gold') +
      line('Close reviews', plan.closed, 'blue') +
      (moving ? line('Request', [plan.requested], '') : '') +
      '<p>' +
      (moving
        ? 'Access will be empty until the new request is approved.'
        : 'This identity will be disabled.') +
      '</p>';
  };
  show(
    moving ? 'Transfer identity' : 'Confirm offboarding',
    who(u) +
      '<p>Current department · ' +
      u.team +
      '</p>' +
      (moving ? choose(Object.keys(teams).filter((t) => t !== u.team)) : '') +
      '<div id="impact"></div>',
    () =>
      commit({
        type: moving ? 'move' : 'leave',
        id: u.id,
        team: $('#team')?.value,
      }),
    moving ? 'Transfer' : 'Offboard',
  );
  if (moving) $('#team').onchange = update;
  update();
}
function newRequest(id) {
  const users = s.people.filter((u) => u.active);
  show(
    'New access request',
    `<label>Identity<select id="uid">${users.map((u) => `<option value="${u.id}" ${id === u.id ? 'selected' : ''}>${esc(u.name)} · IG-${u.id} · ${u.team}</option>`).join('')}</select></label><label>Business reason<textarea id="reason" required minlength="3" maxlength="180" rows="3" placeholder="I need financial reports for budget planning"></textarea></label>${btn('suggest', '✧ Suggest role from text', 'link')}<small id="hint">Local classifier · English only</small><label>Requested role<select id="role"></select></label><div class="note" id="check"></div>`,
    () =>
      commit({
        type: 'request',
        id: +$('#uid').value,
        role: $('#role').value,
        reason: $('#reason').value,
      }),
    'Submit request',
  );
  const check = () => {
    const r = $('#role').value;
    $('#check').textContent = !r
      ? 'No role available'
      : conflict(get($('#uid').value), r)
        ? 'Payment duties conflict. Approval will be blocked.'
        : risk(r) + ' risk · Reviewer approval required';
  };
  const update = () => {
    const u = get($('#uid').value);
    $('#role').innerHTML = options(
      roles.filter(
        (r) =>
          !u.access.includes(r) &&
          !pending().some((q) => q.id === u.id && q.role === r),
      ),
    );
    $('#hint').textContent = 'Local classifier · English only';
    check();
  };
  $('#uid').onchange = update;
  $('#role').onchange = check;
  update();
}
const choose = (list) =>
  `<label>Department<select id="team">${options(list)}</select></label>`;
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-a]');
  if (!target) return;
  e.preventDefault();
  const [a, k, f] = target.dataset.a.split(':'),
    i = +k,
    u = get(i);
  if (a === 'go') {
    modal.close();
    go(i, f);
    window.scrollTo(0, 0);
  }
  if (a === 'close') modal.close();
  if (a === 'next' || a === 'prev') {
    offset += a === 'next' ? 10 : -10;
    grid();
  }
  if (a === 'guide')
    show(
      'Walkthrough · Vlad Grecu',
      `<p>IdentityGuard is a single-user governance lab with fictional records. Use synthetic data only.</p><p><b>1. Investigate</b> the payment conflict for Ana Pop. Check why approval is blocked and reject it.</p><p><b>2. Transfer</b> Ana from Finance to HR under Identities. Check the revoked roles and approve her new request.</p><p><b>3. Verify</b> the sequence by searching IG-1001 in the audit log.</p><p>Reset the lab to repeat the demo.</p>${btn('go:2:Conflicts', 'Inspect conflicts', 'primary')}`,
    );
  if (a === 'reset')
    show(
      'Reset this lab?',
      '<p>All demo changes and local audit entries will be replaced with sample data.</p>',
      () => commit({ type: 'reset' }),
      'Reset lab',
    );
  if (a === 'join')
    show(
      'Add identity',
      '<label>Full name<input id="name" maxlength="60" required></label>' +
        choose(Object.keys(teams)) +
        '<p>Grants the default role for the selected department.</p>',
      () =>
        commit({
          type: 'join',
          team: $('#team').value,
          name: $('#name').value,
        }),
      'Create identity',
    );
  if (a === 'request') newRequest(i);
  if (a === 'suggest') {
    const r = suggest($('#reason').value);
    const available = Array.from($('#role').options).some((o) => o.value === r);
    $('#hint').textContent = !r
      ? 'Unclear request. Choose a role manually.'
      : available
        ? 'Suggested · ' + r
        : r + ' is already assigned or pending.';
    if (available) {
      $('#role').value = r;
      $('#role').onchange();
    }
  }
  if (a === 'history') {
    modal.close();
    page = 5;
    query = 'IG-' + i;
    offset = 0;
    filter = '';
    render();
  }
  if (a === 'user')
    show(
      'Identity details',
      `<p>${esc(u.name)} · ${u.team} · IG-${i}</p><div class="note">${u.access.join(' · ') || 'No assigned roles'}</div>${u.active ? `<div class="actions">${btn('request:' + i, 'Request role')}${btn('move:' + i, 'Transfer')}${btn('leave:' + i, 'Offboard', 'red')}</div>` : 'Inactive'}${btn('history:' + i, 'View audit trail →', 'link')}`,
    );
  if (a === 'move' || a === 'leave') previewChange(u, a === 'move');
  if (a === 'review' || a === 'decide') {
    const review = a === 'review',
      q = (review ? s.reviews : s.requests)[i],
      p = get(q.id),
      clash = !review && blocked(q) && q.status === 'Pending';
    show(
      review ? 'Certify access' : 'Request details',
      `<p>${esc(p.name)} · IG-${p.id}</p><div class="note"><b>${q.role}</b> · ${risk(q.role)} risk<br>${esc(q.reason || 'Quarterly certification')}</div><p>Current access · ${p.access.join(', ') || 'None'}</p>${clash ? '<p class="error">Segregation of duties violation. The same person cannot create and approve payments.</p>' : ''}${review || q.status === 'Pending' ? '<label>Decision note (optional)<textarea id="decision" rows="2" maxlength="180" placeholder="Why is this access needed?"></textarea></label>' : '<p>' + esc(q.note || 'No decision note') + '</p>'}<div class="actions">${review ? btn('retain:' + i, 'Retain', 'primary') + btn('revoke:' + i, 'Revoke', 'red') : q.status === 'Pending' ? btn('approve:' + i, 'Approve', 'primary', clash) + btn('reject:' + i, 'Reject', 'red') : q.status}</div>`,
    );
  }
  if (['retain', 'revoke', 'approve', 'reject'].includes(a)) {
    const q = (['retain', 'revoke'].includes(a) ? s.reviews : s.requests)[i];
    commit({
      type: a,
      index: i,
      id: q.id,
      role: q.role,
      note: $('#decision').value,
    });
  }
  if (a === 'export') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(s.log, null, 2)], { type: 'application/json' }),
    );
    link.download = 'identityguard-audit.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
});
render();
