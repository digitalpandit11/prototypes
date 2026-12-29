/* Screen 6: seven reports sharing one filter bar. Exports reflect the filters on screen. */
(function () {
  const { U, store: S, Q, UI } = LMS;
  const I = UI.icon, E = U.esc;
  const opt = list => list.map(x => [x.id, x.name]);
  const N = U.num, P = U.pct, R = U.money;
  const X = v => (v == null ? 'N/A' : v.toFixed(1) + '×');

  /* column = [header, key or fn, formatter] */
  const REPORTS = {
    source: { title: 'Source performance', csv: 'source-performance.csv', rows: Q.bySource, link: r => ({ source: r.name }), cols: [
      ['Lead source', 'name'], ['Total leads', 'total', N], ['Contacted', 'contacted', N], ['Qualified', 'qualified', N], ['Counselled', 'counsDone', N], ['Adm. initiated', 'initiated', N], ['Adm. confirmed', 'confirmed', N], ['Conversion', 'conversion', P],
      ['Ad spend', 'spend', R], ['Cost / lead', 'cpl', R], ['Cost / qualified', 'cpql', R], ['Cost / admission', 'cpa', R], ['Admission revenue', 'revenue', R], ['ROAS', 'roas', X]],
      chart: rows => ({ labels: rows.map(r => r.name), datasets: [['Leads', 'total', '#a5b4fc'], ['Confirmed', 'confirmed', '#16a34a']] }) },
    campaign: { title: 'Campaign performance', csv: 'campaign-performance.csv', rows: Q.byCampaign, link: r => ({ campaign: r.id }), cols: [
      ['Campaign', 'name'], ['Source', 'source'], ['Leads', 'total', N], ['Qualified', 'qualified', N], ['Hot', 'hot', N], ['Counselled', 'counsDone', N], ['Admissions', 'confirmed', N], ['Ad spend', 'spend', R], ['Cost / lead', 'cpl', R], ['Cost / admission', 'cpa', R], ['Conversion', 'conversion', P]],
      chart: rows => ({ labels: rows.map(r => r.name), datasets: [['Leads', 'total', '#a5b4fc'], ['Admissions', 'confirmed', '#16a34a']] }) },
    counsellor: { title: 'Counsellor performance', csv: 'counsellor-performance.csv', rows: Q.byCounsellor, link: r => ({ counsellor: r.id }), cols: [
      ['Counsellor', 'name'], ['Branch', 'branch'], ['Assigned', 'total', N], ['Contact rate', 'contactRate', P], ['Avg. response', 'responseHrs', Q.duration], ['Qualified', 'qualified', N], ['Counselled', 'counsDone', N], ['Demo completed', 'demoCompleted', N], ['Admissions', 'confirmed', N], ['Conversion', 'conversion', P], ['Overdue', 'overdue', N]],
      chart: rows => ({ labels: rows.map(r => r.name), datasets: [['Conversion %', 'conversion', '#4f46e5']] }) },
    branch: { title: 'Branch performance', csv: 'branch-performance.csv', rows: Q.byBranch, link: r => ({ branch: r.id }), cols: [
      ['Branch', 'name'], ['Total leads', 'total', N], ['Qualified', 'qualified', N], ['Counselled', 'counsDone', N], ['Admissions', 'confirmed', N], ['Conversion', 'conversion', P], ['Course fee value', 'admissionValue', R], ['Fees collected', 'collected', R], ['Outstanding', 'outstanding', R]],
      chart: rows => ({ labels: rows.map(r => r.name), datasets: [['Leads', 'total', '#a5b4fc'], ['Admissions', 'confirmed', '#16a34a']] }) },
    lost: { title: 'Lost lead analysis', csv: 'lost-lead-analysis.csv' },
    ageing: { title: 'Lead ageing', csv: 'lead-ageing.csv' },
    revenue: { title: 'Admission & revenue', csv: 'admission-revenue.csv' }
  };

  const table = (head, body) => `<div class="overflow-x-auto"><table class="tbl"><thead><tr>${head.map(h => `<th class="whitespace-nowrap">${E(h)}</th>`).join('')}</tr></thead><tbody>${body.join('') || `<tr><td colspan="${head.length}">${UI.empty('No data for these filters')}</td></tr>`}</tbody></table></div>`;
  const tr = (cells, href) => `<tr ${href ? `class="cursor-pointer" tabindex="0" onclick="location.hash='${href}'" onkeydown="if(event.key==='Enter')location.hash='${href}'"` : ''}>${cells.map(c => `<td class="whitespace-nowrap">${E(c)}</td>`).join('')}</tr>`;
  const stat = (label, value) => `<div class="card p-3"><div class="text-xl font-semibold">${value}</div><div class="text-xs text-slate-500">${label}</div></div>`;
  const panel = (title, body) => `<section class="card p-4"><h2 class="h2">${title}</h2>${body}</section>`;

  LMS.views.reports = (_, query) => {
    if (!S.can('reports')) return LMS.views.missing('Your role does not have access to reports.');
    const sel = (label, key, options) => `<div><label class="lbl" for="r_${key}">${label}</label><select id="r_${key}" class="inp" x-model="f.${key}" @change="apply()"><option value="">All</option>${UI.options(options)}</select></div>`;
    const html = `
    <div class="page-head"><div><h1 class="h1">Reports</h1><p class="sub">Source-wise conversion and management reporting, calculated from the filtered records</p></div>
      <button class="btn" x-show="exportable" @click="exportCsv()">${I('download')}Export CSV</button></div>
    <div class="card grid gap-3 p-4 sm:grid-cols-3 xl:grid-cols-5">
      ${sel('Date range (received)', 'range', LMS.RANGES.slice(1))}${sel('Branch', 'branch', opt(S.db.branches))}
      <div><span class="lbl">Academic session</span><p class="inp bg-slate-50" title="Change from the top bar">${S.prefs.sessionId ? E(S.session(S.prefs.sessionId).name) : 'All sessions'}</p></div>
      ${sel('Course', 'course', opt(S.db.courses))}${sel('Lead source', 'source', S.db.sources.map(s => s.name))}${sel('Campaign', 'campaign', opt(S.db.campaigns))}
      ${sel('Counsellor', 'counsellor', opt(S.db.counsellors))}${sel('Lead priority', 'priority', LMS.PRIORITIES)}${sel('Lead status', 'status', LMS.STAGES.concat(LMS.OUTCOMES, S.db.customOutcomes))}
      <div class="flex items-end"><button class="btn w-full justify-center" @click="clear()">${I('filter-x')}Clear Filters</button></div>
      <template x-if="f.range === 'custom'"><div class="col-span-full flex gap-3"><div><label class="lbl">From</label><input type="date" class="inp" x-model="f.from" @change="apply()"></div><div><label class="lbl">To</label><input type="date" class="inp" x-model="f.to" @change="apply()"></div></div></template>
    </div>
    <div class="mt-3 flex gap-1 overflow-x-auto border-b border-slate-200">${Object.entries(REPORTS).map(([k, r]) => `<button class="tab" :class="f.tab === '${k}' && 'tab-on'" @click="f.tab = '${k}'; apply()">${r.title}</button>`).join('')}</div>
    <div class="mt-3" x-html="body"></div>
    <div class="card mt-3 p-4" x-show="hasChart"><div class="h-72"><canvas x-ref="chart" aria-label="Report chart"></canvas></div></div>`;

    let csv = [];
    const data = {
      f: { tab: 'source', range: '', from: '', to: '', branch: '', course: '', source: '', campaign: '', counsellor: '', priority: '', status: '', ...query },
      body: '', hasChart: false, exportable: true,
      init() { this.compute(); },
      apply() { LMS.App.replaceQuery(this.f); this.compute(); },
      clear() { Object.keys(this.f).forEach(k => { if (k !== 'tab') this.f[k] = ''; }); this.apply(); },
      exportCsv() { UI.download(REPORTS[this.f.tab].csv, csv); },
      compute() {
        if (!REPORTS[this.f.tab]) this.f.tab = 'source';
        const tab = this.f.tab, def = REPORTS[tab];
        const leads = Q.leads({ ...this.f, tab: '' });
        const filters = Object.fromEntries(Object.entries(this.f).filter(([k, v]) => v && k !== 'tab'));
        const href = extra => '#/leads?' + new URLSearchParams({ ...filters, ...extra });
        let chart = null;

        if (def.cols) {
          const rows = def.rows(leads);
          const val = (r, [, key, fmt]) => (fmt ? fmt(r[key]) : r[key]);
          this.body = panel(def.title, table(def.cols.map(c => c[0]), rows.map(r => tr(def.cols.map(c => val(r, c)), href(def.link(r))))))
            + (tab === 'source' || tab === 'campaign' ? '<p class="mt-2 text-xs text-slate-500">Spend is dummy data, editable in Settings. Under filters it is apportioned by each campaign’s share of leads in view. N/A = no advertising spend applies.</p>' : '');
          csv = [def.cols.map(c => c[0]), ...rows.map(r => def.cols.map(c => val(r, c)))];
          const d = def.chart(rows);
          chart = { type: 'bar', data: { labels: d.labels, datasets: d.datasets.map(([label, key, color]) => ({ label, data: rows.map(r => r[key]), backgroundColor: color })) } };
        } else if (tab === 'lost') {
          const lost = Q.lost(leads);
          const parts = [['Reason-wise', 'reason', 'Reason'], ['Competitor-wise', 'competitor', 'Competitor'], ['Course-wise', 'course', 'Course'], ['Branch-wise', 'branch', 'Branch']];
          this.body = `<div class="mb-3 grid grid-cols-2 gap-3">${stat('Total lost leads', N(lost.total))}${stat('Lost lead percentage', P(lost.share))}</div>
            <div class="grid gap-3 lg:grid-cols-2">${parts.map(([title, key, h]) => panel(title, table([h, 'Lost', 'Share'], lost[key].map(x => tr([x.name, x.count, P(x.share)]))))).join('')}</div>`;
          csv = [['Dimension', 'Value', 'Lost leads', 'Share %'], ...parts.flatMap(([, key, h]) => lost[key].map(x => [h, x.name, x.count, P(x.share)]))];
          chart = { type: 'bar', data: { labels: lost.reason.map(x => x.name), datasets: [{ label: 'Lost leads by reason', data: lost.reason.map(x => x.count), backgroundColor: '#dc2626' }] }, options: { indexAxis: 'y' } };
        } else if (tab === 'ageing') {
          const rows = Q.ageing(leads);
          this.body = panel('Ageing of active leads', table(['Age since enquiry', 'Active leads', 'Hot leads', 'Share'], rows.map(r => tr([r.label, r.total, r.hot, P(r.share)], href({ age: r.age })))));
          csv = [['Age', 'Active leads', 'Hot', 'Share'], ...rows.map(r => [r.label, r.total, r.hot, P(r.share)])];
          chart = { type: 'bar', data: { labels: rows.map(r => r.label), datasets: [{ label: 'Active leads', data: rows.map(r => r.total), backgroundColor: '#4f46e5' }] } };
        } else {
          const m = Q.metrics(leads);
          const adm = Q.admissionsFor(leads).filter(a => a.status === 'Confirmed');
          const group = fn => Object.entries(U.groupBy(adm, fn)).map(([name, list]) => ({ name, n: list.length, value: U.sum(list, a => a.netFee), paid: U.sum(list, Q.paid) })).sort((a, b) => b.value - a.value);
          const parts = [['Course-wise revenue', 'Course', group(a => S.course(a.courseId).name)], ['Branch-wise revenue', 'Branch', group(a => S.branch(a.branchId).name)], ['Counsellor-wise admissions', 'Counsellor', group(a => S.counsellor(a.counsellorId).name)]];
          const months = Q.monthly(leads);
          this.body = `<div class="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">${stat('Total admission value (confirmed)', R(m.revenue))}${stat('Total fees collected', R(m.collected))}${stat('Outstanding fees', R(m.outstanding))}${stat('Average admission value', R(U.ratio(m.revenue, adm.length)))}</div>
            <div class="grid gap-3 xl:grid-cols-3">${parts.map(([title, h, rows]) => panel(title, table([h, 'Admissions', 'Value', 'Collected'], rows.map(x => tr([x.name, x.n, R(x.value), R(x.paid)]))))).join('')}</div>
            <h2 class="h2 mt-4">Monthly revenue trend</h2>`;
          csv = [['Dimension', 'Value', 'Admissions', 'Admission value', 'Collected'], ...parts.flatMap(([, h, rows]) => rows.map(x => [h, x.name, x.n, x.value, x.paid])), ...months.map(x => ['Month', x.label, x.admissions, '', x.collected])];
          chart = { type: 'line', data: { labels: months.map(x => x.label), datasets: [{ label: 'Fees collected (₹)', data: months.map(x => x.collected), borderColor: '#16a34a', backgroundColor: '#16a34a22', fill: true, tension: 0.3 }] } };
        }
        this.exportable = true;
        this.hasChart = !!chart && chart.data.labels.length > 0;
        if (this.hasChart) this.$nextTick(() => UI.chart(this.$refs.chart, chart));
      }
    };
    return { html, data };
  };
})();
