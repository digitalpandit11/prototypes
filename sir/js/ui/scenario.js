/* Guided presenter walkthrough: a Google Ads NEET lead becomes an admission.
   Each step ticks itself from real data; "Show me" opens the right screen or dialog. */
(function () {
  const { U, store: S, Q, A, UI, M } = LMS;

  const lead = () => S.prefs.scenarioLeadId && S.lead(S.prefs.scenarioLeadId);
  const tasks = group => S.db.tasks.filter(t => t.leadId === S.prefs.scenarioLeadId && LMS.TASK_TYPES[t.type].group === group);
  const adm = () => S.admissionFor(S.prefs.scenarioLeadId);
  const has = type => S.db.activities.some(a => a.leadId === S.prefs.scenarioLeadId && a.type === type);
  const go = (path) => LMS.App.go(path);
  const profile = tab => go(`/leads/${lead().id}${tab ? '?tab=' + tab : ''}`);
  const admPage = () => (adm() ? go('/admissions/' + adm().id) : go('/admissions/new/' + lead().id));
  const then = (nav, fn) => () => { nav(); setTimeout(fn, 120); };

  /* title, hint, done?, show */
  const STEPS = [
    ['New NEET enquiry from Google Ads', 'Save the incoming enquiry form.', () => !!lead(), () => S_.receive()],
    ['Duplicate check', 'Runs automatically on save.', () => !!lead(), () => profile()],
    ['Auto-assigned to a counsellor', 'Round-robin by branch and course.', () => !!lead()?.assignedCounsellorId, () => profile('timeline')],
    ['Open the lead profile', '360° view with lifecycle stepper.', () => !!lead(), () => profile()],
    ['Log a successful call with the parent', 'Outcome “Connected”; note the requirement.', () => S.db.activities.some(a => a.leadId === lead()?.id && a.type === 'Call' && a.outcome === 'Connected'), () => then(() => profile(), () => M.activity(lead().id, 'Call'))()],
    ['Status becomes Connected', 'Moves automatically after the call.', () => lead()?.stage >= 2, () => profile()],
    ['Capture the student requirement', 'Add it in the call notes or as a remark.', () => lead()?.stage >= 2, () => profile('timeline')],
    ['Mark Qualified and Hot', 'Change status → Lead Qualified, priority Hot.', () => lead()?.stage >= 3 && lead()?.priority === 'Hot', () => then(() => profile(), () => M.status(lead().id, 'Lead Qualified'))()],
    ['Schedule counselling', 'Pick a date and mode.', () => tasks('counselling').length > 0, () => then(() => profile('counselling'), () => M.task({ leadId: lead().id, type: 'Counselling' }))()],
    ['Complete counselling', 'Use “Mark completed” on the Counselling tab.', () => tasks('counselling').some(t => t.status === 'Completed'), () => profile('counselling')],
    ['Share course and fee details', 'Add activity → Fee discussion.', () => has('Fee discussion'), () => then(() => profile('timeline'), () => M.activity(lead().id, 'Fee discussion'))()],
    ['Schedule a demo lecture', 'Subject, faculty, date.', () => tasks('demo').length > 0, () => then(() => profile('demo'), () => M.task({ leadId: lead().id, type: 'Demo lecture' }))()],
    ['Record demo attendance', 'Use “Mark attended” or record the result.', () => tasks('demo').some(t => t.status === 'Completed' && t.attendance === 'Present'), () => profile('demo')],
    ['Move to Admission Follow-up', 'Change status.', () => lead()?.stage >= 8, () => then(() => profile(), () => M.status(lead().id, 'Admission Follow-up'))()],
    ['Initiate admission', 'Opens the admission form.', () => !!adm(), admPage],
    ['Enter scholarship and course fees', 'Set on the admission form; totals calculate live.', () => !!adm(), admPage],
    ['Record the initial payment', 'On the admission record.', () => !!adm() && Q.paid(adm()) >= S.db.settings.minPayment, () => then(admPage, () => adm() && M.payment(adm().id))()],
    ['Mark required documents received', 'Tick the mandatory (*) items.', () => !!adm() && Q.docsPending(adm()).length === 0, admPage],
    ['Confirm admission', 'As Super Admin or Branch Manager.', () => adm()?.status === 'Confirmed', admPage],
    ['Dashboard updates', 'Admissions, revenue and funnel now include it.', () => adm()?.status === 'Confirmed' && S.prefs.scenarioSeen?.dash, () => { seen('dash'); go('/dashboard'); }],
    ['Google Ads source report reflects it', 'See the Google Search Ads row.', () => adm()?.status === 'Confirmed' && S.prefs.scenarioSeen?.report, () => { seen('report'); go('/reports?tab=source'); }],
    ['Printable admission summary', 'Print / Save as PDF.', () => adm()?.status === 'Confirmed' && S.prefs.scenarioSeen?.print, () => { seen('print'); go(`/admissions/${adm().id}?print=1`); }]
  ];
  const seen = k => { S.prefs.scenarioSeen = { ...S.prefs.scenarioSeen, [k]: true }; S.savePrefs(); LMS.Scenario.render(); };

  const S_ = {
    receive() {
      const preset = A.sampleLead('Google Search Ads');
      Object.assign(preset, { studentName: 'Ira Demo-Kulkarni', parentName: 'Sunita Demo-Kulkarni', interestedCourseId: 'c4', branchId: 'b1', academicSessionId: S.prefs.sessionId || 's2', campaignId: 'm6', remarks: 'Demo scenario lead' });
      this.pending = true;
      M.leadForm({ preset, title: 'Incoming Google Ads enquiry (simulated)' });
    }
  };

  const Scenario = {
    open: false,
    async start() {
      if (S.prefs.role !== 'admin' && S.prefs.role !== 'manager') { LMS.App.setRole('admin'); UI.toast('Switched to Super Admin for the demo', 'info'); }
      S.prefs.branchId = ''; S.prefs.sessionId = ''; S.prefs.scenarioLeadId = ''; S.prefs.scenarioSeen = {}; S.savePrefs();
      LMS.App.shell();
      this.open = true;
      this.render();
      S_.receive();
    },
    /* Called after every data change. */
    track() {
      if (S_.pending && !S.prefs.scenarioLeadId) {
        const l = [...S.db.leads].reverse().find(x => x.remarks === 'Demo scenario lead' && !x.archived);
        if (l && Date.now() - new Date(l.createdAt) < 60000) { S.prefs.scenarioLeadId = l.id; S.savePrefs(); S_.pending = false; }
      }
      this.render();
    },
    steps() { return STEPS.map(([title, hint, done, show]) => ({ title, hint, done: !!done(), show })); },
    close() { this.open = false; this.render(); },
    show(i) {
      if (i > 0 && !lead()) return UI.toast('Start with step 1 – save the incoming enquiry', 'warning');
      if (i > 15 && !adm()) return UI.toast('Initiate the admission first', 'warning');
      UI.closeAll();
      STEPS[i][3]();
    },
    render() {
      const el = document.getElementById('scenario');
      el.hidden = !this.open;
      if (!this.open) return;
      const steps = this.steps();
      const next = steps.findIndex(s => !s.done);
      const n = steps.filter(s => s.done).length;
      el.innerHTML = `<div class="flex items-center gap-2 border-b border-slate-200 p-3">${UI.icon('play', 'w-4 h-4 text-indigo-600')}<b class="grow text-sm">Demo scenario · ${n}/${steps.length}</b>
          <button class="icon-btn" data-min aria-label="Minimise">${UI.icon(this.min ? 'chevron-up' : 'chevron-down')}</button><button class="icon-btn" data-close aria-label="Close demo guide">${UI.icon('x')}</button></div>
        ${this.min ? '' : next < 0 ? '<p class="p-3 text-sm text-green-700">Walkthrough complete: enquiry to confirmed admission.</p>' : `<div class="border-b border-slate-100 bg-indigo-50 p-3"><p class="text-xs text-indigo-600">Next: step ${next + 1}</p><p class="text-sm font-semibold">${steps[next].title}</p><p class="mb-2 text-xs text-slate-600">${steps[next].hint}</p><button class="btn btn-primary" data-step="${next}">Show me</button></div>`}
        ${this.min ? '' : `<ol class="max-h-56 overflow-y-auto p-2 text-xs">${steps.map((s, i) => `<li><button class="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-slate-50 ${s.done ? 'text-slate-400' : ''}" data-step="${i}">${UI.icon(s.done ? 'circle-check' : 'circle', 'w-3.5 h-3.5 ' + (s.done ? 'text-green-600' : ''))}${i + 1}. ${s.title}</button></li>`).join('')}</ol>`}`;
      el.querySelector('[data-close]').onclick = () => this.close();
      el.querySelector('[data-min]').onclick = () => { this.min = !this.min; this.render(); };
      el.querySelectorAll('[data-step]').forEach(b => (b.onclick = () => this.show(+b.dataset.step)));
    }
  };
  LMS.Scenario = Scenario;
})();
