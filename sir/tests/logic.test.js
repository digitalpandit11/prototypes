/* Business-rule tests: node tests/logic.test.js  (no dependencies) */
const assert = require('assert');
const path = require('path');
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => (mem[k] = String(v)) };
['core/utils', 'data/config', 'data/seed', 'data/store', 'services/query', 'services/actions']
  .forEach(f => require(path.join(__dirname, '..', 'js', f + '.js')));
const { store: S, Q, A, U } = globalThis.LMS;

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok -', name); };
S.load(); A.init();

test('seed volumes', () => {
  assert.strictEqual(S.db.leads.length, 300);
  assert.strictEqual(S.db.counsellors.length, 12);
  assert.strictEqual(S.db.campaigns.length, 20);
  assert.strictEqual(S.db.admissions.length, 40);
  assert(S.db.tasks.length >= 165, 'tasks ' + S.db.tasks.length);
});
test('seed follows lifecycle rules', () => {
  assert.strictEqual(S.db.leads.filter(Q.confirmed).length, S.db.admissions.filter(a => a.status === 'Confirmed').length);
  const bad = S.db.leads.filter(l => Q.isActive(l) && l.assignedCounsellorId && !l.nextFollowUpAt && !l.noFollowUpReason);
  assert.strictEqual(bad.length, 0, bad.map(l => l.id + ' ' + l.status).join());
  S.db.admissions.forEach(a => assert(Q.paid(a) <= a.netFee));
});
test('reports reconcile with leads', () => {
  const leads = Q.leads({});
  const m = Q.metrics(leads);
  const src = Q.bySource(leads);
  assert.strictEqual(U.sum(src, r => r.total), m.total);
  assert.strictEqual(U.sum(src, r => r.confirmed), m.confirmed);
  assert.strictEqual(U.sum(Q.byBranch(leads), r => r.revenue), m.revenue);
  assert.strictEqual(src.find(r => r.name === 'Referral').cpl, null, 'unpaid source has N/A cost');
  assert.strictEqual(Q.metrics([]).conversion, null, 'no divide by zero');
  const spent = U.sum(S.db.campaigns, c => c.spend || 0);
  assert(Math.abs(U.sum(src, r => r.spend || 0) - spent) < 1, 'spend reconciles');
});
test('mobile validation', () => {
  assert(U.validMobile('+91 90000 12345'));
  assert(!U.validMobile('12345'));
  assert(!U.validMobile('5000012345'));
});

const base = { studentName: 'Test Student', studentMobile: '9000099999', studentEmail: 't@example.com', interestedCourseId: 'c4', branchId: 'b1', academicSessionId: 's2', source: 'Google Search Ads', campaignId: 'm5' };
let lead;
test('lead creation assigns, schedules and notifies', () => {
  assert.strictEqual(A.findDuplicates(base).length, 0);
  lead = A.createLead(base);
  assert(lead.assignedCounsellorId);
  assert.strictEqual(S.counsellor(lead.assignedCounsellorId).branchId, 'b1');
  assert(lead.nextFollowUpAt);
  assert(S.db.activities.some(a => a.leadId === lead.id && a.type === 'Lead assigned'));
});
test('round-robin rotates', () => {
  const a = A.pickCounsellor('b1', 'c4'), b = A.pickCounsellor('b1', 'c4');
  assert.notStrictEqual(a.id, b.id);
});
test('duplicate detection and merge keep attribution', () => {
  const dup = A.findDuplicates({ parentMobile: '9000099999' });
  assert.strictEqual(dup[0].lead.id, lead.id);
  A.mergeInto(lead.id, { ...base, source: 'Justdial', schoolName: 'Merged School' }, ['schoolName']);
  assert.strictEqual(lead.originalSource, 'Google Search Ads');
  assert.strictEqual(lead.latestSource, 'Justdial');
  assert.strictEqual(lead.sourceAttributions.length, 2);
  assert.strictEqual(lead.schoolName, 'Merged School');
});
test('status transition rules', () => {
  A.addActivity(lead.id, { type: 'Call', description: 'Spoke to parent', outcome: 'Connected' });
  assert.strictEqual(lead.status, 'Connected');
  assert(A.changeStatus(lead.id, 'Not Interested', {}), 'reason required');
  assert(A.changeStatus(lead.id, 'Admission Confirmed', {}), 'cannot confirm by status');
  assert(A.changeStatus(lead.id, 'Admission Initiated', {}), 'needs admission record');
  assert.strictEqual(A.changeStatus(lead.id, 'Lead Qualified', { priority: 'Hot' }), '');
  const c = A.addTask({ leadId: lead.id, type: 'Counselling', at: U.iso(Date.now() + 3600000) });
  assert.strictEqual(lead.status, 'Counselling Scheduled');
  A.updateTask(c.id, { status: 'Completed', outcome: 'Positive' });
  assert.strictEqual(lead.status, 'Counselling Completed');
  const d = A.addTask({ leadId: lead.id, type: 'Demo lecture', at: U.iso(Date.now() + 7200000) });
  A.updateTask(d.id, { status: 'Completed', attendance: 'Present' });
  assert.strictEqual(lead.status, 'Demo / Test Attended');
});
test('fee calculation', () => {
  assert.deepStrictEqual(A.fees({ courseFee: 100000, scholarshipAmount: 10000, discountAmount: 5000, taxPercent: 18 }), { base: 85000, tax: 15300, netFee: 100300 });
  const plan = A.instalmentPlan(100300, 3, 10000);
  assert.strictEqual(U.sum(plan, i => i.amount), 100300);
});
test('admission confirmation needs every condition', () => {
  const before = Q.bySource(Q.leads({})).find(r => r.name === 'Google Search Ads');
  const form = { courseId: 'c4', branchId: 'b1', academicSessionId: 's2', courseFee: 230000, scholarshipAmount: 10000, discountAmount: 0, taxPercent: 0, registrationFee: 10000, paymentMode: 'UPI' };
  form.instalments = A.instalmentPlan(A.fees(form).netFee, 3, 10000);
  const { admission: a } = A.initiateAdmission(lead.id, form);
  assert.strictEqual(lead.status, 'Admission Initiated');
  assert(A.confirmAdmission(a.id).error);
  assert(A.addPayment(a.id, { amount: 999999999, paymentMode: 'UPI' }).error, 'no overpayment');
  A.addPayment(a.id, { amount: 10000, paymentMode: 'UPI' });
  ['photo', 'identity', 'marksheet', 'parentId', 'form'].forEach(k => A.setDocument(a.id, k, true));
  S.prefs.role = 'counsellor';
  assert(A.confirmAdmission(a.id).error, 'counsellor cannot confirm');
  S.prefs.role = 'admin';
  assert(!A.confirmAdmission(a.id).error);
  assert.strictEqual(lead.status, 'Admission Confirmed');
  assert(a.admissionNo);
  const after = Q.bySource(Q.leads({})).find(r => r.name === 'Google Search Ads');
  assert.strictEqual(after.confirmed, before.confirmed + 1);
  assert.strictEqual(after.revenue, before.revenue + 220000);
});
test('role scoping', () => {
  S.prefs.role = 'manager';
  assert(Q.scoped().every(l => l.branchId === 'b1'));
  S.prefs.role = 'counsellor';
  assert(Q.scoped().every(l => l.assignedCounsellorId === 'u1'));
  S.prefs.role = 'admin';
});
test('CSV escaping', () => {
  assert.strictEqual(U.csv([['a,b', '=1+1']]), '"a,b",\'=1+1');
});
console.log(`\n${passed} tests passed`);
