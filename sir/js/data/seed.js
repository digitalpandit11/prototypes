/* Deterministic fictional seed data, dated relative to "today" so the demo never goes stale. */
(function (root) {
  const LMS = (root.LMS = root.LMS || {});
  const U = LMS.U;

  LMS.seed = function () {
    let s = 20261229;
    const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
    const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const pick = a => a[Math.floor(rnd() * a.length)];
    const weighted = pairs => { let r = rnd() * pairs.reduce((t, p) => t + p[1], 0); for (const p of pairs) { if ((r -= p[1]) <= 0) return p[0]; } return pairs[0][0]; };
    const now = new Date();
    const today = U.startOfDay(now);
    const at = (dayOffset, h, m) => { const d = U.addDays(today, dayOffset); d.setHours(h ?? int(9, 18), m ?? pick([0, 15, 30, 45]), 0, 0); return d; };
    const past = d => (d > now ? new Date(now.getTime() - int(2, 90) * 60000) : d);

    const branches = [['b1', 'Pune – Wakad', 'Pune'], ['b2', 'Pune – Kharadi', 'Pune'], ['b3', 'Pune – Shivajinagar', 'Pune'], ['b4', 'Mumbai – Vashi', 'Navi Mumbai'], ['b5', 'Satara', 'Satara']]
      .map(([id, name, city]) => ({ id, name, city, active: true }));
    const sessions = [{ id: 's1', name: '2026–27' }, { id: 's2', name: '2027–28' }];
    const courses = [
      ['c1', 'JEE Main – 2 Year Classroom Programme', 'JEE Main', 24, 210000],
      ['c2', 'JEE Advanced – 2 Year Integrated Programme', 'JEE Advanced', 24, 285000],
      ['c3', 'JEE Main & Advanced – 1 Year Programme', 'JEE Advanced', 12, 165000],
      ['c4', 'NEET – 2 Year Classroom Programme', 'NEET', 24, 230000],
      ['c5', 'NEET – 1 Year Repeater Programme', 'Repeater', 12, 135000],
      ['c6', 'Foundation – Class 8', 'Foundation', 12, 48000],
      ['c7', 'Foundation – Class 9', 'Foundation', 12, 56000],
      ['c8', 'Foundation – Class 10', 'Foundation', 12, 64000],
      ['c9', 'JEE Crash Course', 'Crash Course', 2, 28000],
      ['c10', 'NEET Crash Course', 'Crash Course', 2, 30000]
    ].map(([id, name, category, months, fee]) => ({ id, name, category, months, fee, active: true }));

    const all = LMS.CATEGORIES;
    const counsellors = [
      ['Priya Sharma', 'b1'], ['Rahul Deshmukh', 'b1'], ['Neha Kulkarni', 'b1'], ['Amit Joshi', 'b2'], ['Sneha Patil', 'b2'], ['Rohan Mehta', 'b2'],
      ['Pooja Singh', 'b3'], ['Aniket Jadhav', 'b3'], ['Shweta Pawar', 'b4'], ['Kunal Verma', 'b4'], ['Nisha Gupta', 'b5'], ['Aditya More', 'b5']
    ].map(([name, branchId], i) => ({
      id: 'u' + (i + 1), name, branchId, active: true,
      specialisations: i % 3 === 0 ? all.slice() : i % 3 === 1 ? ['JEE Main', 'JEE Advanced', 'Crash Course', 'Foundation', 'Repeater'] : ['NEET', 'Repeater', 'Foundation', 'Crash Course']
    }));

    const campaigns = [
      ['JEE 2027 Admissions – Pune', 'Meta Ads'], ['NEET 2027 Admissions – Pune', 'Meta Ads'], ['Foundation Programme – Parent Targeting', 'Meta Ads'], ['Scholarship Test Registration', 'Meta Ads'],
      ['JEE Advanced – Search Campaign', 'Google Search Ads'], ['NEET Repeater – High Intent', 'Google Search Ads'], ['NEET 2027 – Search Mumbai', 'Google Search Ads'],
      ['Brand Awareness – Pune', 'Google Display Ads'], ['Foundation Remarketing', 'Google Display Ads'],
      ['Summer Crash Course', 'YouTube Ads'], ['Topper Strategy Video Series', 'YouTube Ads'],
      ['Parent Professionals – Pune', 'LinkedIn Ads'], ['STEM Careers Outreach', 'LinkedIn Ads'],
      ['Justdial Premium Listing – Pune', 'Justdial'], ['Justdial Listing – Vashi', 'Justdial'],
      ['NEET Foundation – Class 10', 'Website Landing Page'], ['Scholarship Test Landing Page', 'Website Landing Page'],
      ['Admission Enquiry – WhatsApp', 'WhatsApp'], ['Alumni Referral Drive', 'Referral'], ['Pune Education Expo', 'Education Exhibition']
    ].map(([name, source], i) => ({ id: 'm' + (i + 1), name, source, spend: null }));

    const first = ['Aarav', 'Vivaan', 'Aditya', 'Ishaan', 'Arjun', 'Reyansh', 'Atharva', 'Soham', 'Om', 'Vedant', 'Ananya', 'Diya', 'Saanvi', 'Aanya', 'Isha', 'Riya', 'Sanika', 'Tanvi', 'Shruti', 'Mrunal', 'Yash', 'Pranav', 'Sai', 'Kavya', 'Mihir', 'Anushka', 'Rutuja', 'Siddhi', 'Harsh', 'Neel', 'Gauri', 'Kartik', 'Manasi', 'Swaraj', 'Tejas'];
    const last = ['Kulkarni', 'Deshpande', 'Patil', 'Jadhav', 'Shinde', 'Pawar', 'Joshi', 'Chavan', 'Gaikwad', 'Bhosale', 'Sharma', 'Iyer', 'Nair', 'Shah', 'Mehta', 'Gupta', 'Reddy', 'More', 'Kale', 'Sawant'];
    const fathers = ['Rajesh', 'Sunil', 'Prakash', 'Sanjay', 'Mahesh', 'Vijay', 'Anil', 'Deepak'];
    const mothers = ['Sunita', 'Kavita', 'Anjali', 'Meena', 'Vaishali', 'Smita', 'Rekha', 'Archana'];
    const schools = ['Sunrise Public School', 'Green Valley High School', 'Silver Oak Junior College', 'Riverdale English School', 'Maple Leaf Academy', 'Holy Grove High School'];

    const sourceWeights = [['Meta Ads', 18], ['Google Search Ads', 16], ['Google Display Ads', 4], ['YouTube Ads', 4], ['LinkedIn Ads', 3], ['Justdial', 9], ['Website Enquiry Form', 9], ['Website Landing Page', 6], ['Email Enquiry', 3], ['WhatsApp', 6], ['Organic Google Search', 6], ['Referral', 7], ['Walk-in Enquiry', 6], ['Inbound Phone Call', 3], ['Instagram Organic', 3], ['Facebook Organic', 2], ['Education Exhibition', 3], ['Other', 1]];

    /* [stage, count]; 'alt' = alternative outcome. The brief's percentages add to 110, so they are scaled to 300. */
    const plan = [[0, 55], [1, 27], [2, 27], [3, 27], [4, 22], [5, 27], ['demo', 19], [8, 27], [9, 14], [10, 22], ['alt', 33]];
    const slots = [];
    plan.forEach(([st, n]) => { for (let i = 0; i < n; i++) slots.push(st === 'demo' ? (i % 2 ? 6 : 7) : st); });

    const db = {
      version: LMS.SCHEMA_VERSION, seededOn: U.ymd(now),
      branches, sessions, courses, counsellors, campaigns,
      sources: LMS.SOURCES.map(x => ({ ...x })),
      customOutcomes: [], disabledOutcomes: [],
      settings: { instituteName: 'Sir Einstein Academy', minPayment: 10000, requireForm: true, requireDocs: true, confirmRoles: ['admin', 'manager'], autoAssign: true, maxOpenLeads: 60, initialFollowUpHours: 2 },
      leads: [], activities: [], tasks: [], admissions: [], notifications: [],
      seq: { lead: 1000, act: 0, task: 0, adm: 0, pay: 0, admNo: 0, receipt: 0, note: 0 }, rr: {}
    };

    const id = (k, prefix) => prefix + (++db.seq[k]);
    const act = (leadId, type, description, when, by, outcome) => db.activities.push({ id: id('act', 'a'), leadId, type, description, outcome: outcome || '', performedBy: by, createdAt: U.iso(past(when)) });

    slots.forEach((slot, i) => {
      const alt = slot === 'alt';
      const outcome = alt ? weighted([['Not Interested', 8], ['Lost to Competitor', 8], ['Not Contactable', 5], ['Future Prospect', 4], ['Not Eligible', 3], ['On Hold', 3], ['Duplicate', 2], ['Invalid Lead', 2]]) : null;
      const stage = alt ? int(1, 5) : slot;
      let ageDays;
      if (stage === 0 && !alt) ageDays = i < 9 ? 0 : weighted([[1, 4], [2, 3], [3, 3], [5, 2], [9, 1]]);
      else ageDays = int(Math.max(2, stage * 2), 130);
      const created = past(at(-ageDays));
      const course = pick(courses);
      const branch = weighted([[branches[0], 28], [branches[1], 24], [branches[2], 18], [branches[3], 17], [branches[4], 13]]);
      const pool = counsellors.filter(c => c.branchId === branch.id && c.specialisations.includes(course.category));
      const unassigned = !alt && stage === 0 && i % 9 === 4;
      const who = unassigned ? null : pick(pool.length ? pool : counsellors.filter(c => c.branchId === branch.id));
      const source = weighted(sourceWeights);
      const camps = campaigns.filter(c => c.source === source);
      const camp = camps.length ? pick(camps) : null;
      const sur = pick(last);
      const name = `${pick(first)} ${sur}`;
      const father = rnd() < 0.6;
      const mobile = '90000' + String(10000 + i * 7);
      const leadId = 'LD-' + (++db.seq.lead);
      const cls = course.category === 'Foundation' ? 'Class ' + course.name.match(/\d+$/)[0] : course.category === 'Repeater' ? 'Class 12 Passed' : pick(['Class 10', 'Class 11', 'Class 12']);
      const priority = stage === 0 ? weighted([['Unclassified', 6], ['Warm', 2], ['Hot', 1]]) : stage >= 8 ? weighted([['Hot', 6], ['Warm', 3]]) : weighted([['Hot', 2], ['Warm', 5], ['Cold', 3]]);
      const slug = (camp ? camp.name : source).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const digital = /Ads|Website|Organic|Email|WhatsApp/.test(source);
      const touch = {
        source, campaignId: camp ? camp.id : '', touchedAt: U.iso(created),
        adGroup: digital && camp ? `${course.category} – ${branch.city}` : '', adName: digital && camp ? pick(['Video A', 'Carousel B', 'Text Ad 1', 'Static C']) : '',
        landingPage: digital ? `https://sir-einstein-academy.example/${slug}` : '', utmSource: digital ? source.split(' ')[0].toLowerCase() : '', utmMedium: digital ? (/Ads/.test(source) ? 'cpc' : 'organic') : '',
        utmCampaign: digital ? slug : '', utmContent: digital && camp ? 'creative-' + int(1, 4) : '', utmTerm: /Search/.test(source) ? course.category.toLowerCase() + ' coaching ' + branch.city.toLowerCase() : ''
      };
      const lead = {
        id: leadId, studentName: name, studentMobile: mobile, studentEmail: `${name.toLowerCase().replace(/ /g, '.')}${i}@example.com`,
        parentName: `${pick(father ? fathers : mothers)} ${sur}`, parentMobile: '90000' + String(50000 + i * 7), parentEmail: `parent.${sur.toLowerCase()}${i}@example.com`,
        currentClass: cls, schoolName: pick(schools), board: weighted([['CBSE', 4], ['Maharashtra State Board', 4], ['ICSE', 1]]), city: branch.city, state: 'Maharashtra',
        interestedCourseId: course.id, branchId: branch.id, academicSessionId: weighted([['s2', 7], ['s1', 3]]), mode: weighted([['Offline', 7], ['Hybrid', 2], ['Online', 1]]),
        assignedCounsellorId: who ? who.id : '', status: alt ? outcome : LMS.STAGES[stage], stage, priority,
        originalSource: source, latestSource: source, campaignId: camp ? camp.id : '', sourceAttributions: [touch],
        createdAt: U.iso(created), updatedAt: U.iso(created), firstContactedAt: '', lastContactedAt: '', nextFollowUpAt: '', noFollowUpReason: '',
        remarks: pick(['Parent wants weekend doubt sessions.', 'Keen on small batch size.', 'Asked about scholarship test.', 'Comparing fee structures.', 'Needs hostel information.', '']),
        lostReason: '', competitor: '', archived: false, history: []
      };
      db.leads.push(lead);

      const by = who ? who.name : 'System';
      let t = created.getTime();
      const end = now.getTime();
      /* squeeze each timestamp into office hours (09:00-19:00) without breaking the order of events */
      const office = d => { d.setHours(0, 540 + Math.floor((d.getHours() * 60 + d.getMinutes()) * 600 / 1440), 0, 0); return d; };
      const step = hrs => { t = Math.min(end, t + hrs * 3600000); return past(new Date(Math.max(created.getTime() + 300000, office(new Date(t)).getTime()))); };
      /* each lead's journey ends at a different point between early in its life and today */
      const gap = Math.max(1, ((end - t) / 3600000) * (0.35 + 0.65 * rnd()) / Math.max(1, stage - (alt ? -1 : 0.5)));
      const move = (status, when) => { lead.history.push({ status, at: U.iso(when), by }); lead.updatedAt = U.iso(when); };
      const say = (type, text, when, out) => act(leadId, type, text, when, by, out);

      say('Lead received', `Enquiry received via ${source}${camp ? ' – ' + camp.name : ''}`, created);
      move('New Lead', created);
      if (who) say('Lead assigned', `Assigned to ${who.name}`, step(0.1));
      if (stage >= 1) { const w = step(rnd() * 5 + 0.2); lead.firstContactedAt = lead.lastContactedAt = U.iso(w); move(LMS.STAGES[1], w); say('Call', 'Call attempted', w, stage === 1 ? 'No answer' : 'Busy'); }
      if (stage >= 2) { const w = step(gap); lead.lastContactedAt = U.iso(w); move(LMS.STAGES[2], w); say('Call', 'Call connected with parent', w, 'Connected'); say('WhatsApp', 'Course brochure shared', step(0.5)); }
      if (stage >= 3) { const w = step(gap); move(LMS.STAGES[3], w); say('Status updated', 'Requirement confirmed; lead qualified', w); }
      if (stage >= 4) { const w = step(gap); move(LMS.STAGES[4], w); say('Counselling', 'Counselling scheduled', w); }
      if (stage >= 5) { const w = step(gap); lead.lastContactedAt = U.iso(w); move(LMS.STAGES[5], w); say('Counselling', 'Counselling completed', w, 'Positive'); say('Fee discussion', 'Fee details shared', step(0.3)); }
      if (stage >= 6) { const w = step(gap); move(LMS.STAGES[6], w); say('Demo', 'Demo lecture scheduled', w); }
      if (stage >= 7) { const w = step(gap); move(LMS.STAGES[7], w); say('Demo', 'Demo attended', w, 'Attended'); }
      if (stage >= 8) { const w = step(gap); lead.lastContactedAt = U.iso(w); move(LMS.STAGES[8], w); say('Follow-up', 'Admission follow-up with parent', w); }
      if (alt) {
        const w = step(gap); move(outcome, w);
        lead.lostReason = outcome === 'Lost to Competitor' ? pick(['Joined another institute', 'Fees too high']) : outcome === 'Not Contactable' ? 'No response' : outcome === 'Not Eligible' ? 'Academic eligibility' : outcome === 'Future Prospect' || outcome === 'On Hold' ? 'Admission postponed' : outcome === 'Duplicate' ? 'Other' : pick(LMS.LOST_REASONS);
        if (outcome === 'Lost to Competitor') lead.competitor = pick(LMS.COMPETITORS);
        say('Status updated', `Status changed to ${outcome}: ${lead.lostReason}`, w);
      }
    });

    /* A genuine duplicate pair so the duplicate filter has something to show. */
    db.leads.filter(l => l.status === 'Duplicate').forEach((l, k) => {
      const orig = db.leads[60 + k * 11];
      l.studentMobile = orig.studentMobile; l.studentName = orig.studentName; l.duplicateOf = orig.id;
    });

    const course = i => courses.find(c => c.id === i);
    const counsellor = i => counsellors.find(c => c.id === i);
    const task = (lead, type, when, status, extra) => {
      const t = { id: id('task', 't'), leadId: lead.id, type, counsellorId: lead.assignedCounsellorId, at: U.iso(when), status, priority: lead.priority === 'Hot' ? 'High' : lead.priority === 'Cold' ? 'Low' : 'Medium', description: '', outcome: '', reminder: '30 minutes before', completedAt: status === 'Completed' ? U.iso(past(when)) : '', ...extra };
      db.tasks.push(t);
      return t;
    };
    const active = l => !l.archived && !LMS.CLOSED.includes(l.status) && l.status !== 'Admission Confirmed';

    /* Admissions: 22 confirmed, 14 initiated, 4 cancelled. */
    const admLeads = db.leads.filter(l => l.stage >= 9).concat(db.leads.filter(l => l.status === 'On Hold' || l.status === 'Not Interested').slice(0, 4));
    let initiatedCount = 0;
    admLeads.forEach(l => {
      const c = course(l.interestedCourseId);
      const confirmed = l.status === 'Admission Confirmed';
      const cancelled = !confirmed && l.status !== 'Admission Initiated';
      const k = confirmed ? 0 : initiatedCount++;
      const initiated = past(new Date(l.history[l.history.length - 1].at).getTime() ? new Date(new Date(l.history[l.history.length - 1].at).getTime() + 3600000 * int(2, 30)) : now);
      const scholarship = pick([0, 0, 5000, 10000, Math.round(c.fee * 0.1 / 500) * 500]);
      const discount = pick([0, 0, 2000, 5000]);
      const net = c.fee - scholarship - discount;
      const counsellorName = counsellor(l.assignedCounsellorId).name;
      const a = {
        id: 'APP-' + String(++db.seq.adm).padStart(4, '0'), admissionNo: '', leadId: l.id, courseId: c.id, branchId: l.branchId, batch: `${c.category} ${pick(['Alpha', 'Beta', 'Gamma'])}`, batchStart: U.ymd(U.addDays(today, int(20, 120))),
        academicSessionId: l.academicSessionId, courseFee: c.fee, scholarshipAmount: scholarship, discountAmount: discount, taxPercent: 0, netFee: net, registrationFee: 10000,
        instalments: [0, 1, 2].map(n => ({ amount: n < 2 ? Math.round(net / 3) : net - 2 * Math.round(net / 3), dueDate: U.ymd(U.addDays(initiated, n * 90)) })),
        paymentMode: 'UPI', payments: [], documents: {}, status: confirmed ? 'Confirmed' : cancelled ? 'Cancelled' : 'Initiated',
        initiatedAt: U.iso(initiated), confirmedAt: '', confirmedBy: '', counsellorId: l.assignedCounsellorId, remarks: ''
      };
      const paidNothing = !confirmed && k % 3 === 0;
      const docsIn = confirmed || k % 3 === 2;
      LMS.DOCUMENTS.forEach(([key, , mand], n) => { if (docsIn ? mand : n < 2) a.documents[key] = { received: true, fileName: '' }; });
      if (!paidNothing) {
        const full = confirmed && rnd() < 0.25;
        const amount = full ? net : confirmed ? Math.min(net, pick([10000, 25000, Math.round(net / 3)])) : pick([5000, 10000]);
        const paidAt = past(new Date(initiated.getTime() + 3600000 * 3));
        a.payments.push({ id: 'p' + (++db.seq.pay), amount, paymentMode: pick(LMS.PAY_MODES), transactionReference: 'DEMO' + int(100000, 999999), receiptNumber: 'RCPT-' + String(++db.seq.receipt).padStart(5, '0'), paidAt: U.iso(paidAt) });
        act(l.id, 'Payment recorded', `₹${amount.toLocaleString('en-IN')} received`, paidAt, counsellorName);
      }
      act(l.id, 'Admission initiated', `${a.id} initiated for ${c.name}`, initiated, counsellorName);
      if (!confirmed && !cancelled) l.history.push({ status: 'Admission Initiated', at: a.initiatedAt, by: counsellorName });
      if (confirmed) {
        const when = past(new Date(initiated.getTime() + 3600000 * int(6, 72)));
        a.admissionNo = 'SEA-ADM-' + String(++db.seq.admNo).padStart(4, '0');
        a.confirmedAt = U.iso(when); a.confirmedBy = 'Admin User';
        l.history.push({ status: 'Admission Confirmed', at: a.confirmedAt, by: 'Admin User' });
        act(l.id, 'Admission confirmed', `Admission ${a.admissionNo} confirmed`, when, 'Admin User');
      }
      db.admissions.push(a);
    });

    /* Every active, assigned lead gets one open next action. */
    let fu = 0;
    const openPool = db.leads.filter(l => active(l) && l.assignedCounsellorId);
    openPool.forEach(l => {
      if (l.status === 'Future Prospect' || l.status === 'On Hold') { l.noFollowUpReason = 'Family asked us to wait until next session'; return; }
      if (l.status === 'Counselling Scheduled') { const off = int(0, 7); task(l, 'Counselling', at(off), pick(['Scheduled', 'Confirmed']), counsellingExtra(l)); return; }
      if (l.status === 'Demo / Test Scheduled') { task(l, pick(['Demo lecture', 'Demo lecture', 'Entrance test', 'Scholarship test']), at(int(0, 9)), 'Scheduled', demoExtra(l)); return; }
      fu++;
      const off = fu % 14 === 0 ? -int(1, 6) : fu % 17 === 1 ? 0 : int(1, 14);
      const type = l.status === 'Admission Initiated' ? 'Payment reminder' : l.status === 'Admission Follow-up' ? pick(['Admission meeting', 'Parent meeting', 'Follow-up call']) : 'Follow-up call';
      const t = task(l, type, at(off), off > 0 && fu % 23 === 0 ? 'Rescheduled' : 'Scheduled');
      t.description = `${type} with ${l.parentName}`;
    });
    function counsellingExtra(l) {
      const branch = branches.find(b => b.id === l.branchId);
      return { mode: pick(['In-person', 'In-person', 'Online', 'Phone']), location: branch.name + ' centre', duration: 45, description: 'Course and career counselling' };
    }
    function demoExtra(l) {
      const cat = course(l.interestedCourseId).category;
      return { subject: cat === 'NEET' || cat === 'Repeater' ? pick(['Biology', 'Physics', 'Chemistry']) : pick(['Physics', 'Mathematics', 'Chemistry']), faculty: pick(['Prof. S. Rao', 'Prof. M. Kadam', 'Dr. A. Menon', 'Prof. V. Dixit']), attendance: '', score: '', scholarshipOffered: '', feedback: '', duration: 60 };
    }
    /* Completed history: counselling sessions, demos and follow-ups. */
    db.leads.filter(l => l.stage >= 5 && l.assignedCounsellorId).slice(0, 26).forEach(l => {
      const h = l.history.find(x => x.status === 'Counselling Completed');
      task(l, 'Counselling', new Date(h.at), 'Completed', { ...counsellingExtra(l), requirements: 'Wants structured preparation with regular tests', parentParticipation: pick(['Both parents', 'Father', 'Mother']), courseExplained: true, feeShared: true, scholarshipDiscussed: rnd() < 0.7, objections: pick(['Fee instalment flexibility', 'Batch timing', 'Travel distance', 'None']), outcome: 'Positive', nextAction: 'Invite for demo lecture' });
    });
    db.leads.filter(l => l.stage >= 7 && l.assignedCounsellorId).slice(0, 16).forEach(l => {
      const h = l.history.find(x => x.status === 'Demo / Test Attended');
      task(l, 'Demo lecture', new Date(h.at), 'Completed', { ...demoExtra(l), attendance: 'Present', score: int(55, 94) + '/100', scholarshipOffered: pick(['10%', '5%', 'None']), feedback: 'Liked the teaching pace' });
    });
    db.leads.filter(l => l.stage === 4 && l.assignedCounsellorId).slice(0, 3).forEach(l => task(l, 'Counselling', at(-int(1, 5)), 'No-show', counsellingExtra(l)));
    db.leads.filter(l => l.stage >= 2 && l.stage < 5 && l.assignedCounsellorId).slice(0, 18).forEach((l, i) => {
      task(l, 'Follow-up call', i < 4 ? past(at(0, 9)) : at(-int(1, 20)), 'Completed', { outcome: 'Spoke with parent' });
    });

    /* Advertising spend for paid campaigns, proportional to leads generated. */
    campaigns.forEach(c => {
      if (!db.sources.find(x => x.name === c.source).paid) return;
      const n = db.leads.filter(l => l.campaignId === c.id).length;
      c.spend = Math.round((Math.max(n, 3) * int(350, 900)) / 100) * 100;
    });

    db.activities.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return db;
  };
})(typeof window !== 'undefined' ? window : globalThis);
