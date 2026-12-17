export const teams = {
  Finance: 'Financial reports',
  HR: 'People directory',
  Engineering: 'Source control',
  Sales: 'Sales CRM',
  Operations: 'Inventory',
};
export const roles = [
  ...Object.values(teams),
  'Create payments',
  'Approve payments',
  'Payroll admin',
];
export const risk = (role) => (roles.indexOf(role) >= 5 ? 'High' : 'Standard');
export const conflict = (u, role) =>
  ['Create payments', 'Approve payments'].every(
    (r) => u.access.includes(r) || role === r,
  );
export const person = (s, id) => s.people.find((p) => p.id === id);
export function seed() {
  const first =
    'Ana Luca Mara David Sofia Paul Clara Eric Ioana Victor Elena Tudor Irina Alex Sara Matei Eva Mihai Bianca Radu Andrei Maria Daria Dan Alina'.split(
      ' ',
    );
  const last =
    'Pop Martin Roth Stan Klein Ionescu Dobre Weber Keller Matei Schmidt Ivan Novak Popa Haas Moldovan Marin Pavel Ene Neagu Nagy Filip Varga Dumitru Voicu Petrescu Wagner Toma Ilie Luca Rusu Roman Simon Mayer Damian Urban Munteanu Fischer Badea Wolf'.split(
      ' ',
    );
  const people = Array.from({ length: 1000 }, (_, i) => {
    const team = Object.keys(teams)[(i + Math.floor(i / 25)) % 5];
    return {
      id: 1001 + i,
      name: first[i % 25] + ' ' + last[((i % 25) * 7 + Math.floor(i / 25)) % 40],
      team,
      active: i < 984,
      access:
        i >= 984
          ? []
          : [teams[team], ...(i % 17 === 0 ? ['Create payments'] : [])],
    };
  });
  const s = { people, requests: [], reviews: [], log: [] };
  for (let day = 13; day >= 0; day--) {
    const count = [5, 9, 7, 13, 10, 16, 12, 8, 14, 18, 15, 21, 17, 24][
      13 - day
    ];
    for (let j = 0; j < count; j++) {
      const u = people[80 + day * 30 + j],
        time = Date.now() - day * 86400000 - (count - j) * 60000;
      const role = u.access[0],
        status = j % 5 ? 'Retained' : 'Revoked';
      const item = j % 5 ? role : roles[(roles.indexOf(role) + 1) % 5];
      s.reviews.unshift({ id: u.id, role: item, status });
      s.log.unshift({
        time,
        id: u.id,
        event: status,
        detail: item,
        actor: 'Demo reviewer',
      });
    }
  }
  for (const u of people.slice(0, 64))
    for (const role of u.access)
      s.reviews.push({ id: u.id, role, status: 'Open' });
  for (const [i, r] of [
    [7, 3],
    [6, 7],
    [5, 4],
    [4, 2],
    [3, 0],
    [2, 5],
    [1, 0],
    [0, 6],
  ])
    act(
      s,
      {
        type: 'request',
        id: 1001 + i,
        role: roles[r],
        reason: 'Quarter-end project coverage',
      },
      Date.now() - (i + 1) * 60000,
    );
  return s;
}
function check(condition, message) {
  if (!condition) throw Error(message);
}
// The preview and the write path use the same plan. A preview never changes state.
export function planChange(s, id, team) {
  const u = person(s, id);
  check(u?.active, 'Select an active identity.');
  if (team !== undefined)
    check(
      Object.hasOwn(teams, team) && team !== u.team,
      'Choose another department.',
    );
  return {
    removed: [...u.access],
    cancelled: s.requests
      .filter((q) => q.id === id && q.status === 'Pending')
      .map((q) => q.role),
    closed: s.reviews
      .filter((q) => q.id === id && q.status === 'Open')
      .map((q) => q.role),
    requested: team === undefined ? null : teams[team],
  };
}

