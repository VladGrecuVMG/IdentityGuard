import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, act, suggest, person, roles } from './dist/policy.mjs';
const id = 1001;
const approve = { type: 'approve', index: 0, id, role: roles[6] };
test('seed and payment conflict', () => {
  const s = seed();
  assert.equal(s.people.length, 1000);
  assert.throws(() => act(s, approve), /Conflicting/);
  act(s, { ...approve, type: 'reject' });
  assert.throws(() => act(s, approve), /pending/);
});
test('transfer invalidates outstanding work and requires reapproval', () => {
  const s = seed();
  act(s, { type: 'move', team: 'HR', id });
  assert.deepEqual(person(s, id).access, []);
  assert.equal(s.requests[1].status, 'Cancelled');
  assert.ok(!s.reviews.some((r) => r.id === id && r.status === 'Open'));
  act(s, { ...approve, role: roles[1] });
  assert.deepEqual(person(s, id).access, [roles[1]]);
});
test('join and leave', () => {
  const s = seed();
  act(s, { type: 'join', team: 'Sales', name: 'Ana Test' });
  assert.deepEqual(person(s, 2001).access, ['Sales CRM']);
  act(s, { type: 'leave', id: 2001 });
  assert.deepEqual(person(s, 2001).access, []);
  assert.throws(() => act(s, { type: 'move', id: 2001, team: 'HR' }), /active/);
});
test('recertification can revoke an assignment once', () => {
  const s = seed(),
    index = s.reviews.findIndex((r) => r.id === id),
    a = { type: 'revoke', id, index, role: roles[0] };
  act(s, a);
  assert.ok(!person(s, id).access.includes(roles[0]));
  assert.throws(() => act(s, a));
});
test('duplicate submissions', () => {
  const s = seed(),
    a = { type: 'request', role: roles[3], id, reason: 'Project' };
  act(s, a);
  assert.throws(() => act(s, a), /pending/);
});
test('role suggestions and abstention', () => {
  assert.equal(suggest('Financial reports for budget planning'), roles[0]);
  assert.equal(suggest('approve payments'), roles[6]);
  assert.equal(suggest('help please'), null);
});
import { planChange } from './dist/policy.mjs';
test('preview has no side effects and matches the applied transfer', () => {
  const s = seed(),
    snapshot = structuredClone(s);
  const plan = planChange(s, id, 'HR');
  assert.deepEqual(s, snapshot);
  assert.deepEqual(plan.cancelled, ['Approve payments']);
  assert.deepEqual(plan.closed, ['Financial reports', 'Create payments']);
  act(s, { type: 'move', team: 'HR', id });
  assert.equal(s.requests[0].role, plan.requested);
  assert.deepEqual(
    s.log
      .filter((e) => e.id === id && e.event === 'Revoked')
      .map((e) => e.detail)
      .reverse(),
    plan.removed,
  );
});
test('invalid department cannot cause a partial transfer', () => {
  const s = seed(),
    before = structuredClone(s);
  for (const team of [undefined, 'Finance', 'Unknown', '__proto__'])
    assert.throws(() => act(s, { type: 'move', team, id }));
  assert.deepEqual(s, before);
});
test('two competing payment requests cannot both be approved', () => {
  const s = seed(),
    id = 1111;
  for (const role of roles.slice(5, 7))
    act(s, { type: 'request', role, id, reason: 'Cover for colleague' });
  act(s, {
    type: 'approve',
    index: 0,
    role: roles[6],
    id,
    note: 'Cover authorised',
  });
  assert.match(s.log[0].detail, /Cover authorised/);
  assert.throws(
    () => act(s, { type: 'approve', index: 1, role: roles[5], id }),
    /Conflicting/,
  );
});
test('the 1,000 identities remain distinct throughout offboarding', () => {
  const s = seed();
  assert.equal(new Set(s.people.map((p) => p.name)).size, 1000);
  for (const p of s.people) if (p.active) act(s, { type: 'leave', id: p.id });
  assert.ok(s.people.every((p) => !p.active && p.access.length === 0));
  assert.ok(s.requests.every((q) => q.status !== 'Pending'));
  assert.ok(s.reviews.every((q) => q.status !== 'Open'));
});
