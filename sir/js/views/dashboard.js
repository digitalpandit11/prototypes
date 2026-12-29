/* Screen 1: management dashboard. */
(function () {
  const { U, store: S, Q, UI, M } = LMS;
  const I = UI.icon;
  const PALETTE = ['#4f46e5', '#0891b2', '#16a34a', '#d97706', '#9333ea', '#db2777'];
  const RANGES = [['', 'All time'], ['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['custom', 'Custom range']];
  LMS.RANGES = RANGES;
  const opt = list => list.map(x => [x.id, x.name]);
  const qs = o => { const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v)); return p.toString() ? '?' + p : ''; };

  LMS.views.dashboard = (_, query) => {
    const F = (label, key, options, blank) => `<div><label class="lbl" for="d_${key}">${label}</label><select id="d_${key}" class="inp" x-model="f.${key}" @change="apply()">${blank ? `<option value="">${blank}</option>` : ''}${UI.options(options)}</select></div>`;
    const html = `
    <div class="page-head"><div><h1 class="h1">Management dashboard</h1><p class="sub">${U.date(new Date())} · arrows compare activity with the previous period (last 30 days unless a range is chosen)</p></div>
      <div class="flex gap-2"><button class="btn" @click="M.simulate()">${I('radio')}Simulate incoming lead</button><button class="btn btn-primary" @click="M.leadForm()" x-show="S.can('edit')">${I('plus')}Add lead</button></div></div>

    <div class="card mb-4 grid gap-3 p-4 sm:grid-cols-3 xl:grid-cols-6">
      ${F('Date range', 'range', RANGES.slice(1), 'All time')}
      ${F('Branch', 'branch', opt(S.db.branches), 'All in view')}
      ${F('Course', 'course', opt(S.db.courses), 'All courses')}
      ${F('Lead source', 'source', S.db.sources.map(s => s.name), 'All sources')}
      ${F('Counsellor', 'counsellor', opt(S.db.counsellors), 'All counsellors')}
      <div><span class="lbl">Academic session</span><p class="inp bg-slate-50" title="Change from the top bar">${S.prefs.sessionId ? U.esc(S.session(S.prefs.sessionId).name) : 'All sessions'}</p></div>
      <template x-if="f.range === 'custom'"><div class="col-span-full flex flex-wrap items-end gap-3">
        <div><label class="lbl">From</label><input type="date" class="inp" x-model="f.from" @change="apply()"></div>
        <div><label class="lbl">To</label><input type="date" class="inp" x-model="f.to" @change="apply()"></div></div></template>
    </div>

    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <template x-for="k in kpis" :key="k.label">
        <a :href="k.href" class="card group p-3.5 transition hover:border-indigo-300 hover:shadow-md">
          <div class="flex items-center justify-between text-slate-500"><span class="text-xs font-medium" x-text="k.label"></span><span class="text-indigo-500" x-html="k.icon"></span></div>
          <div class="mt-1 text-xl font-semibold tabular-nums" :class="k.tone" x-text="k.value"></div>
          <div class="mt-0.5 h-4 text-xs" :class="k.deltaTone" x-text="k.delta"></div>
        </a>
      </template>
    </div>

    <div class="mt-4 grid gap-4 xl:grid-cols-3">
      <section class="card p-4 xl:col-span-2"><h2 class="h2">Today's action centre</h2>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <template x-for="a in actions" :key="a.label"><a :href="a.href" class="flex items-center gap-3 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
            <span class="rounded-lg p-2" :class="a.tone" x-html="a.icon"></span><span><span class="block text-xl font-semibold" x-text="a.count"></span><span class="text-xs text-slate-500" x-text="a.label"></span></span></a></template>
        </div>
      </section>
      <section class="card p-4"><h2 class="h2">Lead priority</h2>
        <div class="grid grid-cols-3 gap-2 text-center">
          <template x-for="p in priorities" :key="p.name"><a :href="p.href" class="rounded-lg p-3" :class="p.tone"><span class="block text-2xl font-semibold" x-text="p.count"></span><span class="text-xs font-medium" x-text="p.name"></span></a></template>
        </div>
        <p class="mt-3 text-xs text-slate-500">Priority is tracked separately from lifecycle status.</p>
      </section>

      <section class="card p-4"><h2 class="h2">Lead-to-admission funnel</h2>
        <ul class="space-y-1.5"><template x-for="s in funnel" :key="s.label"><li><a :href="s.href" class="block rounded hover:bg-slate-50" :title="s.label + ': ' + s.count">
          <div class="flex justify-between text-xs"><span x-text="s.label"></span><span class="tabular-nums"><b x-text="s.count"></b> · <span x-text="s.pct"></span></span></div>
          <div class="mt-0.5 h-2.5 rounded-full bg-slate-100"><div class="h-2.5 rounded-full bg-indigo-500" :style="'width:' + s.width + '%'"></div></div></a></li></template></ul>
        <p class="mt-2 text-xs text-slate-500">% is of total leads.</p></section>
      <section class="card p-4 xl:col-span-2"><h2 class="h2">Lead source performance</h2><div class="h-72"><canvas x-ref="sources" aria-label="Leads and admissions by source"></canvas></div></section>
      <section class="card p-4 xl:col-span-2"><h2 class="h2">Monthly leads vs admissions</h2><div class="h-64"><canvas x-ref="trend" aria-label="Monthly trend"></canvas></div></section>
      <section class="card p-4"><h2 class="h2">Course-wise leads</h2><div class="h-64"><canvas x-ref="course" aria-label="Leads by course"></canvas></div></section>
    </div>

    <section class="card mt-4 p-4"><h2 class="h2">Counsellor performance</h2><div class="overflow-x-auto"><table class="tbl">
      <thead><tr><th>Counsellor</th><th>Assigned</th><th>Contacted</th><th>Qualified</th><th>Counselled</th><th>Admissions</th><th>Conversion</th><th>Overdue</th></tr></thead>
      <tbody><template x-for="c in counsellors" :key="c.id"><tr class="cursor-pointer" tabindex="0" @click="location.hash = c.href" @keydown.enter="location.hash = c.href">
        <td class="font-medium" x-text="c.name"></td><td x-text="c.total"></td><td x-text="c.contacted"></td><td x-text="c.qualified"></td><td x-text="c.counsDone"></td><td x-text="c.confirmed"></td><td x-text="U.pct(c.conversion)"></td><td :class="c.overdue && 'text-red-600 font-semibold'" x-text="c.overdue"></td></tr></template></tbody></table></div>
      <div x-show="!counsellors.length">${UI.empty('No leads match these filters')}</div></section>`;

    const data = {
      f: { range: '', from: '', to: '', branch: '', course: '', source: '', counsellor: '', ...query },
      kpis: [], funnel: [], actions: [], priorities: [], counsellors: [],
      init() { this.compute(); this.$nextTick(() => this.draw()); },
      apply() { LMS.App.replaceQuery(this.f); this.compute(); this.$nextTick(() => this.draw()); },
      link(path, extra) { const { range, from, to, branch, course, source, counsellor } = this.f; return '#' + path + qs({ range, from, to, branch, course, source, counsellor, ...extra }); },
      compute() {
        const leads = Q.leads(this.f);
        const m = Q.metrics(leads);
        /* Trend: activity in the selected range (else last 30 days) against the preceding period of equal length. */
        let [from, to] = Q.range(this.f);
        if (!from || !to) { to = U.addDays(U.startOfDay(new Date()), 1); from = U.addDays(to, -30); }
        const everyone = Q.leads({ ...this.f, range: '', from: '', to: '' });
        const cur = Q.activityIn(everyone, from, to), prev = Q.activityIn(everyone, new Date(from - Math.max(U.DAY, to - from)), from);
        const compare = key => {
          if (!prev[key]) return ['', ''];
          const d = (cur[key] - prev[key]) / prev[key] * 100;
          return [`${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}% vs previous`, d >= 0 ? 'text-green-600' : 'text-red-600'];
        };
        const card = (label, value, icon, href, cmp, tone = '') => { const [delta, deltaTone] = cmp ? compare(cmp) : ['', '']; return { label, value, icon: I(icon), href, delta, deltaTone, tone }; };
        const seg = s => this.link('/leads', { seg: s });
        const adm = tab => this.link('/admissions', { tab });
        this.kpis = [
          card('Total leads', U.num(m.total), 'users', this.link('/leads'), 'total'),
          card('New leads today', U.num(m.newToday), 'sparkles', seg('newtoday')),
          card('Leads contacted', U.num(m.contacted), 'phone-call', seg('contacted'), 'contacted'),
          card('Qualified leads', U.num(m.qualified), 'badge-check', seg('qualified'), 'qualified'),
          card('Counselling scheduled', U.num(m.counsSched), 'calendar-clock', seg('couns_sched')),
          card('Counselling completed', U.num(m.counsDone), 'messages-square', seg('couns_done'), 'counsDone'),
          card('Hot leads', U.num(m.hot), 'flame', seg('hot')),
          card('Overdue follow-ups', U.num(m.overdue), 'alarm-clock', seg('overdue'), null, m.overdue ? 'text-red-600' : ''),
          card('Admissions initiated', U.num(m.initiated), 'file-pen', adm('all'), 'initiated'),
          card('Admissions confirmed', U.num(m.confirmed), 'graduation-cap', adm('confirmed'), 'confirmed', 'text-green-700'),
          card('Lead → admission', U.pct(m.conversion), 'percent', this.link('/reports', { tab: 'source' })),
          card('Admission revenue', U.money(m.revenue), 'indian-rupee', this.link('/reports', { tab: 'revenue' }), 'revenue'),
          card('Fees collected', U.money(m.collected), 'wallet', this.link('/reports', { tab: 'revenue' }), 'collected'),
          card('Outstanding fees', U.money(m.outstanding), 'hourglass', adm('partial'), null, 'text-amber-700'),
          card('Avg. response time', Q.duration(m.responseHrs), 'timer', this.link('/reports', { tab: 'counsellor' }))
        ];
        const step = (label, count, href) => ({ label, count, href, pct: U.pct(U.percent(count, m.total) ?? 0), width: m.total ? Math.max(count ? 2 : 0, count / m.total * 100) : 0 });
        this.funnel = [step('Total leads', m.total, this.link('/leads')), step('Contacted', m.contacted, seg('contacted')), step('Qualified', m.qualified, seg('qualified')),
          step('Counselling completed', m.counsDone, seg('couns_done')), step('Demo / test attended', m.demoDone, seg('demo_done')), step('Interested prospects', m.interested, seg('interested')),
          step('Admission initiated', leads.filter(l => S.admissionFor(l.id)).length, seg('initiated')), step('Admission confirmed', m.confirmed, seg('confirmed'))];

        const ids = new Set(leads.map(l => l.id));
        const tasks = S.db.tasks.filter(t => ids.has(t.leadId));
        const todays = g => tasks.filter(t => Q.openTask(t) && LMS.TASK_TYPES[t.type].group === g && U.sameDay(t.at, new Date())).length;
        const act = (label, count, icon, href, tone) => ({ label, count, icon: I(icon, 'w-5 h-5'), href, tone });
        this.actions = [
          act('Follow-ups due today', todays('follow'), 'phone', '#/calendar?view=list&due=today', 'bg-indigo-50 text-indigo-600'),
          act('Overdue follow-ups', m.overdue, 'alarm-clock', '#/calendar?view=list&due=overdue', 'bg-red-50 text-red-600'),
          act('Counselling today', todays('counselling'), 'messages-square', '#/counselling?tab=counselling&due=today', 'bg-cyan-50 text-cyan-700'),
          act('Demo lectures / tests today', todays('demo'), 'presentation', '#/counselling?tab=demo&due=today', 'bg-purple-50 text-purple-600'),
          act('Pending admission payments', Q.admissionsFor(leads).filter(Q.ADMISSION_TABS[3][2]).length, 'wallet', adm('payment'), 'bg-amber-50 text-amber-700'),
          act('New unassigned leads', leads.filter(l => !l.assignedCounsellorId && l.status === 'New Lead').length, 'user-plus', seg('newunassigned'), 'bg-green-50 text-green-700')
        ];
        this.priorities = [['Hot', 'bg-red-50 text-red-700'], ['Warm', 'bg-amber-50 text-amber-700'], ['Cold', 'bg-blue-50 text-blue-700']]
          .map(([name, tone]) => ({ name, tone, count: leads.filter(l => l.priority === name).length, href: this.link('/leads', { priority: name }) }));
        this.counsellors = Q.byCounsellor(leads).sort((a, b) => b.confirmed - a.confirmed || b.total - a.total).map(c => ({ ...c, href: this.link('/leads', { counsellor: c.id }) }));
      },
      draw() {
        const leads = Q.leads(this.f);
        const go = fn => ({ onClick: (e, els) => { if (els.length) location.hash = fn(els[0]).slice(1); } });
        const src = Q.bySource(leads);
        UI.chart(this.$refs.sources, {
          type: 'bar', data: { labels: src.map(r => r.name), datasets: [{ label: 'Leads', data: src.map(r => r.total), backgroundColor: '#a5b4fc' }, { label: 'Confirmed admissions', data: src.map(r => r.confirmed), backgroundColor: '#16a34a' }] },
          options: go(e => this.link('/leads', { source: src[e.index].name, seg: e.datasetIndex ? 'confirmed' : '' }))
        });
        const months = Q.monthly(leads);
        UI.chart(this.$refs.trend, {
          type: 'line', data: { labels: months.map(x => x.label), datasets: [{ label: 'Leads', data: months.map(x => x.leads), borderColor: '#4f46e5', tension: 0.3 }, { label: 'Admissions', data: months.map(x => x.admissions), borderColor: '#16a34a', tension: 0.3 }] },
          options: { interaction: { mode: 'index', intersect: false }, ...go(() => this.link('/reports', { tab: 'revenue' })) }
        });
        const counts = LMS.CATEGORIES.map(c => leads.filter(l => S.course(l.interestedCourseId).category === c).length);
        UI.chart(this.$refs.course, {
          type: 'doughnut', data: { labels: LMS.CATEGORIES, datasets: [{ data: counts, backgroundColor: PALETTE }] },
          options: { plugins: { legend: { position: 'right' } }, ...go(e => this.link('/leads', { category: LMS.CATEGORIES[e.index] })) }
        });
      }
    };
    return { html, data };
  };
})();