export function act(s, a, time = Date.now()) {
  const { type, id, team, role, index } = a;
  check(
    a.note === undefined ||
      (typeof a.note === 'string' && a.note.length <= 180),
    'Use at most 180 characters.',
  );
  const note = a.note?.trim() || '';
  const decisionDetail = note ? role + ' · ' + note : role;
  let u = person(s, id);
  function log(event, detail, actor = 'Vlad Grecu') {
    s.log.unshift({ time, id: u.id, event, detail, actor });
  }
  function request(r, reason) {
    check(
      roles.includes(r) && !u.access.includes(r),
      'Choose an unassigned role.',
    );
    check(
      !s.requests.some(
        (q) => q.id === u.id && q.role === r && q.status === 'Pending',
      ),
      'Request already pending.',
    );
    s.requests.unshift({ id: u.id, role: r, reason, status: 'Pending' });
    log('Requested', r + ' · ' + reason, 'Workflow');
  }
  if (type === 'join') {
    check(
      typeof a.name === 'string' &&
        /^[\p{L}][\p{L} .'-]{1,59}$/u.test(a.name.trim()) &&
        Object.hasOwn(teams, team),
      'Check the name and department.',
    );
    u = {
      name: a.name.trim(),
      team,
      id: s.people[0].id > 2000 ? s.people[0].id + 1 : 2001,
      active: true,
      access: [teams[team]],
    };
    s.people.unshift(u);
    log('Joined', team + ' · granted ' + teams[team]);
    return;
  }
  check(u?.active, 'Select an active identity.');
  if (type === 'request') {
    check(
      typeof a.reason === 'string' &&
        a.reason.trim().length > 2 &&
        a.reason.length <= 180,
      'Provide a business reason (3–180 characters).',
    );
    request(role, a.reason.trim());
  } else if (type === 'approve' || type === 'reject') {
    const q = s.requests[index];
    check(
      q?.id === id && q.status === 'Pending' && q.role === role,
      'Request no longer pending.',
    );
    if (type === 'approve') {
      check(
        !conflict(u, role),
        'Conflicting payment duties. Reject this request.',
      );
      u.access.push(role);
    }
    q.status = type === 'approve' ? 'Approved' : 'Rejected';
    q.note = note;
    log(q.status, decisionDetail);
  } else if (type === 'move' || type === 'leave') {
    const moving = type === 'move';
    if (moving) check(typeof team === 'string', 'Choose a department.');
    const plan = planChange(s, id, moving ? team : undefined);
    for (const q of [...s.requests, ...s.reviews])
      if (q.id === id && ['Pending', 'Open'].includes(q.status)) {
        log(
          q.status === 'Open' ? 'Review closed' : 'Request cancelled',
          q.role,
        );
        q.status = 'Cancelled';
      }
    for (const r of plan.removed) log('Revoked', r, 'Workflow');
    u.access = [];
    if (moving) {
      log('Transferred', u.team + ' → ' + team);
      u.team = team;
      request(plan.requested, 'Department transfer');
    } else {
      u.active = false;
      log('Offboarded', u.team);
    }
  } else if (type === 'retain' || type === 'revoke') {
    const q = s.reviews[index];
    check(
      q?.id === id &&
        q.status === 'Open' &&
        q.role === role &&
        u.access.includes(role),
      'Review no longer open.',
    );
    if (type === 'revoke') u.access = u.access.filter((r) => r !== role);
    q.status = type === 'retain' ? 'Retained' : 'Revoked';
    q.note = note;
    log(q.status, decisionDetail);
  } else throw Error('Unknown action.');
}

// Multinomial naive Bayes. One tiny English training document per role.
const examples = [
  'finance financial reporting reports revenue budget statements forecasting accounting',
  'human resources hr people directory employee profiles staff contact details',
  'developer code source repository control git engineering software',
  'sales opportunities crm leads customer contracts pipeline',
  'operations inventory stock warehouse supplies tracking',
  'create payments submit initiate invoices vendors transfer prepare',
  'approve payments authorize sign release bank approval',
  'payroll salaries payslips compensation salary admin wages',
];
const words = (t) => t.toLowerCase().match(/[a-z]+/g) || [];
const docs = examples.map(words),
  vocab = new Set(docs.flat());
export function suggest(text) {
  const known = words(text).filter((w) => vocab.has(w));
  const scores = docs.map((d) =>
    known.reduce(
      (sum, w) =>
        sum +
        Math.log(
          (1 + d.filter((x) => x === w).length) / (d.length + vocab.size),
        ),
      0,
    ),
  );
  const [a, b] = [...scores].sort((x, y) => y - x);
  return a - b < 0.35 ? null : roles[scores.indexOf(a)];
}
