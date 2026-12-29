/* Write side: all business rules. These map 1:1 to future Laravel service classes / endpoints. */
(function (root) {
  const LMS = (root.LMS = root.LMS || {});
  const U = LMS.U, S = LMS.store, Q = LMS.Q;
  const nowIso = () => new Date().toISOString();
  const A = {};

  A.notify = (type, text, link, lead) => {
    S.db.notifications.unshift({ id: S.nextId('note', 'n'), type, text, link, branchId: lead ? lead.branchId : '', counsellorId: lead ? lead.assignedCounsellorId : '', at: nowIso(), read: false });
    S.db.notifications.length = Math.min(S.db.notifications.length, 80);
  };

  /* Time-based reminders are generated while the app is open (no background jobs in a prototype). */
  A.syncReminders = () => {
    const keys = new Set(S.db.notifications.map(n => n.key).filter(Boolean));
    let added = 0;
    const add = (key, type, text, link, lead) => {
      if (keys.has(key)) return;
      A.notify(type, text, link, lead); S.db.notifications[0].key = key; added++;
    };
    S.db.tasks.filter(Q.overdueTask).slice(-8).forEach(t => { const l = S.lead(t.leadId); add('ov' + t.id, 'Follow-up overdue', `${t.type} with ${l.studentName} is overdue`, `/leads/${l.id}?tab=followups`, l); });
    S.db.tasks.filter(t => t.type === 'Counselling' && Q.openTask(t) && U.sameDay(t.at, new Date())).forEach(t => { const l = S.lead(t.leadId); add('td' + t.id, 'Counselling today', `${l.studentName} at ${U.time(t.at)}`, `/leads/${l.id}?tab=counselling`, l); });
    S.db.tasks.filter(t => t.status === 'No-show').slice(-3).forEach(t => { const l = S.lead(t.leadId); add('ns' + t.id, 'Counselling no-show', `${l.studentName} did not attend`, `/leads/${l.id}?tab=counselling`, l); });
    S.db.admissions.filter(a => a.status === 'Initiated' && Q.paid(a) < S.db.settings.minPayment).slice(-4).forEach(a => { const l = S.lead(a.leadId); add('pp' + a.id, 'Admission payment pending', `Initial payment pending for ${l.studentName}`, `/admissions/${a.id}`, l); });
    S.db.leads.filter(l => !l.archived && !l.assignedCounsellorId && l.status === 'New Lead').slice(-4).forEach(l => add('un' + l.id, 'New unassigned lead', `${l.studentName} needs a counsellor`, `/leads/${l.id}`, l));
    if (added) S.save();
    return added;
  };

  A.log = (leadId, type, description, outcome) => {
    const entry = { id: S.nextId('act', 'a'), leadId, type, description, outcome: outcome || '', performedBy: S.user().name, createdAt: nowIso() };
    S.db.activities.push(entry);
    const l = S.lead(leadId);
    if (l) l.updatedAt = entry.createdAt;
    return entry;
  };

  /* lead.nextFollowUpAt is always derived from its open tasks. */
  A.refreshNext = leadId => {
    const l = S.lead(leadId);
    const open = S.db.tasks.filter(t => t.leadId === leadId && Q.openTask(t)).map(t => t.at).sort();
    l.nextFollowUpAt = open[0] || '';
    if (open.length) l.noFollowUpReason = '';
  };

  const stageOf = status => LMS.STAGES.indexOf(status);

  /* Low-level status write; keeps history. */
  A.applyStatus = (l, status, note) => {
    if (l.status === status) return;
    const prev = l.status;
    l.status = status;
    const i = stageOf(status);
    if (i >= 0) { l.stage = i; l.lostReason = ''; l.competitor = ''; }
    l.history.push({ status, at: nowIso(), by: S.user().name });
    A.log(l.id, 'Status updated', `${prev} → ${status}${note ? ': ' + note : ''}`);
    A.notify('Lead status updated', `${l.studentName}: ${status}`, `/leads/${l.id}`, l);
  };

  /* Automatic progress from logged work: only ever moves forward, never out of a closed outcome. */
  A.advance = (l, status) => {
    if (stageOf(l.status) >= 0 && stageOf(status) > stageOf(l.status)) A.applyStatus(l, status);
  };

  A.outcomes = () => LMS.OUTCOMES.concat(S.db.customOutcomes).filter(o => !S.db.disabledOutcomes.includes(o));

  /* Manual status change from the UI. Returns an error string, or '' on success. */
  A.changeStatus = (leadId, status, { reason, competitor, note, priority } = {}) => {
    const l = S.lead(leadId);
    const stage = stageOf(status);
    const adm = S.admissionFor(leadId);
    if (status !== l.status) {
      if (adm && adm.status === 'Confirmed') return 'This admission is confirmed. Cancel the admission first.';
      if (status === 'Admission Confirmed') return 'Confirm from the admission record once all conditions are met.';
      if (status === 'Admission Initiated' && !adm) return 'Use “Initiate admission” to create the admission record.';
      if (stage < 0 && !reason) return 'A reason is required for this outcome.';
      if (status === 'Lost to Competitor' && !competitor) return 'Select the competitor.';
    }
    if (priority) l.priority = priority;
    A.applyStatus(l, status, [reason, note].filter(Boolean).join(' – '));
    if (stage < 0) {
      l.lostReason = reason; l.competitor = competitor || '';
      if (LMS.CLOSED.includes(status)) {
        S.db.tasks.filter(t => t.leadId === leadId && Q.openTask(t)).forEach(t => { t.status = 'Cancelled'; t.outcome = 'Lead closed: ' + status; });
        if (adm) { adm.status = 'Cancelled'; A.log(leadId, 'Other', `${adm.id} cancelled – lead marked ${status}`); }
      }
      A.refreshNext(leadId);
    }
    return '';
  };

  A.reopen = leadId => {
    const l = S.lead(leadId);
    A.applyStatus(l, LMS.STAGES[Math.min(l.stage, 8)] , 'Lead reopened');
    A.addTask({ leadId, type: 'Follow-up call', at: U.iso(U.addDays(new Date(), 1)), description: 'Follow up on reopened lead' });
  };

  A.findDuplicates = (data, excludeId) => {
    const phones = [U.normMobile(data.studentMobile), U.normMobile(data.parentMobile)].filter(Boolean);
    const email = (data.studentEmail || '').trim().toLowerCase();
    return S.db.leads.map(l => {
      if (l.id === excludeId) return null;
      const on = [];
      if (phones.includes(U.normMobile(l.studentMobile))) on.push('student mobile');
      if (l.parentMobile && phones.includes(U.normMobile(l.parentMobile))) on.push('parent mobile');
      if (email && (l.studentEmail || '').toLowerCase() === email) on.push('student email');
      return on.length ? { lead: l, on: on.join(', ') } : null;
    }).filter(Boolean);
  };

  A.openLoad = counsellorId => S.db.leads.filter(l => l.assignedCounsellorId === counsellorId && Q.isActive(l)).length;

  /* Round-robin among active counsellors of the branch who teach the course and have capacity. */
  A.pickCounsellor = (branchId, courseId) => {
    const category = S.course(courseId).category;
    const branch = S.db.counsellors.filter(c => c.active && c.branchId === branchId);
    const skilled = branch.filter(c => c.specialisations.includes(category));
    const eligible = (skilled.length ? skilled : branch).filter(c => A.openLoad(c.id) < S.db.settings.maxOpenLeads);
    if (!eligible.length) return null;
    const key = branchId + '|' + category;
    const n = S.db.rr[key] || 0;
    S.db.rr[key] = n + 1;
    return eligible[n % eligible.length];
  };

  A.assign = (leadId, counsellorId, auto) => {
    const l = S.lead(leadId);
    if (l.assignedCounsellorId === counsellorId) return;
    const c = S.counsellor(counsellorId);
    l.assignedCounsellorId = counsellorId;
    S.db.tasks.filter(t => t.leadId === leadId && Q.openTask(t)).forEach(t => (t.counsellorId = counsellorId));
    A.log(leadId, 'Lead assigned', counsellorId ? `${auto ? 'Auto-assigned (round-robin)' : 'Assigned'} to ${c.name}` : 'Marked as unassigned');
    if (counsellorId) A.notify('New lead assigned', `${l.studentName} assigned to ${c.name}`, `/leads/${leadId}`, l);
    else A.notify('New unassigned lead', `${l.studentName} has no counsellor`, `/leads/${leadId}`, l);
  };

  A.touchFor = (source, campaignId, extra) => ({ source, campaignId: campaignId || '', touchedAt: nowIso(), adGroup: '', adName: '', landingPage: '', utmSource: '', utmMedium: '', utmCampaign: '', utmContent: '', utmTerm: '', ...extra });

  /* data: lead fields + {source, campaignId, followUpAt, attribution}. Duplicate check happens in the UI first. */
  A.createLead = (data, { duplicateOf } = {}) => {
    const source = data.source || data.originalSource || 'Other';
    const lead = {
      id: 'LD-' + (++S.db.seq.lead),
      studentName: data.studentName.trim(), studentMobile: U.normMobile(data.studentMobile), studentEmail: data.studentEmail || '',
      parentName: data.parentName || '', parentMobile: U.normMobile(data.parentMobile), parentEmail: data.parentEmail || '',
      currentClass: data.currentClass || '', schoolName: data.schoolName || '', board: data.board || '', city: data.city || '', state: data.state || '',
      interestedCourseId: data.interestedCourseId, branchId: data.branchId, academicSessionId: data.academicSessionId, mode: data.mode || 'Offline',
      assignedCounsellorId: '', status: 'New Lead', stage: 0, priority: data.priority || 'Unclassified',
      originalSource: source, latestSource: source, campaignId: data.campaignId || '',
      sourceAttributions: [A.touchFor(source, data.campaignId, data.attribution)],
      createdAt: nowIso(), updatedAt: nowIso(), firstContactedAt: '', lastContactedAt: '', nextFollowUpAt: '', noFollowUpReason: '',
      remarks: data.remarks || '', lostReason: '', competitor: '', archived: false, duplicateOf: duplicateOf || '',
      history: [{ status: 'New Lead', at: nowIso(), by: S.user().name }]
    };
    S.db.leads.push(lead);
    A.log(lead.id, 'Lead received', `Enquiry received via ${source}${lead.campaignId ? ' – ' + S.campaign(lead.campaignId).name : ''}`);
    if (duplicateOf) A.notify('Duplicate lead detected', `${lead.studentName} may duplicate ${duplicateOf}`, `/leads/${lead.id}`, lead);

    if (data.assignedCounsellorId) A.assign(lead.id, data.assignedCounsellorId);
    else {
      const c = S.db.settings.autoAssign ? A.pickCounsellor(lead.branchId, lead.interestedCourseId) : null;
      if (c) A.assign(lead.id, c.id, true);
      else A.notify('New unassigned lead', `${lead.studentName} has no counsellor`, `/leads/${lead.id}`, lead);
    }
    const due = data.followUpAt || U.iso(Date.now() + S.db.settings.initialFollowUpHours * 3600000);
    A.addTask({ leadId: lead.id, type: 'Follow-up call', at: due, description: 'Initial contact call', priority: 'High' });
    return lead;
  };

  /* Merge only the fields the user ticked; always keep the new attribution touch and history. */
  A.mergeInto = (leadId, data, fields) => {
    const l = S.lead(leadId);
    fields.forEach(f => { if (data[f]) l[f] = /Mobile/.test(f) ? U.normMobile(data[f]) : data[f]; });
    const source = data.source || 'Other';
    l.latestSource = source;
    l.sourceAttributions.push(A.touchFor(source, data.campaignId, data.attribution));
    A.log(leadId, 'Note', `Duplicate enquiry via ${source} merged${fields.length ? ' (updated: ' + fields.join(', ') + ')' : ''}`);
    A.notify('Duplicate lead detected', `New enquiry merged into ${l.studentName}`, `/leads/${leadId}`, l);
    return l;
  };

  A.updateLead = (leadId, data) => {
    const l = S.lead(leadId);
    const changed = Object.keys(data).filter(k => String(l[k] ?? '') !== String(data[k] ?? ''));
    changed.forEach(k => (l[k] = data[k]));
    if (changed.length) A.log(leadId, 'Note', 'Lead details edited: ' + changed.join(', '));
  };

  A.archive = (leadId, archived) => {
    const l = S.lead(leadId);
    l.archived = archived;
    A.log(leadId, 'Other', archived ? 'Lead archived' : 'Lead restored from archive');
  };

  /* Log a communication / activity, with its effect on contact dates and status. */
  A.addActivity = (leadId, { type, description, outcome, followUpAt }) => {
    const l = S.lead(leadId);
    A.log(leadId, type, description, outcome);
    if (['Call', 'WhatsApp', 'Email', 'Meeting', 'Counselling'].includes(type)) {
      if (!l.firstContactedAt) l.firstContactedAt = nowIso();
      l.lastContactedAt = nowIso();
      const connected = ['Connected', 'Interested', 'Replied'].includes(outcome);
      A.advance(l, connected ? 'Connected' : 'Contact Attempted');
      if (connected) completeInitialCall(leadId);
    }
    if (followUpAt) A.addTask({ leadId, type: 'Follow-up call', at: followUpAt, description: 'Follow-up after ' + type.toLowerCase() });
  };
  const completeInitialCall = leadId => {
    S.db.tasks.filter(t => t.leadId === leadId && Q.openTask(t) && t.description === 'Initial contact call')
      .forEach(t => { t.status = 'Completed'; t.completedAt = nowIso(); t.outcome = 'Connected'; });
    A.refreshNext(leadId);
  };

  A.addTask = data => {
    const l = S.lead(data.leadId);
    const t = {
      id: S.nextId('task', 't'), counsellorId: l.assignedCounsellorId, status: 'Scheduled', priority: 'Medium',
      description: '', outcome: '', reminder: '30 minutes before', completedAt: '', duration: 30, ...data
    };
    S.db.tasks.push(t);
    const group = LMS.TASK_TYPES[t.type].group;
    A.log(l.id, group === 'counselling' ? 'Counselling' : group === 'demo' ? 'Demo' : 'Follow-up', `${t.type} scheduled for ${U.dateTime(t.at)}`);
    if (group === 'counselling') A.advance(l, 'Counselling Scheduled');
    if (group === 'demo') { A.advance(l, 'Demo / Test Scheduled'); A.notify('Demo scheduled', `${t.type} for ${l.studentName} on ${U.dateTime(t.at)}`, `/leads/${l.id}?tab=demo`, l); }
    A.refreshNext(l.id);
    return t;
  };

  A.updateTask = (taskId, data) => {
    const t = S.task(taskId);
    const l = S.lead(t.leadId);
    const before = { at: t.at, status: t.status, attendance: t.attendance };
    Object.assign(t, data);
    const group = LMS.TASK_TYPES[t.type].group;
    const label = group === 'counselling' ? 'Counselling' : group === 'demo' ? 'Demo' : 'Follow-up';
    if (t.at !== before.at) {
      if (!data.status && Q.openTask(t)) t.status = 'Rescheduled';
      A.log(l.id, label, `${t.type} rescheduled to ${U.dateTime(t.at)}`);
    }
    if (t.status !== before.status && t.status === 'Completed') {
      t.completedAt = nowIso();
      if (group === 'demo' && !t.attendance) t.attendance = 'Present';
      A.log(l.id, label, `${t.type} completed`, t.outcome);
      if (group === 'counselling') { l.lastContactedAt = nowIso(); A.advance(l, 'Counselling Completed'); }
      if (group === 'demo' && t.attendance !== 'Absent') A.advance(l, 'Demo / Test Attended');
    } else if (t.status !== before.status && ['Cancelled', 'No-show'].includes(t.status)) {
      A.log(l.id, label, `${t.type} marked ${t.status}`, t.outcome);
      if (t.status === 'No-show') A.notify('Counselling no-show', `${l.studentName} did not attend`, `/leads/${l.id}`, l);
    }
    A.refreshNext(l.id);
    return t;
  };

  A.fees = f => {
    const base = Math.max(0, (+f.courseFee || 0) - (+f.scholarshipAmount || 0) - (+f.discountAmount || 0));
    const tax = Math.round(base * (+f.taxPercent || 0) / 100);
    return { base, tax, netFee: base + tax };
  };

  A.instalmentPlan = (net, count, registration, startDate) => {
    const first = count > 1 ? Math.min(net, +registration || 0) : net;
    const rest = count > 1 ? Math.floor((net - first) / (count - 1)) : 0;
    return Array.from({ length: count }, (_, i) => ({
      amount: i === 0 ? first : i === count - 1 ? net - first - rest * (count - 2) : rest,
      dueDate: U.ymd(U.addDays(startDate ? U.fromDate(startDate) : new Date(), i * 90))
    }));
  };

  A.initiateAdmission = (leadId, form) => {
    if (S.admissionFor(leadId)) return { error: 'This lead already has an admission record.' };
    const l = S.lead(leadId);
    const fees = A.fees(form);
    if (!(+form.courseFee > 0)) return { error: 'Course fee must be greater than zero.' };
    if ((+form.scholarshipAmount || 0) + (+form.discountAmount || 0) > +form.courseFee) return { error: 'Scholarship and discount exceed the course fee.' };
    if (U.sum(form.instalments, i => +i.amount || 0) !== fees.netFee) return { error: 'Instalments must add up to the net payable amount.' };
    const a = {
      id: 'APP-' + String(++S.db.seq.adm).padStart(4, '0'), admissionNo: '', leadId, courseId: form.courseId, branchId: form.branchId, batch: form.batch, batchStart: form.batchStart,
      academicSessionId: form.academicSessionId, courseFee: +form.courseFee, scholarshipAmount: +form.scholarshipAmount || 0, discountAmount: +form.discountAmount || 0,
      taxPercent: +form.taxPercent || 0, netFee: fees.netFee, registrationFee: +form.registrationFee || 0, instalments: form.instalments.map(i => ({ amount: +i.amount, dueDate: i.dueDate })),
      paymentMode: form.paymentMode, payments: [], documents: {}, status: 'Initiated', initiatedAt: nowIso(), confirmedAt: '', confirmedBy: '', counsellorId: l.assignedCounsellorId, remarks: form.remarks || ''
    };
    S.db.admissions.push(a);
    A.log(leadId, 'Admission initiated', `${a.id} initiated for ${S.course(a.courseId).name}, net fee ${U.money(a.netFee)}`);
    A.applyStatus(l, 'Admission Initiated');
    return { admission: a };
  };

  A.addPayment = (admissionId, { amount, paymentMode, transactionReference, paidAt }) => {
    const a = S.admission(admissionId);
    amount = +amount;
    if (a.status === 'Cancelled') return { error: 'Admission is cancelled.' };
    if (!(amount > 0)) return { error: 'Enter an amount greater than zero.' };
    if (amount > Q.outstanding(a)) return { error: `Amount exceeds the outstanding ${U.money(Q.outstanding(a))}.` };
    const p = { id: S.nextId('pay', 'p'), amount, paymentMode, transactionReference: transactionReference || '', receiptNumber: 'RCPT-' + String(++S.db.seq.receipt).padStart(5, '0'), paidAt: paidAt || nowIso() };
    a.payments.push(p);
    A.log(a.leadId, 'Payment recorded', `${U.money(amount)} via ${paymentMode} (receipt ${p.receiptNumber})`);
    return { payment: p };
  };

  A.setDocument = (admissionId, key, received, fileName) => {
    const a = S.admission(admissionId);
    a.documents[key] = { received, fileName: received ? fileName || (a.documents[key] || {}).fileName || '' : '' };
    A.log(a.leadId, 'Note', `${LMS.DOCUMENTS.find(d => d[0] === key)[1]} marked ${received ? 'received' : 'pending'}`);
  };

  /* Checklist shown on the admission screen; rules come from Settings. */
  A.conditions = a => {
    const s = S.db.settings, list = [];
    if (s.requireForm) list.push(['Admission form completed', !!(a.documents.form && a.documents.form.received)]);
    list.push([`Initial payment of at least ${U.money(Math.min(s.minPayment, a.netFee))}`, Q.paid(a) >= Math.min(s.minPayment, a.netFee)]);
    if (s.requireDocs) {
      const pending = Q.docsPending(a).filter(d => d !== 'Admission form');
      list.push(['Mandatory documents received', pending.length === 0]);
    }
    list.push(['Authorised user (' + s.confirmRoles.map(r => LMS.ROLES[r].label).join(' / ') + ')', S.can('confirm')]);
    return list;
  };

  A.confirmAdmission = admissionId => {
    const a = S.admission(admissionId);
    if (a.status !== 'Initiated') return { error: 'Only initiated admissions can be confirmed.' };
    const failed = A.conditions(a).filter(c => !c[1]).map(c => c[0]);
    if (failed.length) return { error: 'Not met: ' + failed.join('; ') };
    const l = S.lead(a.leadId);
    a.status = 'Confirmed';
    a.admissionNo = 'SEA-ADM-' + String(++S.db.seq.admNo).padStart(4, '0');
    a.confirmedAt = nowIso();
    a.confirmedBy = S.user().name;
    A.log(l.id, 'Admission confirmed', `Admission ${a.admissionNo} confirmed`);
    A.applyStatus(l, 'Admission Confirmed');
    S.db.tasks.filter(t => t.leadId === l.id && Q.openTask(t)).forEach(t => { t.status = 'Completed'; t.completedAt = nowIso(); t.outcome = 'Closed on admission'; });
    A.refreshNext(l.id);
    A.notify('Admission confirmed', `${l.studentName} – ${a.admissionNo}`, `/admissions/${a.id}`, l);
    return { admission: a };
  };

  A.cancelAdmission = (admissionId, reason) => {
    const a = S.admission(admissionId);
    const l = S.lead(a.leadId);
    a.status = 'Cancelled';
    a.remarks = [a.remarks, 'Cancelled: ' + reason].filter(Boolean).join(' | ');
    A.log(l.id, 'Other', `${a.id} cancelled: ${reason}`);
    A.applyStatus(l, 'Admission Follow-up', 'Admission cancelled');
    A.addTask({ leadId: l.id, type: 'Parent meeting', at: U.iso(U.addDays(new Date(), 2)), description: 'Discuss cancelled admission' });
  };

  /* Demo: a lead arriving from a (simulated) integration. */
  A.sampleLead = source => {
    const r = a => a[Math.floor(Math.random() * a.length)];
    const sur = r(['Kulkarni', 'Deshpande', 'Patil', 'Joshi', 'Shinde', 'Nair', 'Shah', 'Kale']);
    const course = r(S.db.courses.filter(c => c.active));
    const p = S.prefs;
    const branchId = p.role === 'manager' || p.role === 'counsellor' ? S.user().branchId : p.branchId || r(S.db.branches.filter(b => b.active)).id;
    const camp = r(S.db.campaigns.filter(c => c.source === source).concat([null]).slice(0, -1)) || null;
    let mobile;
    do { mobile = '90000' + String(Math.floor(10000 + Math.random() * 89999)); } while (A.findDuplicates({ studentMobile: mobile }).length);
    const slug = camp ? camp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'enquiry';
    return {
      studentName: `${r(['Aarav', 'Ananya', 'Vedant', 'Isha', 'Soham', 'Tanvi'])} ${sur}`, studentMobile: mobile, studentEmail: `demo.${mobile.slice(-5)}@example.com`,
      parentName: `${r(['Sunil', 'Kavita', 'Mahesh', 'Smita'])} ${sur}`, parentMobile: '', currentClass: 'Class 11', board: 'CBSE', city: S.branch(branchId).city || 'Pune', state: 'Maharashtra',
      interestedCourseId: course.id, branchId, academicSessionId: p.sessionId || 's2', mode: 'Offline', source, campaignId: camp ? camp.id : '', priority: 'Unclassified', remarks: 'Simulated incoming enquiry (demo)',
      attribution: { landingPage: `https://sir-einstein-academy.example/${slug}`, utmSource: source.split(' ')[0].toLowerCase(), utmMedium: /Ads/.test(source) ? 'cpc' : 'referral', utmCampaign: slug, adGroup: camp ? course.category : '', adName: camp ? 'Demo Ad' : '' }
    };
  };

  A.createOverdue = () => {
    const l = Q.scoped().find(x => Q.isActive(x) && x.assignedCounsellorId && !Q.overdueLeadIds().has(x.id) && x.stage >= 2);
    if (!l) return null;
    A.addTask({ leadId: l.id, type: 'Follow-up call', at: U.iso(Date.now() - 26 * 3600000), description: 'Overdue follow-up (demo control)', priority: 'High' });
    A.syncReminders();
    return l;
  };

  /* Initial derived fields after seeding. */
  A.init = () => {
    const open = U.groupBy(S.db.tasks.filter(Q.openTask), t => t.leadId);
    S.db.leads.forEach(l => (l.nextFollowUpAt = (open[l.id] || []).map(t => t.at).sort()[0] || ''));
    A.syncReminders();
    S.save();
  };

  LMS.A = A;
})(typeof window !== 'undefined' ? window : globalThis);
