/* Screen 5: admissions list, initiation form, record with fees/documents/confirmation, printable summary. */
(function () {
  const { U, store: S, Q, A, UI, M } = LMS;
  const I = UI.icon, E = U.esc;
  const opt = list => list.map(x => [x.id, x.name]);

  const COLS = [
    ['Admission ID', a => a.admissionNo || a.id], ['Lead ID', a => a.leadId], ['Student', a => S.lead(a.leadId).studentName], ['Parent', a => S.lead(a.leadId).parentName],
    ['Course', a => S.course(a.courseId).name], ['Branch', a => S.branch(a.branchId).name], ['Batch', a => a.batch], ['Session', a => S.session(a.academicSessionId).name],
    ['Admission date', a => U.date(a.confirmedAt)], ['Course fee', a => a.courseFee, true], ['Discount / scholarship', a => a.discountAmount + a.scholarshipAmount, true], ['Net fee', a => a.netFee, true],
    ['Paid', a => Q.paid(a), true], ['Outstanding', a => (a.status === 'Cancelled' ? 0 : Q.outstanding(a)), true], ['Payment status', a => Q.paymentStatus(a)], ['Admission status', a => a.status], ['Counsellor', a => S.counsellor(a.counsellorId).name]
  ];

  LMS.views.admissions = (_, query) => {
    const html = `
    <div class="page-head"><div><h1 class="h1">Admissions</h1><p class="sub">An interested lead is not an admission until every confirmation condition is met.</p></div>
      <div class="flex gap-2"><button class="btn" @click="exportCsv()">${I('download')}Export CSV</button><a class="btn btn-primary" x-show="S.can('admit')" href="#/leads?seg=interested">${I('plus')}Initiate from a lead</a></div></div>
    <div class="flex gap-1 overflow-x-auto border-b border-slate-200">${Q.ADMISSION_TABS.map(([k, label]) => `<button class="tab" :class="f.tab === '${k}' && 'tab-on'" @click="f.tab = '${k}'; apply()">${label} <span class="rounded-full bg-slate-100 px-1.5 text-xs" x-text="counts['${k}']"></span></button>`).join('')}</div>
    <div class="card mt-3 p-3"><div class="mb-2 flex flex-wrap items-center gap-2">
      <input type="search" class="inp max-w-xs" placeholder="Search student, ID or mobile" x-model="f.q" @input.debounce.250ms="apply()" aria-label="Search admissions">
      <span class="text-sm text-slate-500" x-show="f.range || f.source || f.course || f.counsellor || f.branch">Dashboard filters applied · <button class="link" @click="clearFilters()">clear</button></span>
      <span class="grow"></span><span class="text-sm">Net fee <b x-text="totals.net"></b> · Paid <b class="text-green-700" x-text="totals.paid"></b> · Outstanding <b class="text-amber-700" x-text="totals.due"></b></span></div>
      <div class="overflow-x-auto"><table class="tbl"><thead><tr>${COLS.map(([h]) => `<th class="whitespace-nowrap">${h}</th>`).join('')}</tr></thead>
        <tbody><template x-for="r in rows" :key="r.id"><tr class="cursor-pointer" tabindex="0" @click="location.hash = '#/admissions/' + r.id" @keydown.enter="location.hash = '#/admissions/' + r.id">
          <template x-for="(c, i) in r.cells" :key="i"><td class="whitespace-nowrap" x-html="c"></td></template></tr></template></tbody></table></div>
      <div x-show="!rows.length">${UI.empty('No admissions in this tab', 'graduation-cap')}</div></div>`;
    const data = {
      f: { tab: 'all', q: '', ...query }, rows: [], counts: {}, totals: {}, list: [],
      init() { this.compute(); },
      compute() {
        const base = Q.admissionsFor(Q.leads({ ...this.f, tab: '' }));
        Q.ADMISSION_TABS.forEach(([k, , fn]) => (this.counts[k] = base.filter(fn).length));
        const tab = Q.ADMISSION_TABS.find(t => t[0] === this.f.tab) || Q.ADMISSION_TABS[0];
        const list = base.filter(tab[2]).sort((a, b) => b.initiatedAt.localeCompare(a.initiatedAt));
        this.list = list.map(a => a.id);
        const live = list.filter(a => a.status !== 'Cancelled');
        this.totals = { net: U.money(U.sum(live, a => a.netFee)), paid: U.money(U.sum(live, Q.paid)), due: U.money(U.sum(live, Q.outstanding)) };
        this.rows = list.map(a => ({ id: a.id, cells: COLS.map(([h, fn, money]) => (/status/i.test(h) ? UI.badge(fn(a)) : money ? U.money(fn(a)) : E(fn(a)))) }));
      },
      apply() { LMS.App.replaceQuery(this.f); this.compute(); },
      clearFilters() { this.f = { tab: this.f.tab, q: this.f.q }; this.apply(); },
      exportCsv() { UI.download('admissions.csv', [COLS.map(c => c[0]), ...this.list.map(id => COLS.map(c => c[1](S.admission(id))))]); }
    };
    return { html, data };
  };

  LMS.views.admissionNew = ({ leadId }) => {
    const l = S.lead(leadId);
    if (!l || !Q.inScope(l)) return LMS.views.missing('Lead not found in your view.');
    if (S.admissionFor(leadId)) return LMS.views.missing('This lead already has an admission.', `#/admissions/${S.admissionFor(leadId).id}`, 'Open admission');
    if (!S.can('admit') || LMS.CLOSED.includes(l.status) || l.archived) return LMS.views.missing('An admission cannot be initiated for this lead by your role or in its current status.', '#/leads/' + leadId, 'Back to lead');
    const course = S.course(l.interestedCourseId);
    const demo = S.db.tasks.find(t => t.leadId === leadId && t.scholarshipOffered && t.scholarshipOffered !== 'None');
    const scholarship = demo ? Math.round(course.fee * parseInt(demo.scholarshipOffered, 10) / 100) : 0;
    const f = UI.field;
    const html = `
    <div class="page-head"><div><h1 class="h1">Initiate admission</h1><p class="sub">${E(l.studentName)} · ${l.id}</p></div></div>
    <form @submit.prevent="save()" novalidate class="grid gap-3 xl:grid-cols-[1fr_20rem]">
      <div class="space-y-3">
        <section class="card p-4"><h2 class="h2">Student & guardian</h2><div class="grid gap-2 text-sm sm:grid-cols-2">
          <p><span class="text-slate-500">Student:</span> <b>${E(l.studentName)}</b> · ${U.mobile(l.studentMobile)}</p><p><span class="text-slate-500">Parent:</span> <b>${E(l.parentName || '—')}</b> · ${U.mobile(l.parentMobile)}</p></div></section>
        <section class="card p-4"><h2 class="h2">Programme</h2><div class="grid gap-3 sm:grid-cols-2">
          ${f('Selected course', 'form.courseId', { options: opt(S.db.courses.filter(c => c.active)), blank: false, span: 'sm:col-span-2', attrs: '@change="courseChanged()"' })}
          <div><span class="lbl">Programme duration</span><p class="inp bg-slate-50" x-text="months()"></p></div>
          ${f('Academic session', 'form.academicSessionId', { options: opt(S.db.sessions), blank: false })}
          ${f('Branch', 'form.branchId', { options: opt(S.db.branches), blank: false })}
          ${f('Batch', 'form.batch', { options: ['Alpha', 'Beta', 'Gamma'].map(b => `${course.category} ${b}`), required: true })}
          ${f('Batch start date', 'form.batchStart', { type: 'date', required: true, attrs: '@change="plan()"' })}</div></section>
        <section class="card p-4"><h2 class="h2">Fees</h2><div class="grid gap-3 sm:grid-cols-2">
          ${f('Course fee (₹)', 'form.courseFee', { type: 'number', attrs: 'min="0" @input="plan()"', required: true })}
          ${f('Scholarship amount (₹)', 'form.scholarshipAmount', { type: 'number', attrs: 'min="0" @input="plan()"' })}
          ${f('Discount amount (₹)', 'form.discountAmount', { type: 'number', attrs: 'min="0" @input="plan()"' })}
          ${f('Tax, if applicable', 'form.taxPercent', { options: [[0, 'None'], [18, 'GST 18%']], blank: false, attrs: '@change="plan()"' })}
          ${f('Registration fee (₹)', 'form.registrationFee', { type: 'number', attrs: 'min="0" @input="plan()"' })}
          ${f('Payment mode', 'form.paymentMode', { options: LMS.PAY_MODES, blank: false })}
          ${f('Remarks', 'form.remarks', { type: 'textarea', span: 'sm:col-span-2' })}</div></section>
        <section class="card p-4"><div class="mb-2 flex flex-wrap items-center gap-2"><h2 class="h2 !mb-0 grow">Instalment plan</h2>
          <label class="text-sm">Instalments <select class="inp inline-block w-auto" x-model.number="count" @change="plan()">${UI.options([1, 2, 3, 4, 6].map(n => [n, n]))}</select></label>
          <button type="button" class="btn" @click="form.instalments.push({ amount: 0, dueDate: form.batchStart })">${I('plus')}Add instalment</button></div>
          <template x-for="(it, i) in form.instalments" :key="i"><div class="mb-2 flex items-center gap-2"><span class="w-6 text-sm text-slate-500" x-text="i + 1"></span>
            <input type="number" class="inp" x-model.number="it.amount" aria-label="Instalment amount"><input type="date" class="inp" x-model="it.dueDate" aria-label="Due date">
            <button type="button" class="icon-btn" aria-label="Remove instalment" @click="form.instalments.splice(i, 1)" :disabled="form.instalments.length < 2">${I('trash-2')}</button></div></template>
          <p class="text-sm" :class="difference() ? 'text-red-600' : 'text-green-700'" x-text="difference() ? 'Instalments differ from net payable by ' + U.money(Math.abs(difference())) : 'Instalments match the net payable amount'"></p></section>
      </div>
      <aside class="card h-fit p-4 xl:sticky xl:top-20"><h2 class="h2">Fee summary</h2><dl class="space-y-1.5 text-sm">
        <div class="flex justify-between"><dt>Course fee</dt><dd x-text="U.money(+form.courseFee)"></dd></div>
        <div class="flex justify-between text-green-700"><dt>Scholarship</dt><dd x-text="'− ' + U.money(+form.scholarshipAmount)"></dd></div>
        <div class="flex justify-between text-green-700"><dt>Discount</dt><dd x-text="'− ' + U.money(+form.discountAmount)"></dd></div>
        <div class="flex justify-between"><dt>Tax</dt><dd x-text="U.money(fees().tax)"></dd></div>
        <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold"><dt>Net payable</dt><dd x-text="U.money(fees().netFee)"></dd></div></dl>
        <p class="mt-3 text-sm text-red-600" role="alert" x-show="error" x-text="error"></p>
        <button type="submit" class="btn btn-primary mt-3 w-full justify-center">${I('file-check')}Initiate admission</button>
        <a class="btn mt-2 w-full justify-center" href="#/leads/${leadId}">Cancel</a></aside>
    </form>`;
    const data = {
      errors: {}, error: '', count: 3, dirty: false,
      form: { courseId: l.interestedCourseId, academicSessionId: l.academicSessionId, branchId: l.branchId, batch: `${course.category} Alpha`, batchStart: U.ymd(U.addDays(new Date(), 30)), courseFee: course.fee, scholarshipAmount: scholarship, discountAmount: 0, taxPercent: 0, registrationFee: 10000, paymentMode: 'UPI', remarks: '', instalments: [] },
      init() { this.plan(); this.$nextTick(() => { LMS.App.dirty = false; this.$root.addEventListener('input', () => (LMS.App.dirty = true)); }); },
      months() { return S.course(this.form.courseId).months + ' months'; },
      fees() { return A.fees(this.form); },
      plan() { this.form.instalments = A.instalmentPlan(this.fees().netFee, this.count, this.form.registrationFee, this.form.batchStart); },
      courseChanged() { const c = S.course(this.form.courseId); this.form.courseFee = c.fee; this.form.batch = ''; this.plan(); },
      difference() { return U.sum(this.form.instalments, i => +i.amount || 0) - this.fees().netFee; },
      save() {
        this.errors = {};
        if (!this.form.batch) this.errors.batch = 'Select a batch';
        if (!this.form.batchStart) this.errors.batchStart = 'Pick a start date';
        if (Object.keys(this.errors).length) { this.error = 'Please complete the highlighted fields.'; return; }
        const r = A.initiateAdmission(leadId, this.form);
        if (r.error) { this.error = r.error; return; }
        LMS.App.dirty = false;
        LMS.App.changed(false); UI.toast('Admission initiated'); LMS.App.go('/admissions/' + r.admission.id);
      }
    };
    return { html, data };
  };

  LMS.views.admission = ({ id }, query) => {
    const a = S.admission(id);
    const l = a && S.lead(a.leadId);
    if (!a || !Q.inScope(l)) return LMS.views.missing('Admission not found in your view.', '#/admissions', 'All admissions');
    const course = S.course(a.courseId), paid = Q.paid(a), live = a.status !== 'Cancelled';
    const edit = S.can('admit') && live;
    const conditions = a.status === 'Initiated' ? A.conditions(a) : [];
    let pool = paid;
    const plan = a.instalments.map((x, i) => {
      const covered = Math.min(pool, x.amount); pool -= covered;
      const state = covered >= x.amount ? 'Paid' : covered > 0 ? 'Partially Paid' : new Date(x.dueDate) < U.startOfDay(new Date()) ? 'Overdue' : 'Scheduled';
      return `<tr><td>${i + 1}</td><td>${U.date(U.fromDate(x.dueDate))}</td><td>${U.money(x.amount)}</td><td>${U.money(x.amount - covered)}</td><td>${UI.badge(state)}</td></tr>`;
    }).join('');

    const lastReceipt = a.payments[a.payments.length - 1];
    const summary = `
    <article id="summary" class="card mt-3 p-6">
      <div class="flex flex-wrap items-start justify-between gap-2 border-b-2 border-indigo-600 pb-3"><div><h2 class="text-xl font-bold">${E(S.db.settings.instituteName)}</h2><p class="text-sm text-slate-500">Admission summary · fictional demo document</p></div>
        <div class="text-right text-sm"><b class="text-lg">${a.admissionNo || a.id}</b><br>${a.status === 'Confirmed' ? 'Confirmed on ' + U.date(a.confirmedAt) : UI.badge('Not yet confirmed', 'amber')}</div></div>
      <div class="mt-4 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">${[['Student', l.studentName], ['Parent / guardian', l.parentName], ['Course', course.name], ['Branch', S.branch(a.branchId).name], ['Batch', a.batch], ['Academic session', S.session(a.academicSessionId).name], ['Counsellor', S.counsellor(a.counsellorId).name], ['Latest receipt no.', lastReceipt && lastReceipt.receiptNumber]]
        .map(([k, v]) => `<div class="flex justify-between border-b border-slate-100 py-1"><span class="text-slate-500">${k}</span><b class="text-right">${E(v || '—')}</b></div>`).join('')}</div>
      <table class="tbl mt-4"><tbody>${[['Course fee', U.money(a.courseFee)], ['Scholarship', '− ' + U.money(a.scholarshipAmount)], ['Discount', '− ' + U.money(a.discountAmount)], ['Tax', U.money(A.fees(a).tax)], ['Net payable', U.money(a.netFee)], ['Payment received', U.money(paid)], ['Outstanding amount', U.money(Q.outstanding(a))]]
        .map(([k, v]) => `<tr><td>${k}</td><td class="text-right font-semibold">${v}</td></tr>`).join('')}</tbody></table>
      <div class="mt-10 flex justify-between text-sm text-slate-500"><span>Parent signature</span><span>Authorised signatory</span></div>
    </article>`;

    const html = `
    <div class="page-head no-print"><div><h1 class="h1">${E(l.studentName)} · ${a.admissionNo || a.id}</h1><p class="sub">${E(course.name)} · ${E(S.branch(a.branchId).name)} · ${E(a.batch)} · <a class="link" href="#/leads/${l.id}">${l.id}</a></p></div>
      <div class="flex flex-wrap items-center gap-2">${UI.badge(a.status)}${UI.badge(Q.paymentStatus(a))}
        <button class="btn" @click="print()">${I('printer')}Print / Save as PDF</button>
        ${live && S.can('confirm') ? `<button class="btn" @click="M.cancelAdmission('${id}')">${I('ban')}Cancel admission</button>` : ''}</div></div>
    ${a.status === 'Confirmed' ? `<div class="no-print rounded-lg bg-green-50 p-3 text-sm text-green-800 ring-1 ring-green-200">${I('party-popper', 'w-4 h-4 inline mr-1')}Admission confirmed by ${E(a.confirmedBy)} on ${U.dateTime(a.confirmedAt)}.</div>` : ''}
    <div class="no-print mt-3 grid gap-3 xl:grid-cols-2">
      <section class="card p-4"><h2 class="h2">Payments</h2>
        <div class="grid grid-cols-3 gap-2 text-center text-sm"><div class="rounded-lg bg-slate-50 p-2">Net<br><b>${U.money(a.netFee)}</b></div><div class="rounded-lg bg-green-50 p-2">Paid<br><b>${U.money(paid)}</b></div><div class="rounded-lg bg-amber-50 p-2">Outstanding<br><b>${U.money(Q.outstanding(a))}</b></div></div>
        ${a.payments.length ? `<div class="overflow-x-auto"><table class="tbl mt-2"><thead><tr><th>Receipt</th><th>Date</th><th>Amount</th><th>Mode</th><th>Reference</th></tr></thead><tbody>${a.payments.map(p => `<tr><td>${p.receiptNumber}</td><td>${U.date(p.paidAt)}</td><td>${U.money(p.amount)}</td><td>${E(p.paymentMode)}</td><td>${E(p.transactionReference || '—')}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('No payments recorded', 'wallet')}
        ${edit && Q.outstanding(a) > 0 ? `<button class="btn btn-primary mt-2" @click="M.payment('${id}')">${I('plus')}Record payment</button>` : ''}
        <h3 class="mt-4 text-sm font-semibold">Instalment plan</h3><div class="overflow-x-auto"><table class="tbl"><thead><tr><th>#</th><th>Due</th><th>Amount</th><th>Balance</th><th>Status</th></tr></thead><tbody>${plan}</tbody></table></div></section>
      <section class="card p-4"><h2 class="h2">Document checklist</h2><p class="mb-2 text-xs text-slate-500">Upload is simulated: the preview stays in this browser tab only. Do not use real documents.</p>
        <ul class="divide-y divide-slate-100">${LMS.DOCUMENTS.map(([key, label, mand]) => {
          const d = a.documents[key] || {};
          return `<li class="flex flex-wrap items-center gap-2 py-2 text-sm"><input type="checkbox" class="chk" id="doc_${key}" ${d.received ? 'checked' : ''} ${edit ? '' : 'disabled'} @change="setDoc('${key}', $el.checked)">
            <label class="grow" for="doc_${key}">${label}${mand ? ' <span class="text-red-600">*</span>' : ''}${d.fileName ? `<span class="block text-xs text-slate-500">${E(d.fileName)}</span>` : ''}</label>
            <button class="link" x-show="previews['${key}']" @click="preview('${key}')">Preview</button>
            ${edit ? `<label class="btn cursor-pointer">${I('upload')}Upload<input type="file" class="sr-only" accept="image/*,.pdf" @change="upload('${key}', $event)"></label>` : ''}</li>`;
        }).join('')}</ul></section>
      ${a.status === 'Initiated' ? `<section class="card p-4 xl:col-span-2"><h2 class="h2">Admission confirmation</h2>
        <ul class="space-y-1 text-sm">${conditions.map(([label, ok]) => `<li class="flex items-center gap-2 ${ok ? 'text-green-700' : 'text-slate-600'}">${I(ok ? 'circle-check' : 'circle')}${label}</li>`).join('')}</ul>
        <button class="btn btn-success mt-3" @click="confirm()" ${conditions.every(c => c[1]) ? '' : 'disabled'}>${I('badge-check')}Confirm admission</button>
        ${S.can('confirm') ? '' : '<p class="mt-2 text-xs text-slate-500">Switch role to Branch Manager or Super Admin from the profile menu to confirm.</p>'}</section>` : ''}
    </div>${summary}`;

    LMS.previews = LMS.previews || {};
    const data = {
      previews: LMS.previews[id] || (LMS.previews[id] = {}),
      init() { if (query.print) this.$nextTick(() => document.getElementById('summary').scrollIntoView()); },
      print() { window.print(); },
      setDoc(key, on) { A.setDocument(id, key, on); LMS.App.changed(); UI.toast(on ? 'Marked received' : 'Marked pending'); },
      upload(key, e) {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) return UI.toast('Use a file under 5 MB', 'error');
        const map = LMS.previews[id];
        if (map[key]) URL.revokeObjectURL(map[key].url);
        map[key] = { url: URL.createObjectURL(file), image: file.type.startsWith('image/'), name: file.name };
        A.setDocument(id, key, true, file.name); LMS.App.changed(); UI.toast('Document attached (demo)');
      },
      preview(key) {
        const p = LMS.previews[id][key];
        UI.modal({ title: p.name, size: 'max-w-3xl', html: p.image ? `<img src="${p.url}" alt="${E(p.name)}" class="mx-auto max-h-[60vh]">` : `<iframe src="${p.url}" title="${E(p.name)}" class="h-[60vh] w-full"></iframe>` });
      },
      async confirm() {
        if (!(await UI.confirm(`Confirm admission for ${l.studentName}? The lead becomes “Admission Confirmed”.`, { ok: 'Confirm admission' }))) return;
        const r = A.confirmAdmission(id);
        if (r.error) return UI.toast(r.error, 'error');
        LMS.App.changed(); UI.toast(`Admission ${r.admission.admissionNo} confirmed`);
        setTimeout(() => document.getElementById('summary')?.scrollIntoView({ behavior: 'smooth' }), 150);
      }
    };
    return { html, data };
  };
})();
