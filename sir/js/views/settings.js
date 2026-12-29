/* Settings, master data and demo controls. */
(function () {
  const { U, store: S, A, UI, M } = LMS;
  const I = UI.icon, E = U.esc;
  const TABS = [['demo', 'Demo controls'], ['institute', 'Institute & rules'], ['branches', 'Branches'], ['courses', 'Courses'], ['counsellors', 'Counsellors'], ['statuses', 'Lead statuses'], ['sources', 'Lead sources'], ['campaigns', 'Campaign spend'], ['sessions', 'Academic sessions']];

  LMS.views.settings = (_, query) => {
    const admin = S.can('settings');
    const tabs = admin ? TABS : TABS.slice(0, 1);
    const dis = admin ? '' : 'disabled';
    const input = (value, change, type = 'text', label = '') => `<input class="inp" type="${type}" value="${E(value)}" aria-label="${E(label)}" ${dis} @change="${change}">`;
    const check = (on, change, label) => `<input type="checkbox" class="chk" ${on ? 'checked' : ''} aria-label="${E(label)}" @change="${change}">`;
    const table = (head, rows) => `<div class="overflow-x-auto"><table class="tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    const adder = (placeholder, fn) => `<div class="mt-3 flex max-w-md gap-2"><input class="inp" placeholder="${placeholder}" x-model="name" @keydown.enter="${fn}()"><button class="btn btn-primary" @click="${fn}()">${I('plus')}Add</button></div>`;
    const s = S.db.settings;

    const panes = {
      demo: () => `<div class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">${I('flask-conical', 'w-4 h-4 inline mr-1')}<b>Demo panel.</b> Everything here is simulated; no external account is connected.</div>
        <div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          ${[['Meta Ads', 'Simulate incoming Meta lead'], ['Google Search Ads', 'Simulate incoming Google Ads lead'], ['Website Enquiry Form', 'Simulate website enquiry'], ['Justdial', 'Simulate Justdial enquiry']].map(([src, label]) => `<button class="btn justify-center py-3" @click="M.receive('${src}')">${UI.source(src).replace(E(src), '')}${label}</button>`).join('')}
          <button class="btn justify-center py-3" @click="M.createOverdue()">${I('alarm-clock')}Create overdue follow-up</button>
          <button class="btn btn-primary justify-center py-3" @click="LMS.Scenario.start()">${I('play')}Start guided demo scenario</button>
          <button class="btn justify-center py-3 text-red-600" @click="M.reset()">${I('rotate-ccw')}Reset all demo data</button>
        </div>`,
      institute: () => `<div class="max-w-xl space-y-4">
        <div><label class="lbl">Institute name</label>${input(s.instituteName, "set('instituteName', $el.value.trim() || 'Apex JEE & NEET Academy')", 'text', 'Institute name')}</div>
        <fieldset><legend class="h2">Lead assignment</legend><label class="flex items-center gap-2 text-sm">${check(s.autoAssign, "set('autoAssign', $el.checked)", 'Auto assign')}Auto-assign new leads (round-robin by branch and course)</label>
          <div class="mt-2 grid gap-3 sm:grid-cols-2"><div><label class="lbl">Max open leads per counsellor</label>${input(s.maxOpenLeads, "set('maxOpenLeads', Math.max(1, +$el.value || 1))", 'number')}</div>
          <div><label class="lbl">Initial follow-up due after (hours)</label>${input(s.initialFollowUpHours, "set('initialFollowUpHours', Math.max(1, +$el.value || 1))", 'number')}</div></div></fieldset>
        <fieldset><legend class="h2">Admission confirmation rules</legend>
          <label class="flex items-center gap-2 text-sm">${check(s.requireForm, "set('requireForm', $el.checked)", 'Require form')}Admission form must be completed</label>
          <label class="flex items-center gap-2 text-sm">${check(s.requireDocs, "set('requireDocs', $el.checked)", 'Require documents')}Mandatory documents must be received</label>
          <div class="mt-2 max-w-xs"><label class="lbl">Minimum initial payment (₹)</label>${input(s.minPayment, "set('minPayment', Math.max(0, +$el.value || 0))", 'number')}</div>
          <p class="lbl mt-2">Who may confirm</p>${['admin', 'manager', 'counsellor'].map(r => `<label class="mr-4 inline-flex items-center gap-2 text-sm">${check(s.confirmRoles.includes(r), `confirmRole('${r}', $el.checked)`, r)}${LMS.ROLES[r].label}</label>`).join('')}</fieldset></div>`,
      branches: () => table(['Branch name', 'Active'], S.db.branches.map(b => `<tr><td>${input(b.name, `edit('branches', '${b.id}', 'name', $el.value)`, 'text', 'Branch name')}</td><td>${check(b.active, `edit('branches', '${b.id}', 'active', $el.checked)`, 'Active')}</td></tr>`)) + adder('New branch name', 'addBranch'),
      courses: () => table(['Course', 'Category', 'Months', 'Fee (₹)', 'Active'], S.db.courses.map(c => `<tr><td class="min-w-72">${input(c.name, `edit('courses', '${c.id}', 'name', $el.value)`, 'text', 'Course name')}</td><td>${c.category}</td><td>${input(c.months, `edit('courses', '${c.id}', 'months', +$el.value)`, 'number', 'Months')}</td><td>${input(c.fee, `edit('courses', '${c.id}', 'fee', Math.max(0, +$el.value))`, 'number', 'Fee')}</td><td>${check(c.active, `edit('courses', '${c.id}', 'active', $el.checked)`, 'Active')}</td></tr>`))
        + `<div class="mt-2 max-w-xs"><label class="lbl">Category for new course</label><select class="inp" x-model="category">${UI.options(LMS.CATEGORIES)}</select></div>` + adder('New course name', 'addCourse'),
      counsellors: () => table(['Name', 'Branch', 'Teaches', 'Open leads', 'Active'], S.db.counsellors.map(c => `<tr><td>${input(c.name, `edit('counsellors', '${c.id}', 'name', $el.value)`, 'text', 'Name')}</td><td><select class="inp" aria-label="Branch" @change="edit('counsellors', '${c.id}', 'branchId', $el.value)">${S.db.branches.map(b => `<option value="${b.id}" ${b.id === c.branchId ? 'selected' : ''}>${E(b.name)}</option>`).join('')}</select></td><td class="text-xs">${c.specialisations.join(', ')}</td><td>${A.openLoad(c.id)}</td><td>${check(c.active, `edit('counsellors', '${c.id}', 'active', $el.checked)`, 'Active')}</td></tr>`)) + adder('New counsellor name (added to first branch)', 'addCounsellor'),
      statuses: () => `<p class="mb-2 text-sm text-slate-500">The 11 lifecycle stages drive automation and are fixed. Alternative outcomes can be switched off or added; all require a reason.</p>
        <div class="mb-3 flex flex-wrap gap-1">${LMS.STAGES.map((x, i) => UI.badge(`${i + 1}. ${x}`)).join('')}</div>
        ${table(['Alternative outcome', 'Enabled'], LMS.OUTCOMES.concat(S.db.customOutcomes).map((o, i) => `<tr><td>${E(o)}</td><td>${check(!S.db.disabledOutcomes.includes(o), `toggleOutcome(${i}, $el.checked)`, o)}</td></tr>`))}${adder('New outcome name', 'addOutcome')}`,
      sources: () => table(['Source', 'Paid channel', 'Enabled'], S.db.sources.map((x, i) => `<tr><td>${UI.source(x.name)}</td><td>${x.paid ? 'Yes' : 'No'}</td><td>${check(x.active, `source(${i}, $el.checked)`, x.name)}</td></tr>`)) + adder('New source name', 'addSource'),
      campaigns: () => table(['Campaign', 'Source', 'Advertising spend (₹)'], S.db.campaigns.map(c => `<tr><td class="min-w-64">${E(c.name)}</td><td>${UI.source(c.source)}</td><td>${S.source(c.source).paid ? input(c.spend ?? '', `edit('campaigns', '${c.id}', 'spend', $el.value === '' ? null : Math.max(0, +$el.value))`, 'number', 'Spend') : 'N/A'}</td></tr>`)),
      sessions: () => table(['Academic session'], S.db.sessions.map(x => `<tr><td>${input(x.name, `edit('sessions', '${x.id}', 'name', $el.value)`, 'text', 'Session')}</td></tr>`)) + adder('New session, e.g. 2028–29', 'addSession')
    };

    const tab = tabs.some(t => t[0] === query.tab) ? query.tab : 'demo';
    const html = `
    <div class="page-head"><div><h1 class="h1">Settings</h1><p class="sub">${admin ? 'Master data, business rules and demo controls' : 'Only Super Admin can change master data'}</p></div></div>
    <div class="flex gap-1 overflow-x-auto border-b border-slate-200">${tabs.map(([k, label]) => `<a class="tab ${k === tab ? 'tab-on' : ''}" href="#/settings?tab=${k}">${label}</a>`).join('')}</div>
    <div class="card mt-3 p-4">${panes[tab]()}</div>`;

    const saved = msg => { LMS.App.changed(); UI.toast(msg || 'Saved'); };
    const uid = prefix => prefix + Date.now().toString(36);
    const data = {
      name: '', category: LMS.CATEGORIES[0],
      set(k, v) { S.db.settings[k] = v; saved(); },
      confirmRole(r, on) {
        const roles = S.db.settings.confirmRoles.filter(x => x !== r).concat(on ? [r] : []);
        if (!roles.length) { saved('At least one role must be able to confirm'); return; }
        S.db.settings.confirmRoles = roles; saved();
      },
      edit(list, id, key, value) {
        if (typeof value === 'string' && !value.trim()) return saved('Value cannot be empty');
        S.db[list].find(x => x.id === id)[key] = value; saved();
      },
      take() { const n = this.name.trim(); if (!n) UI.toast('Enter a name first', 'warning'); return n; },
      addBranch() { const name = this.take(); if (name) { S.db.branches.push({ id: uid('b'), name, city: name, active: true }); saved('Branch added'); } },
      addCourse() { const name = this.take(); if (name) { S.db.courses.push({ id: uid('c'), name, category: this.category, months: 12, fee: 50000, active: true }); saved('Course added – set its fee'); } },
      addCounsellor() { const name = this.take(); if (name) { S.db.counsellors.push({ id: uid('u'), name, branchId: S.db.branches[0].id, active: true, specialisations: LMS.CATEGORIES.slice() }); saved('Counsellor added'); } },
      addSession() { const name = this.take(); if (name) { S.db.sessions.push({ id: uid('s'), name }); saved('Session added'); } },
      addSource() {
        const name = this.take();
        if (!name) return;
        if (S.db.sources.some(x => x.name.toLowerCase() === name.toLowerCase())) return UI.toast('That source already exists', 'warning');
        S.db.sources.push({ name, icon: 'circle-ellipsis', color: '#64748b', paid: false, active: true }); saved('Source added');
      },
      source(i, on) { S.db.sources[i].active = on; saved(); },
      addOutcome() {
        const name = this.take();
        if (!name) return;
        if (LMS.STAGES.concat(LMS.OUTCOMES, S.db.customOutcomes).includes(name)) return UI.toast('That status already exists', 'warning');
        S.db.customOutcomes.push(name); saved('Outcome added');
      },
      toggleOutcome(i, on) {
        const o = LMS.OUTCOMES.concat(S.db.customOutcomes)[i];
        S.db.disabledOutcomes = S.db.disabledOutcomes.filter(x => x !== o).concat(on ? [] : [o]); saved();
      }
    };
    return { html, data };
  };
})();
