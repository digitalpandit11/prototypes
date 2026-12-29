/* Every dialog-based action. Each one calls a service in actions.js, then App.changed(). */
(function () {
  const { U, store: S, Q, A, UI } = LMS;
  const M = {};
  const done = msg => { LMS.App.changed(); UI.toast(msg); };
  const opt = list => list.map(x => [x.id, x.name]);
  const counsellorOpts = branchId => opt(S.db.counsellors.filter(c => c.active && (!branchId || c.branchId === branchId)));
  const sourceNames = () => S.db.sources.filter(s => s.active).map(s => s.name);
  const h3 = t => `<h3 class="col-span-full mt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">${t}</h3>`;
  const tomorrow = () => { const d = U.addDays(new Date(), 1); d.setHours(11, 0, 0, 0); return U.local(d); };

  /* ---------- Lead create / edit ---------- */
  M.leadForm = ({ leadId, preset = {}, title } = {}) => {
    const l = leadId && S.lead(leadId);
    const u = S.user();
    const form = l ? { ...l, source: l.originalSource } : {
      studentName: '', studentMobile: '', studentEmail: '', parentName: '', parentMobile: '', parentEmail: '', currentClass: '', schoolName: '', city: '', state: 'Maharashtra', board: '',
      interestedCourseId: '', branchId: u.branchId || S.prefs.branchId || '', duration: '', mode: 'Offline', academicSessionId: S.prefs.sessionId || 's2', source: '', campaignId: '',
      assignedCounsellorId: u.counsellorId || '', priority: 'Unclassified', remarks: '', followUpAt: '', ...preset
    };
    const f = UI.field;
    const html = `<div class="grid gap-3 sm:grid-cols-2">
      ${h3('Student')}
      ${f('Student name', 'form.studentName', { required: true })}
      ${f('Student mobile', 'form.studentMobile', { type: 'tel', required: true, placeholder: '90000 12345 (use dummy numbers)' })}
      ${f('Student email', 'form.studentEmail', { type: 'email' })}
      ${f('Current class', 'form.currentClass', { options: ['Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Class 12 Passed'] })}
      ${f('School name', 'form.schoolName')}
      ${f('Board', 'form.board', { options: ['CBSE', 'Maharashtra State Board', 'ICSE', 'Other'] })}
      ${f('City', 'form.city')}${f('State', 'form.state')}
      ${h3('Parent / guardian')}
      ${f('Parent name', 'form.parentName')}${f('Parent mobile', 'form.parentMobile', { type: 'tel' })}
      ${f('Parent email', 'form.parentEmail', { type: 'email', span: 'sm:col-span-2' })}
      ${h3('Course preference')}
      ${f('Interested course', 'form.interestedCourseId', { options: opt(S.db.courses.filter(c => c.active)), required: true, span: 'sm:col-span-2' })}
      ${f('Preferred branch', 'form.branchId', { options: opt(S.db.branches.filter(b => b.active)), required: true })}
      <div><span class="lbl">Programme duration</span><p class="inp bg-slate-50" x-text="duration()"></p></div>
      ${f('Preferred mode', 'form.mode', { options: ['Offline', 'Online', 'Hybrid'], blank: false })}
      ${f('Target admission session', 'form.academicSessionId', { options: opt(S.db.sessions), blank: false })}
      ${h3('Source & ownership')}
      ${f('Lead source', 'form.source', { options: sourceNames(), required: true, attrs: l ? 'disabled title="Original source is preserved"' : '@change="form.campaignId = \'\'"' })}
      <div><label class="lbl" for="f_camp">Campaign name</label><select id="f_camp" class="inp" x-model="form.campaignId" x-effect="campaigns(); $nextTick(() => $el.value = form.campaignId)"><option value="">None</option><template x-for="c in campaigns()" :key="c.id"><option :value="c.id" x-text="c.name"></option></template></select></div>
      ${l ? '' : f('Assigned counsellor', 'form.assignedCounsellorId', { options: counsellorOpts(u.branchId), blank: 'Auto-assign (round-robin)' })}
      ${f('Priority', 'form.priority', { options: LMS.PRIORITIES, blank: false })}
      ${l ? '' : f('Next follow-up date and time', 'form.followUpAt', { type: 'datetime-local' })}
      ${f('Remarks', 'form.remarks', { type: 'textarea', span: 'sm:col-span-2' })}
    </div>`;
    UI.modal({
      title: title || (l ? `Edit lead ${l.id}` : 'Add new lead'), size: 'max-w-3xl', submit: l ? 'Save changes' : 'Save lead', html,
      data: {
        form,
        duration() { const c = this.form.interestedCourseId && S.course(this.form.interestedCourseId); return c ? c.months + ' months' : 'Depends on course'; },
        campaigns() { return S.db.campaigns.filter(c => c.source === this.form.source); }
      },
      onSubmit() {
        const d = this.form, e = {};
        if (d.studentName.trim().length < 2) e.studentName = 'Enter the student name';
        if (!U.validMobile(d.studentMobile)) e.studentMobile = 'Enter a 10-digit Indian mobile number starting 6–9';
        if (d.parentMobile && !U.validMobile(d.parentMobile)) e.parentMobile = 'Enter a valid 10-digit Indian mobile number';
        if (d.studentEmail && !U.validEmail(d.studentEmail)) e.studentEmail = 'Enter a valid email';
        if (d.parentEmail && !U.validEmail(d.parentEmail)) e.parentEmail = 'Enter a valid email';
        if (!d.interestedCourseId) e.interestedCourseId = 'Select a course';
        if (!d.branchId) e.branchId = 'Select a branch';
        if (!d.source) e.source = 'Select a source';
        this.errors = e;
        if (Object.keys(e).length) { UI.toast('Please correct the highlighted fields', 'error'); return false; }
        if (l) {
          const keys = ['studentName', 'studentEmail', 'parentName', 'parentEmail', 'currentClass', 'schoolName', 'board', 'city', 'state', 'interestedCourseId', 'branchId', 'mode', 'academicSessionId', 'campaignId', 'priority', 'remarks'];
          const data = Object.fromEntries(keys.map(k => [k, d[k] || '']));
          data.studentMobile = U.normMobile(d.studentMobile); data.parentMobile = U.normMobile(d.parentMobile);
          A.updateLead(l.id, data);
          done('Lead updated');
          return true;
        }
        const data = { ...d, followUpAt: d.followUpAt ? U.iso(d.followUpAt) : '' };
        const matches = A.findDuplicates(data);
        if (matches.length) { M.duplicate(data, matches, () => this.close && (this.dirty = false, this.close())); return false; }
        M.saveNew(data);
        return true;
      }
    });
  };

  M.saveNew = (data, extra) => {
    const lead = A.createLead(data, extra);
    done(`${lead.id} saved · ${lead.assignedCounsellorId ? 'assigned to ' + S.counsellor(lead.assignedCounsellorId).name : 'unassigned'}`);
    LMS.App.go('/leads/' + lead.id);
    return lead;
  };

  /* Never overwrite silently: the user opens, merges chosen fields, or knowingly creates another. */
  M.duplicate = (data, matches, closeParent) => {
    const fields = [['studentName', 'Student name'], ['studentEmail', 'Student email'], ['parentName', 'Parent name'], ['parentMobile', 'Parent mobile'], ['parentEmail', 'Parent email'], ['currentClass', 'Current class'], ['schoolName', 'School'], ['interestedCourseId', 'Course'], ['remarks', 'Remarks']];
    const show = (k, v) => (k === 'interestedCourseId' ? S.course(v).name : v) || '—';
    const m = matches[0].lead;
    const diff = fields.filter(([k]) => data[k] && data[k] !== m[k]);
    UI.modal({
      title: 'Possible duplicate detected', size: 'max-w-2xl', submit: 'Merge into existing',
      html: `<div class="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">${UI.icon('triangle-alert', 'w-4 h-4 inline mr-1')}
          Matches <b>${U.esc(m.id)} · ${U.esc(m.studentName)}</b> on ${U.esc(matches[0].on)}${matches.length > 1 ? ` (+${matches.length - 1} more)` : ''}.</div>
        <p class="mb-3 text-sm text-slate-600">${U.esc(S.course(m.interestedCourseId).name)} · ${U.esc(S.branch(m.branchId).name)} · ${U.esc(m.status)} · ${U.mobile(m.studentMobile)}</p>
        ${diff.length ? `<table class="tbl"><thead><tr><th>Copy</th><th>Field</th><th>Existing</th><th>New enquiry</th></tr></thead><tbody>${diff.map(([k, label]) => `<tr><td><input type="checkbox" class="chk" value="${k}" x-model="pick" aria-label="Copy ${label}"></td><td>${label}</td><td>${U.esc(show(k, m[k]))}</td><td>${U.esc(show(k, data[k]))}</td></tr>`).join('')}</tbody></table>` : ''}
        <p class="mt-3 text-xs text-slate-500">Merging keeps the original source, adds “${U.esc(data.source)}” to attribution history and preserves every interaction.</p>`,
      footer: `<button type="button" class="btn" @click="open()">Open existing record</button><button type="button" class="btn" @click="createAnyway()">Create separate lead</button>`,
      guard: false,
      data: {
        pick: [],
        open() { this.close(); closeParent(); LMS.App.go('/leads/' + m.id); },
        createAnyway() { this.close(); closeParent(); M.saveNew(data, { duplicateOf: m.id }); }
      },
      onSubmit() { A.mergeInto(m.id, data, this.pick); closeParent(); done('Merged into ' + m.id); LMS.App.go('/leads/' + m.id); }
    });
  };

  /* ---------- Simulated integrations ---------- */
  M.simulate = source => {
    UI.modal({
      title: 'Simulate incoming lead', submit: 'Receive lead',
      html: `<p class="mb-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">Demo integration only – nothing is fetched from any platform.</p>
        ${UI.field('Platform', 'source', { options: sourceNames(), blank: false })}
        <p class="mt-3 text-sm text-slate-600">A sample enquiry is generated; you can edit it before it enters the system.</p>`,
      data: { source: source || 'Meta Ads' },
      onSubmit() { const s = this.source; this.dirty = false; setTimeout(() => M.leadForm({ preset: A.sampleLead(s), title: `Incoming ${s} enquiry (simulated)` })); }
    });
  };
  M.receive = source => M.leadForm({ preset: A.sampleLead(source), title: `Incoming ${source} enquiry (simulated)` });

  /* ---------- Status ---------- */
  M.status = (leadId, preset) => {
    const l = S.lead(leadId);
    const statuses = LMS.STAGES.concat(A.outcomes());
    UI.modal({
      title: `Change status · ${l.studentName}`, submit: 'Update status',
      html: `<div class="space-y-3">${UI.field('Status', 'status', { options: statuses, blank: false })}
        <div x-show="needsReason()" class="space-y-3">${UI.field('Reason', 'reason', { options: LMS.LOST_REASONS, required: true })}
          <div x-show="status === 'Lost to Competitor'">${UI.field('Competitor', 'competitor', { options: LMS.COMPETITORS, required: true })}</div></div>
        ${UI.field('Priority', 'priority', { options: LMS.PRIORITIES, blank: false })}
        ${UI.field('Note / requirement captured', 'note', { type: 'textarea' })}
        <p class="text-sm text-red-600" x-show="errors.status" x-text="errors.status"></p></div>`,
      data: { status: preset || l.status, reason: '', competitor: '', note: '', priority: l.priority, needsReason() { return !LMS.STAGES.includes(this.status) && this.status !== l.status; } },
      onSubmit() {
        const pr = l.priority;
        const err = A.changeStatus(leadId, this.status, { reason: this.needsReason() ? this.reason : '', competitor: this.competitor, note: this.note, priority: this.priority });
        if (err) { this.errors = { status: err }; return false; }
        if (pr !== this.priority) A.log(leadId, 'Note', `Priority ${pr} → ${this.priority}`);
        if (this.note && this.status === l.status) A.log(leadId, 'Note', this.note);
        done('Lead updated');
      }
    });
  };

  /* ---------- Call / WhatsApp / Email / any activity ---------- */
  M.activity = (leadId, type = 'Note') => {
    const l = S.lead(leadId);
    const comm = { Call: ['phone', l.studentMobile], WhatsApp: ['message-circle', l.studentMobile], Email: ['mail', l.studentEmail] };
    const who = comm[type] ? [['student', `Student – ${l.studentName} (${type === 'Email' ? l.studentEmail || 'no email' : U.mobile(l.studentMobile)})`],
      ['parent', `Parent – ${l.parentName || '—'} (${type === 'Email' ? l.parentEmail || 'no email' : U.mobile(l.parentMobile)})`]] : null;
    UI.modal({
      title: comm[type] ? `${type} · simulated log` : 'Add activity', submit: type === 'Call' ? 'Log call' : type === 'WhatsApp' || type === 'Email' ? 'Log as sent' : 'Add to timeline',
      html: `<div class="space-y-3">
        ${comm[type] ? `<p class="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">Simulation only – no ${type === 'Call' ? 'call is placed' : 'message is sent'}. Record what happened.</p>${UI.field('Contact', 'who', { options: who, blank: false })}` : UI.field('Activity type', 'type', { options: LMS.ACTIVITY_TYPES, blank: false })}
        ${UI.field('Outcome', 'outcome', { options: ['Connected', 'Interested', 'Replied', 'No answer', 'Busy', 'Switched off', 'Sent', 'Not interested'], blank: '—' })}
        ${UI.field(comm[type] && type !== 'Call' ? 'Message' : 'Notes / requirement discussed', 'description', { type: 'textarea', required: true })}
        ${UI.field('Schedule next follow-up (optional)', 'followUpAt', { type: 'datetime-local' })}</div>`,
      data: {
        type, who: 'parent', followUpAt: '',
        outcome: type === 'Call' ? 'Connected' : type === 'WhatsApp' || type === 'Email' ? 'Sent' : '',
        description: type === 'WhatsApp' ? `Hello, thank you for your enquiry with ${S.db.settings.instituteName}. Sharing the course details.` : type === 'Email' ? 'Course details and fee structure shared.' : ''
      },
      onSubmit() {
        if (!this.description.trim()) { this.errors = { description: 'Add a short description' }; return false; }
        const target = comm[type] ? ` (${this.who})` : '';
        A.addActivity(leadId, { type: this.type, description: this.description.trim() + target, outcome: this.outcome, followUpAt: this.followUpAt ? U.iso(this.followUpAt) : '' });
        done(`${this.type} logged`);
      }
    });
  };

  /* ---------- Follow-up / counselling / demo (one task model) ---------- */
  M.task = ({ taskId, leadId = '', type = 'Follow-up call', at } = {}) => {
    const t = taskId && S.task(taskId);
    const group = LMS.TASK_TYPES[t ? t.type : type].group;
    const types = Object.keys(LMS.TASK_TYPES).filter(k => LMS.TASK_TYPES[k].group === group || (!t && group === 'follow'));
    const form = t ? { ...t, at: U.local(t.at) } : {
      leadId, type, at: at || tomorrow(), counsellorId: leadId ? S.lead(leadId).assignedCounsellorId : '', priority: 'Medium', description: '', reminder: '30 minutes before', status: 'Scheduled', outcome: '',
      mode: 'In-person', location: '', duration: group === 'follow' ? 30 : 60, subject: '', faculty: '', attendance: '', score: '', scholarshipOffered: '', feedback: '',
      requirements: '', parentParticipation: '', courseExplained: false, feeShared: false, scholarshipDiscussed: false, objections: '', nextAction: ''
    };
    const f = UI.field;
    const extra = group === 'counselling' ? `
        ${f('Mode', 'form.mode', { options: ['In-person', 'Online', 'Phone'], blank: false })}
        ${f('Meeting link or branch location', 'form.location')}
        ${f('Expected duration (minutes)', 'form.duration', { type: 'number', attrs: 'min="10"' })}
        ${t ? `${h3('Session record')}
        ${f('Requirements discussed', 'form.requirements', { type: 'textarea', span: 'sm:col-span-2' })}
        ${f('Parent participation', 'form.parentParticipation', { options: ['Both parents', 'Father', 'Mother', 'Guardian', 'Student only'] })}
        ${f('Objections raised', 'form.objections')}
        ${f('Course explained', 'form.courseExplained', { type: 'checkbox' })}${f('Fee structure shared', 'form.feeShared', { type: 'checkbox' })}
        ${f('Scholarship discussed', 'form.scholarshipDiscussed', { type: 'checkbox' })}<span></span>
        ${f('Counselling outcome', 'form.outcome', { options: ['Positive', 'Needs time', 'Price concern', 'Not interested'] })}
        ${f('Next action', 'form.nextAction')}` : ''}`
      : group === 'demo' ? `
        ${f('Subject', 'form.subject', { options: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Aptitude'] })}
        ${f('Faculty', 'form.faculty', { options: ['Prof. S. Rao', 'Prof. M. Kadam', 'Dr. A. Menon', 'Prof. V. Dixit'] })}
        ${t ? `${h3('Result')}
        ${f('Attendance status', 'form.attendance', { options: ['Present', 'Absent'] })}
        ${f('Test score', 'form.score', { placeholder: 'e.g. 72/100' })}
        ${f('Scholarship offered', 'form.scholarshipOffered', { options: ['None', '5%', '10%', '15%', '25%'] })}
        ${f('Student feedback', 'form.feedback')}` : ''}` : '';
    const lead = () => S.lead((t || form).leadId);
    const noun = group === 'counselling' ? 'counselling appointment' : group === 'demo' ? 'demo / test' : 'follow-up';
    const open = !t || Q.openTask(t);
    UI.modal({
      title: `${t ? 'Edit' : 'Create'} ${noun}`, size: 'max-w-2xl', submit: 'Save',
      html: `<div class="grid gap-3 sm:grid-cols-2">
        <div class="sm:col-span-2"><label class="lbl" for="f_lead">Linked lead <span class="text-red-600">*</span></label>
          ${t || leadId ? `<p class="inp bg-slate-50" x-text="leadLabel()"></p>` : `<input class="inp mb-1" type="search" placeholder="Type name, mobile or ID to narrow" x-model="search"><select id="f_lead" class="inp" x-model="form.leadId" @change="pickLead()"><option value="">Select lead…</option><template x-for="x in leads()" :key="x.id"><option :value="x.id" x-text="x.id + ' · ' + x.studentName"></option></template></select>`}
          <p class="mt-1 text-xs text-red-600" x-show="errors.leadId" x-text="errors.leadId"></p></div>
        <div><span class="lbl">Student</span><p class="inp bg-slate-50" x-text="student()"></p></div>
        <div><span class="lbl">Parent · Branch</span><p class="inp bg-slate-50" x-text="parent()"></p></div>
        ${f('Activity type', 'form.type', { options: types, blank: false })}
        ${f('Date and time', 'form.at', { type: 'datetime-local', required: true })}
        ${f('Assigned counsellor', 'form.counsellorId', { options: counsellorOpts(), blank: 'Unassigned' })}
        ${f('Priority', 'form.priority', { options: LMS.TASK_PRIORITY, blank: false })}
        ${f('Status', 'form.status', { options: LMS.TASK_STATUS, blank: false })}
        ${f('Reminder', 'form.reminder', { options: ['None', '15 minutes before', '30 minutes before', '1 day before'], blank: false })}
        ${extra}
        ${f('Description / notes', 'form.description', { type: 'textarea', span: 'sm:col-span-2' })}
        ${group === 'follow' && t ? f('Outcome', 'form.outcome', { span: 'sm:col-span-2' }) : ''}</div>`,
      footer: t && open ? `<button type="button" class="btn btn-success mr-auto" @click="complete()">Mark completed</button>` : '',
      data: {
        form, search: '',
        leads() { const found = Q.leads({ q: this.search }).filter(l => !LMS.CLOSED.includes(l.status)); const list = found.slice(0, 50); const sel = found.find(x => x.id === this.form.leadId); if (sel && !list.includes(sel)) list.unshift(sel); return list; },
        pickLead() { this.form.counsellorId = S.lead(this.form.leadId)?.assignedCounsellorId || ''; },
        leadLabel() { const l = lead(); return `${l.id} · ${l.studentName}`; },
        student() { return S.lead(this.form.leadId)?.studentName || '—'; },
        parent() { const l = S.lead(this.form.leadId); return l ? `${l.parentName || '—'} · ${S.branch(l.branchId).name}` : '—'; },
        complete() { this.form.status = 'Completed'; this.submit(); }
      },
      onSubmit() {
        const d = this.form, e = {};
        if (!d.leadId) e.leadId = 'Choose a lead';
        if (!d.at) e.at = 'Pick a date and time';
        this.errors = e;
        if (Object.keys(e).length) return false;
        const data = { ...d, at: U.iso(d.at) };
        if (t) {
          if (U.local(t.at) === d.at) data.at = t.at;
          const completing = data.status === 'Completed' && t.status !== 'Completed';
          A.updateTask(t.id, data);
          done(completing ? 'Marked completed – timeline updated' : 'Saved');
          if (completing && Q.isActive(lead()) && !lead().nextFollowUpAt) setTimeout(() => M.next(t.leadId));
        } else {
          if (d.status === 'Completed') { const n = A.addTask({ ...data, status: 'Scheduled' }); A.updateTask(n.id, { status: 'Completed' }); }
          else A.addTask(data);
          done(`${noun[0].toUpperCase() + noun.slice(1)} saved`);
        }
      }
    });
  };

  /* Lifecycle rule: an active lead needs a next action, or a documented reason why not. */
  M.next = leadId => {
    const l = S.lead(leadId);
    UI.modal({
      title: `Next step for ${l.studentName}`, submit: 'Save', guard: false,
      html: `<div class="space-y-3">${UI.field('Next follow-up date and time', 'at', { type: 'datetime-local' })}
        ${UI.field('…or reason why no follow-up is needed', 'reason', { type: 'textarea' })}<p class="text-sm text-red-600" x-show="errors.at2" x-text="errors.at2"></p></div>`,
      data: { at: tomorrow(), reason: '' },
      onSubmit() {
        if (this.at) A.addTask({ leadId, type: 'Follow-up call', at: U.iso(this.at), description: 'Next follow-up' });
        else if (this.reason.trim()) { l.noFollowUpReason = this.reason.trim(); A.log(leadId, 'Note', 'No follow-up needed: ' + l.noFollowUpReason); }
        else { this.errors = { at2: 'Give a date or a reason' }; return false; }
        done('Next step recorded');
      }
    });
  };

  /* ---------- Assignment ---------- */
  M.assign = leadIds => {
    const u = S.user();
    UI.modal({
      title: `Assign ${leadIds.length} lead${leadIds.length > 1 ? 's' : ''}`, submit: 'Assign',
      html: UI.field('Counsellor', 'counsellorId', { options: [['auto', 'Auto – round-robin by branch & course'], ...opt(S.db.counsellors.filter(c => c.active && (u.role !== 'manager' || c.branchId === u.branchId))).map(([id, n]) => [id, `${n} – ${S.branch(S.counsellor(id).branchId).name} (${A.openLoad(id)} open)`]), ['none', 'Unassign']], required: true }),
      data: { counsellorId: '' },
      onSubmit() {
        if (!this.counsellorId) { this.errors = { counsellorId: 'Choose a counsellor' }; return false; }
        leadIds.forEach(id => {
          const l = S.lead(id);
          if (this.counsellorId === 'auto') { const c = A.pickCounsellor(l.branchId, l.interestedCourseId); if (c) A.assign(id, c.id, true); }
          else A.assign(id, this.counsellorId === 'none' ? '' : this.counsellorId);
        });
        done(`${leadIds.length} lead(s) updated`);
      }
    });
  };

  M.bulk = (leadIds, kind) => {
    const status = kind === 'status';
    UI.modal({
      title: `Bulk ${kind} update · ${leadIds.length} lead(s)`, submit: 'Apply',
      html: `<div class="space-y-3">${UI.field(status ? 'New status' : 'New priority', 'value', { options: status ? LMS.STAGES.slice(0, 9).concat(A.outcomes()) : LMS.PRIORITIES, required: true })}
        ${status ? `<div x-show="value && !LMS.STAGES.includes(value)">${UI.field('Reason', 'reason', { options: LMS.LOST_REASONS, required: true })}
          <div x-show="value === 'Lost to Competitor'">${UI.field('Competitor', 'competitor', { options: LMS.COMPETITORS })}</div></div>` : ''}</div>`,
      data: { value: '', reason: '', competitor: '' },
      onSubmit() {
        const e = {};
        if (!this.value) e.value = 'Choose a value';
        if (status && this.value && !LMS.STAGES.includes(this.value) && !this.reason) e.reason = 'A reason is required';
        this.errors = e;
        if (Object.keys(e).length) return false;
        let skipped = 0;
        leadIds.forEach(id => {
          if (status) { if (A.changeStatus(id, this.value, { reason: this.reason, competitor: this.competitor })) skipped++; }
          else { const l = S.lead(id); if (l.priority !== this.value) { A.log(id, 'Note', `Priority ${l.priority} → ${this.value}`); l.priority = this.value; } }
        });
        done(`${leadIds.length - skipped} updated${skipped ? `, ${skipped} skipped by lifecycle rules` : ''}`);
      }
    });
  };

  M.archive = async (leadId, archived = true) => {
    if (archived && !(await UI.confirm('Archive this lead? It is hidden from lists but never deleted, and can be restored.', { ok: 'Archive' }))) return;
    A.archive(leadId, archived);
    done(archived ? 'Lead archived' : 'Lead restored');
  };

  /* ---------- Admission: payment ---------- */
  M.payment = admissionId => {
    const a = S.admission(admissionId);
    UI.modal({
      title: 'Record payment (simulated)', submit: 'Record payment',
      html: `<p class="mb-3 text-sm text-slate-600">Outstanding: <b>${U.money(Q.outstanding(a))}</b>. No payment gateway is contacted.</p>
        <div class="grid gap-3 sm:grid-cols-2">${UI.field('Amount (₹)', 'amount', { type: 'number', required: true, attrs: 'min="1"' })}
        ${UI.field('Payment mode', 'paymentMode', { options: LMS.PAY_MODES, blank: false })}
        ${UI.field('Payment date', 'date', { type: 'date' })}${UI.field('Transaction reference', 'transactionReference')}</div>`,
      data: { amount: Math.min(a.registrationFee || S.db.settings.minPayment, Q.outstanding(a)), paymentMode: a.paymentMode || 'UPI', date: U.ymd(new Date()), transactionReference: '' },
      onSubmit() {
        const paidAt = this.date === U.ymd(new Date()) ? '' : U.iso(U.fromDate(this.date));
        const r = A.addPayment(admissionId, { ...this, amount: this.amount, paymentMode: this.paymentMode, transactionReference: this.transactionReference, paidAt });
        if (r.error) { this.errors = { amount: r.error }; return false; }
        done('Payment recorded · receipt ' + r.payment.receiptNumber);
      }
    });
  };

  M.cancelAdmission = admissionId => UI.modal({
    title: 'Cancel admission', submit: 'Cancel admission',
    html: UI.field('Reason for cancellation', 'reason', { type: 'textarea', required: true }),
    data: { reason: '' },
    onSubmit() {
      if (!this.reason.trim()) { this.errors = { reason: 'A reason is required' }; return false; }
      A.cancelAdmission(admissionId, this.reason.trim()); done('Admission cancelled; lead returned to follow-up');
    }
  });

  M.createOverdue = () => {
    const l = A.createOverdue();
    if (!l) return UI.toast('No suitable lead in the current view', 'warning');
    done(`Overdue follow-up created for ${l.studentName}`);
  };

  M.reset = async () => {
    if (!(await UI.confirm('Reset all demo data? Every change made in this browser will be replaced with the original sample data.', { ok: 'Reset data' }))) return;
    S.reset(); A.init(); UI.closeAll(); done('Demo data restored'); LMS.App.go('/dashboard');
  };

  LMS.M = M;
})();
