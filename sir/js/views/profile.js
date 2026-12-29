/* Screen 3: 360° lead profile with lifecycle stepper and tabs. */
(function () {
  const { U, store: S, Q, A, UI, M } = LMS;
  const I = UI.icon, E = U.esc;
  const TABS = [['overview', 'Overview'], ['timeline', 'Activity timeline'], ['counselling', 'Counselling'], ['demo', 'Demo / Test'], ['followups', 'Follow-ups'], ['admission', 'Admission'], ['attribution', 'Source attribution']];
  const ICONS = { 'Lead received': 'inbox', 'Lead assigned': 'user-check', Call: 'phone', WhatsApp: 'message-circle', Email: 'mail', Meeting: 'users', Counselling: 'messages-square', Note: 'sticky-note', 'Fee discussion': 'indian-rupee', Demo: 'presentation', 'Follow-up': 'calendar-check', 'Status updated': 'refresh-cw', 'Admission initiated': 'file-pen', 'Payment recorded': 'wallet', 'Admission confirmed': 'graduation-cap', Other: 'circle' };

  const dl = pairs => `<dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-sm">${pairs.map(([k, v]) => `<dt class="text-slate-500">${k}</dt><dd class="font-medium break-words">${v === 0 ? 0 : v || '—'}</dd>`).join('')}</dl>`;
  const box = (title, body, cls = '') => `<section class="card p-4 ${cls}"><h3 class="h2">${title}</h3>${body}</section>`;
  const yes = v => (v ? 'Yes' : 'No');

  LMS.views.profile = ({ id }, query) => {
    const l = S.lead(id);
    if (!l || !Q.inScope(l)) return LMS.views.missing(l ? 'This lead is outside your role, branch or session selection.' : 'Lead not found.');
    const u = S.user();
    const acts = S.db.activities.filter(a => a.leadId === id).slice().reverse();
    const tasks = S.db.tasks.filter(t => t.leadId === id).sort((a, b) => b.at.localeCompare(a.at));
    const adm = S.admissionFor(id) || S.db.admissions.find(a => a.leadId === id);
    const course = S.course(l.interestedCourseId);
    const counsellor = S.counsellor(l.assignedCounsellorId);
    const edit = S.can('edit') && !l.archived;
    const alt = !LMS.STAGES.includes(l.status);
    const open = tasks.filter(Q.openTask).sort((a, b) => a.at.localeCompare(b.at));
    const score = Math.min(100, l.stage * 8 + { Hot: 20, Warm: 12, Cold: 4, Unclassified: 0 }[l.priority]);

    const header = `
    <div class="card p-4">
      <div class="flex flex-wrap items-start gap-4">
        <div class="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-lg font-semibold text-white">${E(U.initials(l.studentName))}</div>
        <div class="min-w-52 grow"><div class="flex flex-wrap items-center gap-2"><h1 class="h1">${E(l.studentName)}</h1><span class="text-sm text-slate-500">${l.id}</span>${UI.badge(l.status)}${UI.badge(l.priority)}${l.archived ? UI.badge('Archived', 'slate') : ''}</div>
          <p class="text-sm text-slate-600">${E(course.name)} · ${E(S.branch(l.branchId).name)}</p>
          <p class="text-sm text-slate-500">${U.mobile(l.studentMobile)} · Parent ${E(l.parentName || '—')} ${U.mobile(l.parentMobile)}</p></div>
        <div class="flex flex-wrap gap-2">
          ${edit ? `<button class="btn" @click="M.activity(id, 'Call')">${I('phone')}Call</button>
          <button class="btn" @click="M.activity(id, 'WhatsApp')">${I('message-circle')}WhatsApp</button>
          <button class="btn" @click="M.activity(id, 'Email')">${I('mail')}Email</button>
          <button class="btn" @click="M.task({ leadId: id })">${I('calendar-plus')}Schedule follow-up</button>
          <button class="btn" @click="M.status(id)">${I('refresh-cw')}Change status</button>
          <button class="btn" @click="M.leadForm({ leadId: id })">${I('pencil')}Edit lead</button>
          ${LMS.CLOSED.includes(l.status) || ['On Hold', 'Future Prospect'].includes(l.status) ? `<button class="btn btn-success" @click="reopen()">${I('rotate-ccw')}Reopen lead</button>` : ''}
          ${!S.admissionFor(id) && !LMS.CLOSED.includes(l.status) && S.can('admit') ? `<a class="btn btn-primary" href="#/admissions/new/${id}">${I('graduation-cap')}Initiate admission</a>` : ''}
          ${S.admissionFor(id) ? `<a class="btn btn-primary" href="#/admissions/${S.admissionFor(id).id}">${I('file-text')}View admission</a>` : ''}
          ${S.can('assign') ? `<button class="btn" @click="M.assign([id])">${I('user-check')}Reassign</button>` : ''}` : ''}
          ${l.archived && S.can('edit') ? `<button class="btn" @click="M.archive(id, false)">${I('archive-restore')}Restore</button>` : ''}
        </div>
      </div>
      <dl class="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm sm:grid-cols-3 xl:grid-cols-6">
        ${[['Counsellor', E(counsellor.name)], ['Lead source', UI.source(l.originalSource)], ['Received', U.date(l.createdAt)], ['Lead age', U.ageDays(l.createdAt) + ' days'], ['Last contacted', U.date(l.lastContactedAt)], ['Next follow-up', l.nextFollowUpAt ? U.dateTime(l.nextFollowUpAt) : '—']]
          .map(([k, v]) => `<div><dt class="text-xs text-slate-500">${k}</dt><dd class="font-medium">${v}</dd></div>`).join('')}
      </dl>
    </div>
    ${Q.isActive(l) && !l.assignedCounsellorId ? `<div class="alert mt-3">${I('user-x')}This lead is <b>unassigned</b>.</div>` : ''}
    ${Q.isActive(l) && !l.nextFollowUpAt ? `<div class="alert mt-3">${I('triangle-alert')}${l.noFollowUpReason ? 'No follow-up: ' + E(l.noFollowUpReason) : `No next follow-up set. ${edit ? '<button class="link" @click="M.next(id)">Set date or give a reason</button>' : ''}`}</div>` : ''}
    ${l.duplicateOf ? `<div class="alert mt-3">${I('copy')}Possible duplicate of <a class="link" href="#/leads/${l.duplicateOf}">${l.duplicateOf}</a></div>` : ''}`;

    const stepper = `
    <section class="card mt-3 p-4"><div class="mb-2 flex justify-between"><h2 class="h2 !mb-0">Lifecycle</h2>
      <div class="flex gap-3 text-xs text-slate-500"><span><i class="dot bg-green-500"></i>Completed</span><span><i class="dot bg-indigo-600"></i>Current</span><span><i class="dot bg-slate-300"></i>Upcoming</span><span><i class="dot bg-red-500"></i>Alternative</span></div></div>
      <ol class="flex overflow-x-auto pb-1">${LMS.STAGES.map((s, i) => {
        const state = i < l.stage || (i === l.stage && l.status === 'Admission Confirmed') ? 'done' : i === l.stage ? (alt ? 'alt' : 'current') : 'next';
        const dot = { done: 'bg-green-500 text-white', current: 'bg-indigo-600 text-white ring-4 ring-indigo-100', alt: 'bg-red-500 text-white ring-4 ring-red-100', next: 'bg-slate-200 text-slate-500' }[state];
        return `<li class="relative flex min-w-24 flex-1 flex-col items-center text-center">${i ? `<span class="absolute right-1/2 top-3.5 h-0.5 w-full ${i <= l.stage ? 'bg-green-400' : 'bg-slate-200'}"></span>` : ''}
          <button class="relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${dot}" ${edit ? `@click="M.status(id, '${s}')" title="Set status: ${s}"` : 'disabled'}>${state === 'done' ? I('check') : i + 1}</button>
          <span class="mt-1 px-1 text-xs ${state === 'current' || state === 'alt' ? 'font-semibold' : 'text-slate-500'}">${s}</span></li>`;
      }).join('')}</ol>
      ${alt ? `<p class="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><b>${E(l.status)}</b> — ${E(l.lostReason || 'no reason recorded')}${l.competitor ? ' · ' + E(l.competitor) : ''}</p>` : ''}
    </section>`;

    const summary = [['Days since enquiry', U.ageDays(l.createdAt)], ['Contact attempts', acts.filter(a => ['Call', 'WhatsApp', 'Email'].includes(a.type)).length],
      ['Successful connections', acts.filter(a => a.type === 'Call' && ['Connected', 'Interested'].includes(a.outcome)).length],
      ['Counselling sessions', tasks.filter(t => t.type === 'Counselling' && t.status === 'Completed').length],
      ['Demo sessions', tasks.filter(t => LMS.TASK_TYPES[t.type].group === 'demo' && t.status === 'Completed').length],
      ['Total follow-ups', tasks.filter(t => LMS.TASK_TYPES[t.type].group === 'follow').length],
      ['Days to admission', adm && adm.confirmedAt ? Math.max(0, Math.round((new Date(adm.confirmedAt) - new Date(l.createdAt)) / U.DAY)) : '—']];

    const timeline = list => list.length ? `<ol class="relative space-y-3 border-l border-slate-200 pl-5">${list.map(a => `<li class="relative">
      <span class="absolute -left-8 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 ring-4 ring-white">${I(ICONS[a.type] || 'circle', 'w-3.5 h-3.5')}</span>
      <div class="flex flex-wrap items-baseline gap-x-2 text-sm"><b>${E(a.type)}</b><span class="text-xs text-slate-500">${U.dateTime(a.createdAt)} · ${E(a.performedBy)}</span>${a.outcome ? UI.badge(a.outcome, 'slate') : ''}</div>
      <p class="text-sm text-slate-600">${E(a.description)}</p></li>`).join('')}</ol>` : UI.empty('No activity yet');

    const taskRow = t => `<li class="flex flex-wrap items-center gap-2 py-2.5"><span class="h-2.5 w-2.5 rounded-full" style="background:${LMS.TASK_TYPES[t.type].color}"></span>
      <div class="grow"><b class="text-sm">${E(t.type)}</b> ${UI.badge(Q.overdueTask(t) ? 'Overdue' : t.status)}
        <p class="text-xs text-slate-500">${U.dateTime(t.at)} · ${E(S.counsellor(t.counsellorId).name)}${t.description ? ' · ' + E(t.description) : ''}${t.outcome ? ' · Outcome: ' + E(t.outcome) : ''}</p></div>
      ${edit ? `<button class="btn" @click="M.task({ taskId: '${t.id}' })">${Q.openTask(t) ? 'Reschedule / outcome' : 'View / edit'}</button>
      ${Q.openTask(t) ? `<button class="btn btn-success" @click="complete('${t.id}')">Complete</button><button class="btn" @click="cancel('${t.id}')">Cancel</button>` : ''}` : ''}</li>`;
    const taskList = (list, empty) => (list.length ? `<ul class="divide-y divide-slate-100">${list.map(taskRow).join('')}</ul>` : UI.empty(empty, 'calendar'));

    const counselling = tasks.filter(t => LMS.TASK_TYPES[t.type].group === 'counselling');
    const demos = tasks.filter(t => LMS.TASK_TYPES[t.type].group === 'demo');
    const followups = tasks.filter(t => LMS.TASK_TYPES[t.type].group === 'follow');

    const panes = {
      overview: `<div class="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        ${box('Lead journey summary', `<div class="grid grid-cols-2 gap-2">${summary.map(([k, v]) => `<div class="rounded-lg bg-slate-50 p-2"><div class="text-lg font-semibold">${v}</div><div class="text-xs text-slate-500">${k}</div></div>`).join('')}</div>`)}
        ${box('Student details', dl([['Name', E(l.studentName)], ['Mobile', U.mobile(l.studentMobile)], ['Email', E(l.studentEmail)], ['City', E([l.city, l.state].filter(Boolean).join(', '))]]))}
        ${box('Parent / guardian', dl([['Name', E(l.parentName)], ['Mobile', U.mobile(l.parentMobile)], ['Email', E(l.parentEmail)]]))}
        ${box('Academic information', dl([['Current class', E(l.currentClass)], ['School', E(l.schoolName)], ['Board', E(l.board)]]))}
        ${box('Course & branch preference', dl([['Course', E(course.name)], ['Duration', course.months ? course.months + ' months' : ''], ['Mode', E(l.mode)], ['Branch', E(S.branch(l.branchId).name)], ['Session', E(S.session(l.academicSessionId).name)]]))}
        ${box('Source & campaign', dl([['Original source', UI.source(l.originalSource)], ['Latest source', E(l.latestSource)], ['Campaign', E(S.campaign(l.campaignId).name)]]))}
        ${box('Score, priority & assignment', dl([['Lead score', score + ' / 100'], ['Priority', UI.badge(l.priority)], ['Counsellor', E(counsellor.name)]]))}
        ${box('Upcoming task', open.length ? `<ul>${taskRow(open[0])}</ul>` : '<p class="text-sm text-slate-500">Nothing scheduled.</p>')}
        ${box('Counsellor remarks', `<p class="text-sm">${E(l.remarks) || '<span class="text-slate-500">No remarks.</span>'}</p>${edit ? `<div class="mt-3 flex gap-2"><input class="inp" placeholder="Add a remark" x-model="remark" @keydown.enter="addRemark()" aria-label="Add remark"><button class="btn" @click="addRemark()">Add</button></div>` : ''}`)}
        ${box('Recent activity', timeline(acts.slice(0, 5)), 'xl:col-span-3')}</div>`,
      timeline: box('Activity timeline', `${edit ? `<button class="btn btn-primary mb-4" @click="M.activity(id)">${I('plus')}Add Activity</button>` : ''}${timeline(acts)}`),
      counselling: box('Counselling sessions', `${edit ? `<button class="btn btn-primary mb-3" @click="M.task({ leadId: id, type: 'Counselling' })">${I('plus')}Schedule counselling</button>` : ''}
        ${counselling.length ? counselling.map(t => `<div class="mb-3 rounded-lg border border-slate-200 p-3">
          <div class="grid gap-3 md:grid-cols-2">${dl([['Date', U.dateTime(t.at)], ['Counsellor', E(S.counsellor(t.counsellorId).name)], ['Mode', E(t.mode)], ['Status', UI.badge(t.status)], ['Requirements', E(t.requirements)], ['Parent participation', E(t.parentParticipation)]])}
          ${dl([['Course explained', yes(t.courseExplained)], ['Fee structure shared', yes(t.feeShared)], ['Scholarship discussed', yes(t.scholarshipDiscussed)], ['Objections', E(t.objections)], ['Outcome', E(t.outcome)], ['Next action', E(t.nextAction)]])}</div>
          ${edit ? `<div class="mt-2 flex gap-2"><button class="btn" @click="M.task({ taskId: '${t.id}' })">Record details / edit</button>${Q.openTask(t) ? `<button class="btn btn-success" @click="complete('${t.id}')">Mark completed</button>` : ''}</div>` : ''}</div>`).join('') : UI.empty('No counselling yet', 'messages-square')}`),
      demo: box('Demo lectures & tests', `${edit ? `<button class="btn btn-primary mb-3" @click="M.task({ leadId: id, type: 'Demo lecture' })">${I('plus')}Schedule demo / test</button>` : ''}
        ${demos.length ? demos.map(t => `<div class="mb-3 rounded-lg border border-slate-200 p-3">
          <div class="grid gap-3 md:grid-cols-2">${dl([['Session', E(t.type)], ['Subject', E(t.subject)], ['Faculty', E(t.faculty)], ['Date and time', U.dateTime(t.at)], ['Status', UI.badge(t.status)]])}
          ${dl([['Attendance', E(t.attendance)], ['Test score', E(t.score)], ['Scholarship offered', E(t.scholarshipOffered)], ['Student feedback', E(t.feedback)]])}</div>
          ${edit ? `<div class="mt-2 flex gap-2"><button class="btn" @click="M.task({ taskId: '${t.id}' })">Record result / edit</button>${Q.openTask(t) ? `<button class="btn btn-success" @click="complete('${t.id}')">Mark attended</button>` : ''}</div>` : ''}</div>`).join('') : UI.empty('No demo or test yet', 'presentation')}`),
      followups: box('Follow-ups', `${edit ? `<button class="btn btn-primary mb-2" @click="M.task({ leadId: id })">${I('plus')}Create follow-up</button>` : ''}
        <h4 class="mt-2 text-xs font-semibold uppercase text-slate-500">Upcoming & overdue</h4>${taskList(followups.filter(Q.openTask).reverse(), 'No open follow-ups')}
        <h4 class="mt-4 text-xs font-semibold uppercase text-slate-500">Past</h4>${taskList(followups.filter(t => !Q.openTask(t)), 'No past follow-ups')}`),
      admission: box('Admission', adm ? `${dl([['Application', adm.id], ['Admission ID', adm.admissionNo || 'Generated on confirmation'], ['Programme', E(S.course(adm.courseId).name)], ['Academic session', E(S.session(adm.academicSessionId).name)], ['Branch', E(S.branch(adm.branchId).name)], ['Batch', E(adm.batch)],
          ['Course fee', U.money(adm.courseFee)], ['Scholarship / discount', `${U.money(adm.scholarshipAmount)} / ${U.money(adm.discountAmount)}`], ['Net payable', U.money(adm.netFee)], ['Registration amount', U.money(adm.registrationFee)], ['Paid', U.money(Q.paid(adm))], ['Payment status', UI.badge(Q.paymentStatus(adm))],
          ['Documents', `${Object.values(adm.documents).filter(d => d.received).length} received, ${Q.docsPending(adm).length} mandatory pending`], ['Admission status', UI.badge(adm.status)], ['Admission date', U.date(adm.confirmedAt)], ['Admission counsellor', E(S.counsellor(adm.counsellorId).name)]])}
          <a class="btn btn-primary mt-3" href="#/admissions/${adm.id}">Open admission record</a>`
        : `${UI.empty('No admission initiated – this lead is interested, not admitted.', 'graduation-cap')}${edit && S.can('admit') && !LMS.CLOSED.includes(l.status) ? `<div class="text-center"><a class="btn btn-primary" href="#/admissions/new/${id}">Initiate admission</a></div>` : ''}`),
      attribution: (() => {
        const first = l.sourceAttributions[0], last = l.sourceAttributions[l.sourceAttributions.length - 1];
        return box('Source attribution', `<div class="grid gap-4 md:grid-cols-2">${dl([['Original lead source', UI.source(l.originalSource)], ['Latest lead source', E(l.latestSource)], ['Campaign name', E(S.campaign(last.campaignId).name)], ['Ad group', E(last.adGroup)], ['Advertisement', E(last.adName)], ['Landing page URL', E(last.landingPage)], ['First touch', U.dateTime(first.touchedAt)], ['Last touch', U.dateTime(last.touchedAt)]])}
          ${dl([['UTM source', E(last.utmSource)], ['UTM medium', E(last.utmMedium)], ['UTM campaign', E(last.utmCampaign)], ['UTM content', E(last.utmContent)], ['UTM term', E(last.utmTerm)]])}</div>
          <h4 class="mt-4 mb-1 text-xs font-semibold uppercase text-slate-500">All touches (dummy marketing data)</h4>
          <ul class="text-sm">${l.sourceAttributions.map((t, i) => `<li>${i + 1}. ${E(t.source)} · ${E(S.campaign(t.campaignId).name)} · ${U.dateTime(t.touchedAt)}</li>`).join('')}</ul>`);
      })()
    };

    const html = `${header}${stepper}
      <div class="mt-3 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">${TABS.map(([k, label]) => `<button role="tab" class="tab" :class="tab === '${k}' && 'tab-on'" :aria-selected="tab === '${k}'" @click="setTab('${k}')">${label}</button>`).join('')}</div>
      <div class="mt-3">${TABS.map(([k]) => `<div x-show="tab === '${k}'" x-cloak>${panes[k]}</div>`).join('')}</div>`;

    return {
      html,
      data: {
        id, tab: query.tab || 'overview', remark: '',
        setTab(t) { this.tab = t; LMS.App.replaceQuery({ tab: t }); },
        complete(taskId) {
          A.updateTask(taskId, { status: 'Completed' });
          LMS.App.changed(); UI.toast('Marked completed – timeline updated');
          if (Q.isActive(l) && !l.nextFollowUpAt) M.next(id);
        },
        async cancel(taskId) {
          if (!(await UI.confirm('Cancel this appointment / follow-up?', { ok: 'Yes, cancel it' }))) return;
          A.updateTask(taskId, { status: 'Cancelled' }); LMS.App.changed(); UI.toast('Cancelled');
        },
        reopen() { A.reopen(id); LMS.App.changed(); UI.toast('Lead reopened'); },
        addRemark() {
          const t = this.remark.trim();
          if (!t) return UI.toast('Type a remark first', 'warning');
          l.remarks = [l.remarks, t].filter(Boolean).join(' ');
          A.log(id, 'Note', t); LMS.App.changed(); UI.toast('Remark added');
        }
      }
    };
  };
})();
