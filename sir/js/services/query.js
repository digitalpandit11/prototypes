/* Read side: scoping, filtering and every calculated metric. Screens must not recompute these. */
(function (root) {
  const LMS = (root.LMS = root.LMS || {});
  const U = LMS.U, S = LMS.store;

  const Q = {};

  /* Role + header branch/session selectors apply to every screen. */
  Q.inScope = lead => {
    const u = S.user(), p = S.prefs;
    if (u.role === 'manager' && lead.branchId !== u.branchId) return false;
    if (u.role === 'counsellor' && lead.assignedCounsellorId !== u.counsellorId) return false;
    if (p.branchId && lead.branchId !== p.branchId) return false;
    if (p.sessionId && lead.academicSessionId !== p.sessionId) return false;
    return true;
  };
  Q.scoped = () => S.db.leads.filter(Q.inScope);

  Q.range = f => {
    const today = U.startOfDay(new Date());
    const end = U.addDays(today, 1);
    switch (f.range) {
      case 'today': return [today, end];
      case 'yesterday': return [U.addDays(today, -1), today];
      case '7d': return [U.addDays(today, -6), end];
      case '30d': return [U.addDays(today, -29), end];
      case 'month': return [new Date(today.getFullYear(), today.getMonth(), 1), end];
      case 'custom': return [f.from ? U.fromDate(f.from) : null, f.to ? U.addDays(U.fromDate(f.to), 1) : null];
      default: return [null, null];
    }
  };

  Q.isActive = l => !l.archived && !LMS.CLOSED.includes(l.status) && l.status !== 'Admission Confirmed';
  Q.openTask = t => LMS.OPEN_STATUS.includes(t.status);
  Q.overdueTask = t => Q.openTask(t) && new Date(t.at) < new Date();
  Q.confirmed = l => l.status === 'Admission Confirmed';

  Q.overdueLeadIds = () => new Set(S.db.tasks.filter(Q.overdueTask).map(t => t.leadId));

  Q.duplicateIds = () => {
    const seen = new Map(), dup = new Set();
    S.db.leads.forEach(l => {
      const keys = new Set([U.normMobile(l.studentMobile), U.normMobile(l.parentMobile), (l.studentEmail || '').toLowerCase()].filter(Boolean));
      keys.forEach(k => {
        if (seen.has(k)) { dup.add(l.id); dup.add(seen.get(k)); }
        else seen.set(k, l.id);
      });
    });
    return dup;
  };

  /* Segments drive KPI cards, funnel steps and drill-down links, so counts always match. */
  Q.SEGMENTS = {
    newtoday: ['New today', l => U.sameDay(l.createdAt, new Date())],
    contacted: ['Contacted', l => l.stage >= 2],
    qualified: ['Qualified', l => l.stage >= 3],
    couns_sched: ['Counselling scheduled', l => l.status === 'Counselling Scheduled'],
    couns_done: ['Counselling completed', l => l.stage >= 5],
    demo_done: ['Demo / test attended', l => l.stage >= 7],
    interested: ['Interested prospects', l => l.stage >= 8],
    initiated: ['Admission initiated', (l, c) => c.admissions.has(l.id)],
    confirmed: ['Admission confirmed', l => Q.confirmed(l)],
    hot: ['Hot leads', l => l.priority === 'Hot'],
    overdue: ['Overdue follow-ups', (l, c) => c.overdue.has(l.id)],
    unassigned: ['Unassigned', l => !l.assignedCounsellorId && Q.isActive(l)],
    newunassigned: ['New unassigned', l => !l.assignedCounsellorId && l.status === 'New Lead'],
    duplicate: ['Possible duplicates', (l, c) => c.dup.has(l.id)],
    lost: ['Lost leads', l => LMS.LOST.includes(l.status)],
    nofollow: ['Active without follow-up', l => Q.isActive(l) && !l.nextFollowUpAt]
  };
  Q.context = () => ({
    overdue: Q.overdueLeadIds(),
    dup: Q.duplicateIds(),
    admissions: new Set(S.db.admissions.filter(a => a.status !== 'Cancelled').map(a => a.leadId))
  });

  /* f: {q, source, campaign, course, category, cls, branch, counsellor, status, priority, range, from, to, ffrom, fto, seg, reason, age, archived} */
  Q.leads = (f = {}, base) => {
    const [from, to] = Q.range(f);
    const ctx = Q.context();
    const seg = f.seg && Q.SEGMENTS[f.seg];
    const q = (f.q || '').trim().toLowerCase();
    const qDigits = /^[\d\s+()-]+$/.test(q) ? U.normMobile(q) : '';
    return (base || Q.scoped()).filter(l => {
      if (!!l.archived !== (f.archived === '1')) return false;
      if (q) {
        const hit = [l.id, l.studentName, l.parentName].some(v => (v || '').toLowerCase().includes(q))
          || (qDigits.length >= 3 && (l.studentMobile.includes(qDigits) || (l.parentMobile || '').includes(qDigits)));
        if (!hit) return false;
      }
      if (f.source && l.originalSource !== f.source) return false;
      if (f.campaign && l.campaignId !== f.campaign) return false;
      if (f.course && l.interestedCourseId !== f.course) return false;
      if (f.category && S.course(l.interestedCourseId).category !== f.category) return false;
      if (f.cls && l.currentClass !== f.cls) return false;
      if (f.branch && l.branchId !== f.branch) return false;
      if (f.counsellor && (f.counsellor === 'none' ? l.assignedCounsellorId : l.assignedCounsellorId !== f.counsellor)) return false;
      if (f.status && l.status !== f.status) return false;
      if (f.priority && l.priority !== f.priority) return false;
      if (from && new Date(l.createdAt) < from) return false;
      if (to && new Date(l.createdAt) >= to) return false;
      if (f.ffrom && (!l.nextFollowUpAt || new Date(l.nextFollowUpAt) < U.fromDate(f.ffrom))) return false;
      if (f.fto && (!l.nextFollowUpAt || new Date(l.nextFollowUpAt) >= U.addDays(U.fromDate(f.fto), 1))) return false;
      if (f.age) { const [a, b] = f.age.split('-').map(Number); const d = U.ageDays(l.createdAt); if (d < a || d > b) return false; }
      if (seg && !seg[1](l, ctx)) return false;
      return true;
    });
  };

  Q.paid = a => U.sum(a.payments, p => p.amount);
  Q.outstanding = a => Math.max(0, a.netFee - Q.paid(a));
  Q.paymentStatus = a => { const p = Q.paid(a); return p <= 0 ? 'Payment Pending' : p >= a.netFee ? 'Paid' : 'Partially Paid'; };
  Q.docsPending = a => LMS.DOCUMENTS.filter(([k, , mand]) => mand && !(a.documents[k] && a.documents[k].received)).map(d => d[1]);

  Q.admissionsFor = leads => {
    const ids = new Set(leads.map(l => l.id));
    return S.db.admissions.filter(a => ids.has(a.leadId));
  };

  Q.ADMISSION_TABS = [
    ['all', 'All Admissions', () => true],
    ['initiated', 'Admission Initiated', a => a.status === 'Initiated'],
    ['docs', 'Documents Pending', a => a.status === 'Initiated' && Q.docsPending(a).length > 0],
    ['payment', 'Payment Pending', a => a.status === 'Initiated' && Q.paid(a) < S.db.settings.minPayment],
    ['partial', 'Partially Paid', a => a.status !== 'Cancelled' && Q.paid(a) > 0 && Q.outstanding(a) > 0],
    ['confirmed', 'Admission Confirmed', a => a.status === 'Confirmed'],
    ['cancelled', 'Cancelled', a => a.status === 'Cancelled']
  ];

  /* Core funnel / finance metrics for any set of leads. */
  Q.metrics = leads => {
    const ctx = Q.context();
    const count = key => leads.filter(l => Q.SEGMENTS[key][1](l, ctx)).length;
    const adm = Q.admissionsFor(leads).filter(a => a.status !== 'Cancelled');
    const conf = adm.filter(a => a.status === 'Confirmed');
    const ids = new Set(leads.map(l => l.id));
    const responded = leads.filter(l => l.firstContactedAt);
    const m = {
      total: leads.length,
      newToday: count('newtoday'), contacted: count('contacted'), qualified: count('qualified'),
      counsSched: count('couns_sched'), counsDone: count('couns_done'), demoDone: count('demo_done'), interested: count('interested'),
      initiated: adm.length, confirmed: count('confirmed'), hot: count('hot'),
      overdue: S.db.tasks.filter(t => ids.has(t.leadId) && Q.overdueTask(t)).length,
      admissionValue: U.sum(adm, a => a.netFee),
      revenue: U.sum(conf, a => a.netFee),
      collected: U.sum(adm, Q.paid),
      outstanding: U.sum(conf, Q.outstanding),
      responseHrs: U.ratio(U.sum(responded, l => (new Date(l.firstContactedAt) - new Date(l.createdAt)) / 3600000), responded.length)
    };
    m.conversion = U.percent(m.confirmed, m.total);
    m.contactRate = U.percent(m.contacted, m.total);
    return m;
  };

  /* Trend arrows count what HAPPENED inside [from, to): comparing lead cohorts would always make recent ones look worse. */
  Q.activityIn = (leads, from, to) => {
    const inside = d => !!d && new Date(d) >= from && new Date(d) < to;
    const reached = status => leads.filter(l => l.history.some(h => h.status === status && inside(h.at))).length;
    const adm = Q.admissionsFor(leads).filter(a => a.status !== 'Cancelled');
    const conf = adm.filter(a => inside(a.confirmedAt));
    return {
      total: leads.filter(l => inside(l.createdAt)).length,
      contacted: reached('Connected'), qualified: reached('Lead Qualified'), counsDone: reached('Counselling Completed'),
      initiated: adm.filter(a => inside(a.initiatedAt)).length, confirmed: conf.length,
      revenue: U.sum(conf, a => a.netFee),
      collected: U.sum(adm.flatMap(a => a.payments).filter(x => inside(x.paidAt)), x => x.amount)
    };
  };

  Q.duration = hrs => (hrs == null ? 'N/A' : hrs < 1 ? Math.round(hrs * 60) + ' min' : hrs < 48 ? hrs.toFixed(1) + ' hrs' : (hrs / 24).toFixed(1) + ' days');

  /*
   * Ad spend is entered per campaign for its whole run. When filters narrow the leads,
   * spend is apportioned by the share of that campaign's leads that are in view.
   * Returns null (shown as N/A) for unpaid channels.
   */
  Q.spendFor = (leads, campaignIds) => {
    const totals = U.groupBy(S.db.leads, l => l.campaignId);
    const inView = U.groupBy(leads, l => l.campaignId);
    let spend = 0, any = false;
    campaignIds.forEach(id => {
      const c = S.campaign(id);
      if (c.spend == null || !inView[id]) return;
      any = true;
      spend += c.spend * inView[id].length / totals[id].length;
    });
    return any ? spend : null;
  };

  const perf = (leads, spend) => {
    const m = Q.metrics(leads);
    m.spend = spend;
    m.cpl = spend == null ? null : U.ratio(spend, m.total);
    m.cpql = spend == null ? null : U.ratio(spend, m.qualified);
    m.cpa = spend == null ? null : U.ratio(spend, m.confirmed);
    m.roas = spend == null ? null : U.ratio(m.revenue, spend);
    return m;
  };

  /* Cost metrics only consider leads that came through a costed campaign. */
  const costed = leads => leads.filter(l => l.campaignId && S.campaign(l.campaignId).spend != null);
  const costMetrics = (name, leads) => {
    const row = { name, ...Q.metrics(leads) };
    const paid = costed(leads);
    const p = perf(paid, Q.spendFor(paid, [...new Set(paid.map(l => l.campaignId))]));
    return Object.assign(row, { spend: p.spend, cpl: p.cpl, cpql: p.cpql, cpa: p.cpa, roas: p.roas });
  };

  Q.bySource = leads => Object.entries(U.groupBy(leads, l => l.originalSource)).map(([n, ls]) => costMetrics(n, ls)).sort((a, b) => b.total - a.total);
  Q.byCampaign = leads => Object.entries(U.groupBy(leads.filter(l => l.campaignId), l => l.campaignId))
    .map(([id, ls]) => ({ ...costMetrics(S.campaign(id).name, ls), id, source: S.campaign(id).source })).sort((a, b) => b.total - a.total);

  Q.byCounsellor = leads => S.db.counsellors.map(c => {
    const ls = leads.filter(l => l.assignedCounsellorId === c.id);
    const ids = new Set(ls.map(l => l.id));
    return {
      id: c.id, name: c.name, branchId: c.branchId, branch: S.branch(c.branchId).name, ...Q.metrics(ls),
      demoCompleted: S.db.tasks.filter(t => ids.has(t.leadId) && LMS.TASK_TYPES[t.type].group === 'demo' && t.status === 'Completed').length
    };
  }).filter(r => r.total);

  Q.byBranch = leads => S.db.branches.map(b => {
    const ls = leads.filter(l => l.branchId === b.id);
    return { id: b.id, name: b.name, ...Q.metrics(ls) };
  }).filter(r => r.total);

  Q.AGE_BUCKETS = [['0–1 day', 0, 1], ['2–3 days', 2, 3], ['4–7 days', 4, 7], ['8–15 days', 8, 15], ['16–30 days', 16, 30], ['Above 30 days', 31, 100000]];
  Q.ageing = leads => {
    const open = leads.filter(Q.isActive);
    return Q.AGE_BUCKETS.map(([label, a, b]) => {
      const ls = open.filter(l => { const d = U.ageDays(l.createdAt); return d >= a && d <= b; });
      return { label, age: `${a}-${b}`, total: ls.length, hot: ls.filter(l => l.priority === 'Hot').length, share: U.percent(ls.length, open.length) };
    });
  };

  Q.lost = leads => {
    const lost = leads.filter(l => LMS.LOST.includes(l.status));
    const tally = fn => Object.entries(U.groupBy(lost, fn)).map(([name, ls]) => ({ name, count: ls.length, share: U.percent(ls.length, lost.length) })).sort((a, b) => b.count - a.count);
    return {
      total: lost.length, share: U.percent(lost.length, leads.length),
      reason: tally(l => l.lostReason || 'Not recorded'),
      competitor: tally(l => l.competitor || 'Not applicable').filter(x => x.name !== 'Not applicable'),
      course: tally(l => S.course(l.interestedCourseId).category),
      branch: tally(l => S.branch(l.branchId).name)
    };
  };

  /* Last n calendar months of leads vs confirmed admissions and fees collected. */
  Q.monthly = (leads, n = 6) => {
    const now = new Date();
    const adm = Q.admissionsFor(leads).filter(a => a.status !== 'Cancelled');
    return Array.from({ length: n }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
      const key = U.ymd(d).slice(0, 7);
      const inMonth = x => x && U.ymd(x).slice(0, 7) === key;
      return {
        label: `${U.MONTHS[d.getMonth()]} ${d.getFullYear()}`,
        leads: leads.filter(l => inMonth(l.createdAt)).length,
        admissions: adm.filter(a => inMonth(a.confirmedAt)).length,
        collected: U.sum(adm.flatMap(a => a.payments).filter(p => inMonth(p.paidAt)), p => p.amount)
      };
    });
  };

  LMS.Q = Q;
})(typeof window !== 'undefined' ? window : globalThis);
