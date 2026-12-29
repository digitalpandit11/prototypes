/* Screen 2: lead listing with filters, sorting, pagination, bulk actions, export. */
(function () {
  const { U, store: S, Q, UI, M } = LMS;
  const I = UI.icon;
  const opt = list => list.map(x => [x.id, x.name]);

  /* key, header, sort value, cell HTML, CSV value, shown by default */
  const COLUMNS = [
    ['id', 'Lead ID', l => l.id, (l, q) => UI.highlight(l.id, q), l => l.id, true],
    ['name', 'Student', l => l.studentName, (l, q) => `<a class="link font-medium" href="#/leads/${l.id}">${UI.highlight(l.studentName, q)}</a>`, l => l.studentName, true],
    ['mobile', 'Student mobile', l => l.studentMobile, l => U.mobile(l.studentMobile), l => l.studentMobile, true],
    ['parent', 'Parent', l => l.parentName, (l, q) => `${UI.highlight(l.parentName || '—', q)}<div class="text-xs text-slate-500">${U.mobile(l.parentMobile)}</div>`, l => `${l.parentName} ${l.parentMobile}`, false],
    ['course', 'Course', l => S.course(l.interestedCourseId).name, l => `<span class="block min-w-40 whitespace-normal">${U.esc(S.course(l.interestedCourseId).name)}</span>`, l => S.course(l.interestedCourseId).name, true],
    ['cls', 'Class', l => l.currentClass, l => U.esc(l.currentClass || '—'), l => l.currentClass, false],
    ['source', 'Source', l => l.originalSource, l => UI.source(l.originalSource), l => l.originalSource, true],
    ['campaign', 'Campaign', l => S.campaign(l.campaignId).name, l => U.esc(S.campaign(l.campaignId).name), l => S.campaign(l.campaignId).name, false],
    ['branch', 'Branch', l => S.branch(l.branchId).name, l => U.esc(S.branch(l.branchId).name), l => S.branch(l.branchId).name, false],
    ['counsellor', 'Counsellor', l => S.counsellor(l.assignedCounsellorId).name, l => (l.assignedCounsellorId ? U.esc(S.counsellor(l.assignedCounsellorId).name) : UI.badge('Unassigned', 'amber')), l => S.counsellor(l.assignedCounsellorId).name, true],
    ['status', 'Status', l => l.stage, l => UI.badge(l.status), l => l.status, true],
    ['priority', 'Priority', l => LMS.PRIORITIES.indexOf(l.priority), l => UI.badge(l.priority), l => l.priority, true],
    ['received', 'Received', l => l.createdAt, l => U.date(l.createdAt), l => U.date(l.createdAt), true],
    ['contacted', 'Last contacted', l => l.lastContactedAt, l => U.date(l.lastContactedAt), l => U.date(l.lastContactedAt), false],
    ['next', 'Next follow-up', l => l.nextFollowUpAt, l => (l.nextFollowUpAt ? `<span class="${new Date(l.nextFollowUpAt) < new Date() ? 'font-semibold text-red-600' : ''}">${U.dateTime(l.nextFollowUpAt)}</span>` : '<span class="text-slate-400">—</span>'), l => U.dateTime(l.nextFollowUpAt), true],
    ['age', 'Age', l => -new Date(l.createdAt), l => U.ageDays(l.createdAt) + ' d', l => U.ageDays(l.createdAt), true]
  ];
  const FILTERS = ['q', 'source', 'campaign', 'course', 'category', 'cls', 'branch', 'counsellor', 'status', 'priority', 'range', 'from', 'to', 'ffrom', 'fto', 'seg', 'age', 'archived'];

  LMS.views.leads = (_, query) => {
    const sel = (label, key, options, blank = 'All') => `<div><label class="lbl" for="l_${key}">${label}</label><select id="l_${key}" class="inp" x-model="f.${key}" @change="apply()"><option value="">${blank}</option>${UI.options(options)}</select></div>`;
    const date = (label, key) => `<div><label class="lbl" for="l_${key}">${label}</label><input id="l_${key}" type="date" class="inp" x-model="f.${key}" @change="apply()"></div>`;
    const html = `
    <div class="page-head"><div><h1 class="h1">All leads</h1><p class="sub"><span x-text="total"></span> leads match</p></div>
      <div class="flex flex-wrap gap-2">
        <button class="btn" @click="M.simulate()">${I('radio')}Simulate incoming lead</button>
        <button class="btn" @click="exportCsv()">${I('download')}Export CSV</button>
        <button class="btn btn-primary" x-show="S.can('edit')" @click="M.leadForm()">${I('plus')}Add new lead</button></div></div>

    <div class="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">Demo integrations (not connected):
      ${[['Meta Ads', 'Meta'], ['Google Search Ads', 'Google Ads'], ['LinkedIn Ads', 'LinkedIn'], ['Website Enquiry Form', 'Website'], ['Email Enquiry', 'Email'], ['Justdial', 'Justdial']]
        .map(([src, label]) => `<button class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 hover:border-indigo-300" title="Simulate a ${label} enquiry" @click="M.receive('${src}')"><span class="h-1.5 w-1.5 rounded-full bg-amber-400"></span>${label} · demo</button>`).join('')}</div>

    <div class="card p-3">
      <div class="flex flex-wrap items-center gap-2">
        <div class="relative min-w-60 grow"><span class="absolute left-2.5 top-2.5 text-slate-400">${I('search')}</span><input type="search" class="inp pl-8" placeholder="Search student, parent, mobile or lead ID" x-model="f.q" @input.debounce.250ms="apply()" aria-label="Search leads"></div>
        <button class="btn" @click="showFilters = !showFilters" :aria-expanded="showFilters">${I('sliders-horizontal')}Filters <span class="rounded-full bg-indigo-600 px-1.5 text-xs text-white" x-show="activeFilters()" x-text="activeFilters()"></span></button>
        <button class="btn" @click="clear()">${I('filter-x')}Clear Filters</button>
        <div class="relative" x-data="{ open: false }"><button class="btn" @click="open = !open" :aria-expanded="open">${I('columns-3')}Columns</button>
          <div class="menu right-0 w-52" x-show="open" x-cloak @click.outside="open = false">${COLUMNS.map(([k, h]) => `<label class="flex items-center gap-2 px-3 py-1 text-sm"><input type="checkbox" class="chk" :checked="cols.includes('${k}')" @change="toggleCol('${k}')">${h}</label>`).join('')}</div></div>
      </div>
      <div class="mt-2 flex flex-wrap gap-2" x-show="chips().length"><template x-for="c in chips()" :key="c.key"><button class="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs text-indigo-700" @click="f[c.key] = ''; apply()" :title="'Remove filter'"><span x-text="c.label"></span>${I('x', 'w-3 h-3')}</button></template></div>
      <div class="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3 xl:grid-cols-6" x-show="showFilters" x-cloak>
        ${sel('Lead source', 'source', S.db.sources.map(s => s.name))}
        ${sel('Campaign', 'campaign', opt(S.db.campaigns))}
        ${sel('Course', 'course', opt(S.db.courses))}
        ${sel('Current class', 'cls', ['Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Class 12 Passed'])}
        ${sel('Branch', 'branch', opt(S.db.branches))}
        ${sel('Counsellor', 'counsellor', [['none', 'Unassigned'], ...opt(S.db.counsellors)])}
        ${sel('Lead status', 'status', LMS.STAGES.concat(LMS.OUTCOMES, S.db.customOutcomes))}
        ${sel('Priority', 'priority', LMS.PRIORITIES)}
        ${sel('Quick segment', 'seg', Object.entries(Q.SEGMENTS).map(([k, v]) => [k, v[0]]), 'None')}
        ${sel('Date received', 'range', LMS.RANGES.slice(1), 'All time')}
        <template x-if="f.range === 'custom'"><div class="col-span-2 flex gap-2">${date('Received from', 'from')}${date('Received to', 'to')}</div></template>
        ${date('Next follow-up from', 'ffrom')}${date('Next follow-up to', 'fto')}
        <div class="flex flex-col justify-end gap-1 text-sm">
          <label class="flex items-center gap-2"><input type="checkbox" class="chk" :checked="f.seg === 'overdue'" @change="f.seg = $el.checked ? 'overdue' : ''; apply()">Overdue follow-ups</label>
          <label class="flex items-center gap-2"><input type="checkbox" class="chk" :checked="f.seg === 'unassigned'" @change="f.seg = $el.checked ? 'unassigned' : ''; apply()">Unassigned leads</label>
          <label class="flex items-center gap-2"><input type="checkbox" class="chk" :checked="f.seg === 'duplicate'" @change="f.seg = $el.checked ? 'duplicate' : ''; apply()">Duplicate leads</label>
          <label class="flex items-center gap-2"><input type="checkbox" class="chk" :checked="f.archived === '1'" @change="f.archived = $el.checked ? '1' : ''; apply()">Show archived</label>
        </div>
      </div>
    </div>

    <div class="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm" x-show="selected.length" x-cloak>
      <b><span x-text="selected.length"></span> selected</b>
      <button class="link" x-show="selected.length < total" @click="selectAll()">Select all <span x-text="total"></span></button>
      <span class="grow"></span>
      <button class="btn" x-show="S.can('assign')" @click="M.assign([...selected])">${I('user-check')}Assign</button>
      <button class="btn" x-show="S.can('edit')" @click="M.bulk([...selected], 'status')">${I('refresh-cw')}Update status</button>
      <button class="btn" x-show="S.can('edit')" @click="M.bulk([...selected], 'priority')">${I('flag')}Update priority</button>
      <button class="btn" @click="exportCsv(true)">${I('download')}Export selected</button>
      <button class="link" @click="selected = []">Cancel</button>
    </div>

    <div class="card mt-3 overflow-hidden">
      <div class="min-h-72 overflow-x-auto"><table class="tbl tbl-dense">
        <thead><tr><th class="w-8"><input type="checkbox" class="chk" aria-label="Select page" :checked="pageSelected()" @change="togglePage($el.checked)"></th>
          <template x-for="c in visible()" :key="c.key"><th :aria-sort="sort === c.key ? (dir === 1 ? 'ascending' : 'descending') : 'none'"><button class="inline-flex items-center gap-1 whitespace-nowrap font-semibold" @click="sortBy(c.key)"><span x-text="c.label"></span><span x-text="sort === c.key ? (dir === 1 ? '↑' : '↓') : ''"></span></button></th></template>
          <th>Actions</th></tr></thead>
        <tbody><template x-for="r in rows" :key="r.id + cols.join()">
          <tr class="cursor-pointer" @click="if (!$event.target.closest('a,button,input,.menu')) location.hash = '#/leads/' + r.id">
            <td><input type="checkbox" class="chk" :value="r.id" x-model="selected" :aria-label="'Select ' + r.id"></td>
            <template x-for="c in r.cells" :key="c.key"><td x-html="c.html" class="whitespace-nowrap"></td></template>
            <td><div class="relative" x-data="{ open: false, up: false }">
              <button class="icon-btn" :aria-label="'Actions for ' + r.id" @click="up = $el.getBoundingClientRect().bottom > innerHeight - 260; open = !open">${I('ellipsis')}</button>
              <div class="menu right-0 w-48" :class="up && 'bottom-full'" x-show="open" x-cloak @click.outside="open = false" @click="open = false">
                <a class="menu-item" :href="'#/leads/' + r.id">${I('eye')}Open profile</a>
                <button class="menu-item" x-show="S.can('edit') && !r.archived" @click="M.leadForm({ leadId: r.id })">${I('pencil')}Edit</button>
                <button class="menu-item" x-show="S.can('edit') && !r.archived" @click="M.activity(r.id, 'Call')">${I('phone')}Log call</button>
                <button class="menu-item" x-show="S.can('edit') && !r.archived" @click="M.task({ leadId: r.id })">${I('calendar-plus')}Schedule follow-up</button>
                <button class="menu-item" x-show="S.can('edit') && !r.archived" @click="M.status(r.id)">${I('refresh-cw')}Change status</button>
                <button class="menu-item" x-show="S.can('assign') && !r.archived" @click="M.assign([r.id])">${I('user-check')}Reassign</button>
                <button class="menu-item text-red-600" x-show="S.can('edit') && !r.archived" @click="M.archive(r.id)">${I('archive')}Archive</button>
                <button class="menu-item" x-show="S.can('edit') && r.archived" @click="M.archive(r.id, false)">${I('archive-restore')}Restore</button>
              </div></div></td></tr></template></tbody></table>
        <div x-show="!total">${UI.empty('No leads match. Try clearing the filters.', 'search-x')}</div></div>
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-3 py-2 text-sm">
        <span x-text="total ? ((page - 1) * size + 1) + '–' + Math.min(page * size, total) + ' of ' + total : '0 results'"></span>
        <div class="flex items-center gap-2"><label class="text-slate-500">Rows <select class="inp inline-block w-auto py-1" x-model.number="size" @change="page = 1; compute()">${UI.options([10, 25, 50, 100].map(n => [n, n]))}</select></label>
          <button class="btn" :disabled="page <= 1" @click="page--; compute()">${I('chevron-left')}Prev</button><span x-text="page + ' / ' + pages()"></span>
          <button class="btn" :disabled="page >= pages()" @click="page++; compute()">Next${I('chevron-right')}</button></div></div>
    </div>`;

    const saved = S.prefs.columns;
    const data = {
      f: { ...Object.fromEntries(FILTERS.map(k => [k, ''])), ...query },
      cols: saved || COLUMNS.filter(c => c[5]).map(c => c[0]),
      sort: query.sort || 'received', dir: query.dir ? +query.dir : -1, page: +query.page || 1, size: +query.size || 10,
      showFilters: false, selected: [], rows: [], total: 0, all: [],
      init() { this.compute(); },
      visible() { return COLUMNS.filter(c => this.cols.includes(c[0])).map(c => ({ key: c[0], label: c[1] })); },
      compute() {
        const col = COLUMNS.find(c => c[0] === this.sort) || COLUMNS[0];
        const list = Q.leads(this.f).sort((a, b) => {
          const x = col[2](a) ?? '', y = col[2](b) ?? '';
          return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * this.dir;
        });
        this.all = list.map(l => l.id);
        this.total = list.length;
        this.page = Math.min(Math.max(1, this.page), this.pages());
        const q = this.f.q.trim();
        const visible = COLUMNS.filter(c => this.cols.includes(c[0]));
        this.rows = list.slice((this.page - 1) * this.size, this.page * this.size).map(l => ({ id: l.id, archived: l.archived, cells: visible.map(c => ({ key: c[0], html: c[3](l, q) })) }));
        LMS.App.replaceQuery({ ...this.f, sort: this.sort === 'received' ? '' : this.sort, dir: this.dir === -1 ? '' : this.dir, page: this.page > 1 ? this.page : '', size: this.size === 10 ? '' : this.size });
      },
      apply() { this.page = 1; this.selected = []; this.compute(); },
      clear() { FILTERS.forEach(k => (this.f[k] = '')); this.apply(); },
      pages() { return Math.max(1, Math.ceil(this.total / this.size)); },
      sortBy(key) { this.dir = this.sort === key ? -this.dir : 1; this.sort = key; this.compute(); },
      toggleCol(key) { this.cols = this.cols.includes(key) ? this.cols.filter(k => k !== key) : [...this.cols, key]; S.prefs.columns = [...this.cols]; S.savePrefs(); this.compute(); },
      pageSelected() { return this.rows.length > 0 && this.rows.every(r => this.selected.includes(r.id)); },
      togglePage(on) { const ids = this.rows.map(r => r.id); this.selected = on ? [...new Set([...this.selected, ...ids])] : this.selected.filter(id => !ids.includes(id)); },
      selectAll() { this.selected = [...this.all]; },
      activeFilters() { return this.chips().length; },
      chips() {
        const label = {
          source: v => v, campaign: v => S.campaign(v).name, course: v => S.course(v).name, category: v => v, cls: v => v, branch: v => S.branch(v).name,
          counsellor: v => (v === 'none' ? 'Unassigned' : S.counsellor(v).name), status: v => v, priority: v => 'Priority: ' + v, seg: v => Q.SEGMENTS[v]?.[0],
          range: v => 'Received: ' + (LMS.RANGES.find(r => r[0] === v) || [, v])[1], ffrom: v => 'Follow-up from ' + v, fto: v => 'Follow-up to ' + v, age: v => 'Age ' + v.replace('-100000', '+') + ' days', archived: () => 'Archived'
        };
        return Object.keys(label).filter(k => this.f[k]).map(k => ({ key: k, label: label[k](this.f[k]) || this.f[k] }));
      },
      exportCsv(onlySelected) {
        const ids = onlySelected ? this.selected : this.all;
        const rows = ids.map(id => S.lead(id));
        UI.download('leads.csv', [[...COLUMNS.map(c => c[1])], ...rows.map(l => COLUMNS.map(c => c[4](l)))]);
      }
    };
    return { html, data };
  };

  /* /leads/new opens the list with the form on top. */
  LMS.views.leadNew = () => { const v = LMS.views.leads({}, {}); const init = v.data.init; v.data.init = function () { init.call(this); setTimeout(() => M.leadForm()); }; return v; };
})();
