/* Screen 4: follow-up calendar (month/week/day/list) and the Counselling & Demo list. */
(function () {
  const { U, store: S, Q, A, UI, M } = LMS;
  const I = UI.icon, E = U.esc;
  const opt = list => list.map(x => [x.id, x.name]);
  const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const monday = d => U.addDays(U.startOfDay(d), -((new Date(d).getDay() + 6) % 7));

  const scopedTasks = () => {
    const ids = new Set(Q.scoped().filter(l => !l.archived).map(l => l.id));
    return S.db.tasks.filter(t => ids.has(t.leadId));
  };
  const view = t => {
    const l = S.lead(t.leadId);
    return { id: t.id, leadId: t.leadId, type: t.type, color: LMS.TASK_TYPES[t.type].color, time: U.time(t.at), when: U.dateTime(t.at), at: t.at, student: l.studentName, counsellor: S.counsellor(t.counsellorId).name,
      status: Q.overdueTask(t) ? 'Overdue' : t.status, badge: UI.badge(Q.overdueTask(t) ? 'Overdue' : t.status), open: Q.openTask(t), done: t.status === 'Completed' };
  };
  const DUE = {
    today: t => Q.openTask(t) && U.sameDay(t.at, new Date()),
    overdue: t => Q.overdueTask(t),
    upcoming: t => Q.openTask(t) && new Date(t.at) >= U.addDays(U.startOfDay(new Date()), 1),
    completedToday: t => t.status === 'Completed' && t.completedAt && U.sameDay(t.completedAt, new Date()),
    missed: t => t.status === 'No-show',
    rescheduled: t => t.status === 'Rescheduled'
  };
  const complete = id => {
    const t = A.updateTask(id, { status: 'Completed' });
    LMS.App.changed(); UI.toast('Completed – lead timeline updated');
    const l = S.lead(t.leadId);
    if (Q.isActive(l) && !l.nextFollowUpAt) M.next(l.id);
  };

  const taskTable = `<div class="overflow-x-auto"><table class="tbl"><thead><tr><th>When</th><th>Type</th><th>Student</th><th>Counsellor</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody><template x-for="t in rows" :key="t.id"><tr>
      <td class="whitespace-nowrap" x-text="t.when"></td><td class="whitespace-nowrap"><i class="dot" :style="'background:' + t.color"></i><span x-text="t.type"></span></td>
      <td><a class="link" :href="'#/leads/' + t.leadId" x-text="t.student"></a></td><td x-text="t.counsellor"></td><td x-html="t.badge"></td>
      <td class="whitespace-nowrap"><button class="btn" @click="M.task({ taskId: t.id })">View / edit</button> <button class="btn btn-success" x-show="t.open && S.can('edit')" @click="done(t.id)">Complete</button></td></tr></template></tbody></table></div>
    <div x-show="!rows.length">${UI.empty('Nothing here', 'calendar')}</div>`;

  LMS.views.calendar = (_, query) => {
    const sel = (label, key, options) => `<select class="inp w-auto" x-model="f.${key}" @change="apply()" aria-label="${label}"><option value="">All ${label}</option>${UI.options(options)}</select>`;
    const cards = [['overdue', 'Overdue', 'text-red-600'], ['today', 'Due today', 'text-indigo-700'], ['upcoming', 'Upcoming', ''], ['completedToday', 'Completed today', 'text-green-700'], ['missed', 'Missed appointments', 'text-amber-700'], ['rescheduled', 'Rescheduled', '']];
    const html = `
    <div class="page-head"><div><h1 class="h1">Follow-ups & calendar</h1><p class="sub">Click a date to create · click an event to edit · drag to reschedule</p></div>
      <button class="btn btn-primary" x-show="S.can('edit')" @click="M.task()">${I('plus')}Create follow-up</button></div>
    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">${cards.map(([k, label, tone]) => `<button class="card p-3 text-left hover:border-indigo-300" :class="f.due === '${k}' && 'ring-2 ring-indigo-500'" @click="showDue('${k}')"><div class="text-2xl font-semibold ${tone}" x-text="counts.${k}"></div><div class="text-xs text-slate-500">${label}</div></button>`).join('')}</div>
    <div class="card mt-3 flex flex-wrap items-center gap-2 p-3">
      <div class="inline-flex rounded-lg border border-slate-200 p-0.5">${['month', 'week', 'day', 'list'].map(v => `<button class="rounded-md px-3 py-1 text-sm capitalize" :class="f.view === '${v}' ? 'bg-indigo-600 text-white' : 'text-slate-600'" @click="setView('${v}')">${v}</button>`).join('')}</div>
      <div class="flex items-center gap-1" x-show="f.view !== 'list'"><button class="icon-btn" aria-label="Previous" @click="move(-1)">${I('chevron-left')}</button><button class="btn" @click="today()">Today</button><button class="icon-btn" aria-label="Next" @click="move(1)">${I('chevron-right')}</button><b class="ml-2" x-text="title"></b></div>
      <span class="grow"></span>
      ${sel('counsellors', 'counsellor', opt(S.db.counsellors))}${sel('branches', 'branch', opt(S.db.branches))}${sel('activity types', 'type', Object.keys(LMS.TASK_TYPES))}
    </div>
    <div class="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">${Object.entries(LMS.TASK_TYPES).map(([k, v]) => `<span><i class="dot" style="background:${v.color}"></i>${k}</span>`).join('')}</div>

    <div class="mt-3 grid gap-3 xl:grid-cols-[1fr_20rem]">
      <div class="card min-w-0 overflow-hidden">
        <template x-if="f.view === 'month'"><div class="overflow-x-auto"><div class="min-w-[640px]">
          <div class="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-500">${WEEK.map(d => `<div class="py-2">${d}</div>`).join('')}</div>
          <div class="grid grid-cols-7"><template x-for="d in days" :key="d.key">
            <div class="min-h-28 cursor-pointer border-b border-r border-slate-100 p-1 hover:bg-indigo-50/40" :class="!d.inMonth && 'bg-slate-50/70 text-slate-400'" @click="create(d.key)" @dragover.prevent @drop.prevent="drop(d.key)">
              <button class="rounded-full px-1.5 text-xs" :class="d.isToday && 'bg-indigo-600 text-white'" x-text="d.num" :aria-label="'Create event on ' + d.key"></button>
              <template x-for="t in d.items.slice(0, 3)" :key="t.id"><button class="ev" draggable="true" @dragstart="drag = t.id" @click.stop="M.task({ taskId: t.id })" :style="'border-color:' + t.color" :class="t.done && 'line-through opacity-60'" :title="t.type + ' · ' + t.student + ' · ' + t.status"><span x-text="t.time.replace(' ', '') + ' ' + t.student"></span></button></template>
              <button class="text-xs text-indigo-600" x-show="d.items.length > 3" @click.stop="openDay(d.key)" x-text="'+' + (d.items.length - 3) + ' more'"></button>
            </div></template></div></div></div></template>
        <template x-if="f.view === 'week'"><div class="overflow-x-auto"><div class="grid min-w-[760px] grid-cols-7"><template x-for="d in days" :key="d.key">
          <div class="min-h-96 border-r border-slate-100 p-1" @click="create(d.key)" @dragover.prevent @drop.prevent="drop(d.key)">
            <button class="mb-1 w-full rounded py-1 text-xs font-semibold" :class="d.isToday ? 'bg-indigo-600 text-white' : 'bg-slate-50'" @click.stop="openDay(d.key)" x-text="d.label"></button>
            <template x-for="t in d.items" :key="t.id"><button class="ev !whitespace-normal" draggable="true" @dragstart="drag = t.id" @click.stop="M.task({ taskId: t.id })" :style="'border-color:' + t.color" :class="t.done && 'line-through opacity-60'"><b x-text="t.time"></b><br><span x-text="t.student"></span><br><span class="text-slate-500" x-text="t.type"></span></button></template>
          </div></template></div></div></template>
        <template x-if="f.view === 'day'"><div class="divide-y divide-slate-100"><template x-for="h in hours()" :key="h.h"><div class="flex min-h-11 gap-3 px-3 py-1 hover:bg-indigo-50/40" @click="create(anchor, h.h)">
          <span class="w-16 shrink-0 text-xs text-slate-400" x-text="h.label"></span><div class="flex flex-wrap gap-1"><template x-for="t in h.items" :key="t.id"><button class="ev !w-auto" @click.stop="M.task({ taskId: t.id })" :style="'border-color:' + t.color" :class="t.done && 'line-through opacity-60'" x-text="t.time + ' · ' + t.type + ' · ' + t.student"></button></template></div></div></template></div></template>
        <template x-if="f.view === 'list'"><div class="p-3"><p class="mb-2 text-sm text-slate-500" x-show="f.due">Filtered by card · <button class="link" @click="f.due = ''; apply()">show all</button></p>${taskTable}</div></template>
      </div>
      <aside class="card h-fit p-3"><h2 class="h2 flex items-center gap-2 text-red-700">${I('alarm-clock')}Overdue follow-ups</h2>
        <ul class="max-h-[32rem] divide-y divide-slate-100 overflow-y-auto"><template x-for="t in overdue" :key="t.id"><li class="py-2">
          <a class="link text-sm font-medium" :href="'#/leads/' + t.leadId" x-text="t.student"></a><p class="text-xs text-slate-500" x-text="t.type + ' · ' + t.when + ' · ' + t.counsellor"></p>
          <div class="mt-1 flex gap-2" x-show="S.can('edit')"><button class="btn" @click="M.task({ taskId: t.id })">Reschedule</button><button class="btn btn-success" @click="done(t.id)">Complete</button></div></li></template></ul>
        <p class="py-4 text-center text-sm text-slate-500" x-show="!overdue.length">All caught up.</p>
        <button class="btn mt-2 w-full" x-show="S.can('edit')" @click="M.createOverdue()">${I('flask-conical')}Demo: create overdue follow-up</button></aside>
    </div>`;

    const data = {
      f: { view: 'month', date: '', counsellor: '', branch: '', type: '', due: '', ...query },
      counts: {}, days: [], rows: [], overdue: [], title: '', drag: '', anchor: '',
      init() { this.compute(); },
      tasks() {
        return scopedTasks().filter(t => (!this.f.counsellor || t.counsellorId === this.f.counsellor) && (!this.f.type || t.type === this.f.type) && (!this.f.branch || S.lead(t.leadId).branchId === this.f.branch));
      },
      compute() {
        const all = this.tasks();
        const d = this.f.date ? U.fromDate(this.f.date) : new Date();
        this.anchor = U.ymd(d);
        Object.keys(DUE).forEach(k => (this.counts[k] = all.filter(DUE[k]).length));
        this.overdue = all.filter(DUE.overdue).sort((a, b) => a.at.localeCompare(b.at)).map(view);
        const byDay = U.groupBy(all.filter(t => t.status !== 'Cancelled').sort((a, b) => a.at.localeCompare(b.at)), t => U.ymd(t.at));
        const cell = x => ({ key: U.ymd(x), num: x.getDate(), label: `${WEEK[(x.getDay() + 6) % 7]} ${x.getDate()} ${U.MONTHS[x.getMonth()]}`, inMonth: x.getMonth() === d.getMonth(), isToday: U.sameDay(x, new Date()), items: (byDay[U.ymd(x)] || []).map(view) });
        const v = this.f.view;
        if (v === 'month') {
          const start = monday(new Date(d.getFullYear(), d.getMonth(), 1));
          this.days = Array.from({ length: 42 }, (_, i) => cell(U.addDays(start, i)));
          this.title = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        } else if (v === 'week') {
          const start = monday(d);
          this.days = Array.from({ length: 7 }, (_, i) => cell(U.addDays(start, i)));
          this.title = `${U.date(start)} – ${U.date(U.addDays(start, 6))}`;
        } else if (v === 'day') { this.days = [cell(d)]; this.title = U.date(d); }
        const list = this.f.due ? all.filter(DUE[this.f.due]) : all.filter(t => Q.openTask(t));
        this.rows = list.sort((a, b) => a.at.localeCompare(b.at)).map(view);
      },
      apply() { LMS.App.replaceQuery(this.f); this.compute(); },
      setView(v) { this.f.view = v; this.f.due = ''; this.apply(); },
      showDue(k) { this.f.view = 'list'; this.f.due = this.f.due === k ? '' : k; this.apply(); },
      move(n) {
        const d = U.fromDate(this.anchor);
        const next = this.f.view === 'month' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : U.addDays(d, n * (this.f.view === 'week' ? 7 : 1));
        this.f.date = U.ymd(next); this.apply();
      },
      today() { this.f.date = ''; this.apply(); },
      openDay(key) { this.f.date = key; this.setView('day'); },
      hours() {
        const items = this.days[0]?.items || [];
        const from = Math.min(8, ...items.map(t => new Date(t.at).getHours())), to = Math.max(20, ...items.map(t => new Date(t.at).getHours()));
        return Array.from({ length: to - from + 1 }, (_, i) => { const h = from + i; return { h, label: `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`, items: items.filter(t => new Date(t.at).getHours() === h) }; });
      },
      create(key, hour) { if (S.can('edit')) M.task({ at: `${key}T${String(hour ?? 11).padStart(2, '0')}:00` }); },
      drop(key) {
        const t = S.task(this.drag);
        this.drag = '';
        if (!t || !S.can('edit')) return;
        if (!Q.openTask(t)) return UI.toast('Only open events can be rescheduled', 'warning');
        if (U.ymd(t.at) === key) return;
        const at = new Date(t.at), day = U.fromDate(key);
        at.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());
        A.updateTask(t.id, { at: at.toISOString() });
        LMS.App.changed(); UI.toast('Rescheduled to ' + U.date(at));
      },
      done: complete
    };
    return { html, data };
  };

  LMS.views.counselling = (_, query) => {
    const tabs = [['counselling', 'Counselling appointments'], ['demo', 'Demo lectures & tests']];
    const html = `
    <div class="page-head"><div><h1 class="h1">Counselling & demo</h1><p class="sub">Appointments, demo lectures, entrance and scholarship tests</p></div>
      <div class="flex gap-2" x-show="S.can('edit')"><button class="btn" @click="M.task({ type: 'Demo lecture' })">${I('presentation')}Schedule demo / test</button><button class="btn btn-primary" @click="M.task({ type: 'Counselling' })">${I('plus')}New counselling appointment</button></div></div>
    <div class="flex gap-1 border-b border-slate-200">${tabs.map(([k, label]) => `<button class="tab" :class="f.tab === '${k}' && 'tab-on'" @click="f.tab = '${k}'; f.status = ''; apply()">${label}</button>`).join('')}</div>
    <div class="card mt-3 p-3"><div class="mb-3 flex flex-wrap gap-2">
      <select class="inp w-auto" x-model="f.status" @change="apply()" aria-label="Status"><option value="">All statuses</option>${UI.options(LMS.TASK_STATUS)}</select>
      <select class="inp w-auto" x-model="f.counsellor" @change="apply()" aria-label="Counsellor"><option value="">All counsellors</option>${UI.options(opt(S.db.counsellors))}</select>
      <select class="inp w-auto" x-model="f.due" @change="apply()" aria-label="When"><option value="">Any time</option><option value="today">Today</option><option value="upcoming">Upcoming</option><option value="overdue">Overdue</option></select>
      <span class="self-center text-sm text-slate-500" x-text="rows.length + ' records'"></span></div>${taskTable}</div>`;
    const data = {
      f: { tab: 'counselling', status: '', counsellor: '', due: '', ...query }, rows: [],
      init() { this.compute(); },
      compute() {
        this.rows = scopedTasks().filter(t => LMS.TASK_TYPES[t.type].group === this.f.tab && (!this.f.status || t.status === this.f.status) && (!this.f.counsellor || t.counsellorId === this.f.counsellor) && (!this.f.due || DUE[this.f.due](t)))
          .sort((a, b) => (Q.openTask(b) - Q.openTask(a)) || (Q.openTask(a) ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at))).map(view);
      },
      apply() { LMS.App.replaceQuery(this.f); this.compute(); },
      done: complete
    };
    return { html, data };
  };
})();
