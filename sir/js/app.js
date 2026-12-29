/* Hash router + application shell. Hash routes work when index.html is opened directly from disk. */
(function () {
  const { U, store: S, Q, A, UI, M } = LMS;
  const I = UI.icon, E = U.esc;

  const NAV = [['dashboard', 'Dashboard', 'layout-dashboard'], ['leads', 'All Leads', 'users'], ['calendar', 'Follow-ups & Calendar', 'calendar-days'], ['counselling', 'Counselling & Demo', 'messages-square'], ['admissions', 'Admissions', 'graduation-cap'], ['reports', 'Reports', 'chart-column']];
  const ROUTES = [
    [/^\/dashboard$/, 'dashboard', 'dashboard'], [/^\/leads$/, 'leads', 'leads'], [/^\/leads\/new$/, 'leadNew', 'leads'], [/^\/leads\/([\w-]+)$/, 'profile', 'leads', ['id']],
    [/^\/calendar$/, 'calendar', 'calendar'], [/^\/counselling$/, 'counselling', 'counselling'], [/^\/admissions$/, 'admissions', 'admissions'], [/^\/admissions\/new\/([\w-]+)$/, 'admissionNew', 'admissions', ['leadId']],
    [/^\/admissions\/([\w-]+)$/, 'admission', 'admissions', ['id']], [/^\/reports$/, 'reports', 'reports'], [/^\/settings$/, 'settings', 'settings']
  ];

  LMS.views.missing = (message, href = '#/leads', label = 'Back to leads') => ({ html: `<div class="card p-8">${UI.empty(E(message), 'shield-alert')}<div class="text-center"><a class="btn btn-primary" href="${href}">${label}</a></div></div>`, data: {} });

  const App = {
    dirty: false,
    current: '',
    parse() {
      const [path, search = ''] = (location.hash.slice(1) || '/dashboard').split('?');
      return { path, query: Object.fromEntries(new URLSearchParams(search)) };
    },
    go(path) { if (location.hash === '#' + path) this.render(); else location.hash = path; },
    replaceQuery(obj) {
      const p = new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== '' && v != null));
      const hash = '#' + this.parse().path + (p.toString() ? '?' + p : '');
      history.replaceState(null, '', hash);
      this.current = hash;
    },
    /* Call after any data mutation. */
    changed(rerender = true) {
      A.syncReminders();
      S.save();
      if (S.error) UI.toast(S.error, 'error');
      if (rerender) this.render(true);
      this.header();
      LMS.Scenario.track();
    },
    setRole(role) {
      S.prefs.role = role;
      const u = S.user();
      if (u.branchId) S.prefs.branchId = '';
      S.savePrefs();
      this.shell();
    },

    render(keepScroll) {
      const { path, query } = this.parse();
      if (path === '/' || path === '') return this.go('/dashboard');
      this.current = location.hash;
      const match = ROUTES.map(r => [r, path.match(r[0])]).find(x => x[1]);
      const allowed = LMS.ROLES[S.prefs.role].nav;
      let view, section = '';
      if (!match) view = LMS.views.missing('Page not found.', '#/dashboard', 'Go to dashboard');
      else {
        const [[, name, sec, keys = []], m] = match;
        section = sec;
        const params = Object.fromEntries(keys.map((k, i) => [k, m[i + 1]]));
        view = allowed && sec !== 'settings' && !allowed.includes(sec)
          ? LMS.views.missing(`The ${LMS.ROLES[S.prefs.role].label} role does not have access to this screen.`, '#/dashboard', 'Go to dashboard')
          : LMS.views[name](params, query);
      }
      const main = document.getElementById('main');
      const y = keepScroll ? window.scrollY : 0;
      UI.destroyCharts();
      window.__view = view.data;
      main.style.minHeight = main.offsetHeight + 'px'; // avoid a scroll jump while re-rendering
      main.innerHTML = `<div x-data="window.__view">${view.html}</div>`;
      setTimeout(() => { main.style.minHeight = ''; window.scrollTo(0, y); }, 0);
      this.section = section;
      this.path = path;
      this.nav();
      this.crumbs();
    },

    crumbs() {
      const label = (NAV.find(n => n[0] === this.section) || [, this.section === 'settings' ? 'Settings' : 'Home'])[1];
      const rest = this.path.split('/').slice(2).filter(Boolean).map(p => (p === 'new' ? 'New' : p));
      document.getElementById('crumbs').innerHTML = `<a class="hover:text-indigo-600" href="#/dashboard">Home</a> <span class="text-slate-300">/</span> <a class="${rest.length ? 'hover:text-indigo-600' : 'font-semibold text-slate-800'}" href="#/${this.section}">${E(label)}</a>${rest.map(r => ` <span class="text-slate-300">/</span> <span class="font-semibold text-slate-800">${E(r)}</span>`).join('')}`;
      document.title = `${label} · EduLead`;
    },

    nav() {
      const allowed = LMS.ROLES[S.prefs.role].nav;
      const item = ([key, label, icon]) => `<a href="#/${key}" title="${label}" class="nav ${this.section === key ? 'nav-on' : ''}" ${this.section === key ? 'aria-current="page"' : ''}>${I(icon, 'w-5 h-5')}<span class="nav-label">${label}</span></a>`;
      document.getElementById('navlinks').innerHTML = NAV.filter(n => !allowed || allowed.includes(n[0])).map(item).join('');
      document.getElementById('navfoot').innerHTML = item(['settings', 'Settings', 'settings'])
        + `<button class="nav w-full" data-collapse title="Collapse sidebar">${I(S.prefs.sidebar ? 'panel-left-close' : 'panel-left-open', 'w-5 h-5')}<span class="nav-label">Collapse sidebar</span></button>`;
      document.querySelector('[data-collapse]').onclick = () => { S.prefs.sidebar = !S.prefs.sidebar; S.savePrefs(); this.layout(); this.nav(); };
      document.getElementById('brand').innerHTML = `<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">${I('graduation-cap', 'w-5 h-5')}</span><span class="nav-label leading-tight"><b class="block">EduLead</b><span class="text-xs text-slate-500">${E(S.db.settings.instituteName)}</span></span>`;
    },

    layout() { document.body.classList.toggle('collapsed', !S.prefs.sidebar); },

    shell() {
      const u = S.user();
      const branch = document.getElementById('branch'), session = document.getElementById('session');
      branch.innerHTML = u.branchId ? `<option>${E(S.branch(u.branchId).name)}</option>` : `<option value="">All branches</option>${UI.options(S.db.branches.map(b => [b.id, b.name]))}`;
      branch.disabled = !!u.branchId;
      if (!u.branchId) branch.value = S.prefs.branchId;
      session.innerHTML = `<option value="">All sessions</option>${UI.options(S.db.sessions.map(x => [x.id, x.name]))}`;
      session.value = S.prefs.sessionId;
      this.header();
      this.layout();
      this.render();
    },

    header() {
      const u = S.user();
      const notes = App.notes();
      const unread = notes.filter(n => !n.read).length;
      const badge = document.getElementById('unread');
      badge.textContent = unread > 99 ? '99+' : unread;
      badge.hidden = !unread;
      document.getElementById('avatar').textContent = U.initials(u.name);
      document.getElementById('uname').textContent = u.name;
      document.getElementById('urole').textContent = LMS.ROLES[u.role].label;
    },

    notes() {
      const u = S.user(), branch = u.branchId || S.prefs.branchId;
      return S.db.notifications.filter(n => (!branch || !n.branchId || n.branchId === branch) && (u.role !== 'counsellor' || !n.counsellorId || n.counsellorId === u.counsellorId));
    }
  };
  LMS.App = App;
  window.LMS = LMS;
  window.M = M; window.S = S; window.U = U; // used by Alpine expressions in templates

  /* Header dropdowns: search, notifications, profile. */
  document.addEventListener('alpine:init', () => {
    Alpine.data('headerSearch', () => ({
      q: '', open: false, results: [],
      find() {
        const q = this.q.trim();
        this.results = q.length < 2 ? [] : Q.leads({ q }).slice(0, 8).map(l => ({ id: l.id, html: `<b>${UI.highlight(l.studentName, q)}</b> <span class="text-slate-500">${UI.highlight(l.id, q)}</span><br><span class="text-xs text-slate-500">${U.mobile(l.studentMobile)} · Parent: ${UI.highlight(l.parentName || '—', q)}</span>` }));
        this.open = q.length >= 2;
      },
      pick(id) { this.open = false; this.q = ''; App.go('/leads/' + id); },
      all() { this.open = false; App.go('/leads?q=' + encodeURIComponent(this.q.trim())); }
    }));
    Alpine.data('bell', () => ({
      open: false, items: [],
      toggle() { this.open = !this.open; this.load(); },
      load() { this.items = App.notes().slice(0, 25).map(n => ({ id: n.id, type: n.type, text: n.text, read: n.read, when: U.dateTime(n.at) })); },
      visit(id) { const n = S.db.notifications.find(x => x.id === id); n.read = true; S.save(); this.open = false; App.header(); App.go(n.link); },
      mark(id) { S.db.notifications.find(x => x.id === id).read = true; S.save(); this.load(); App.header(); },
      markAll() { App.notes().forEach(n => (n.read = true)); S.save(); this.load(); App.header(); }
    }));
    Alpine.data('profileMenu', () => ({
      open: false,
      role(r) { this.open = false; App.setRole(r); UI.toast('Viewing as ' + LMS.ROLES[r].label, 'info'); }
    }));
  });

  window.addEventListener('hashchange', async () => {
    if (location.hash === App.current) return;
    if (App.dirty) {
      const target = location.hash;
      history.replaceState(null, '', App.current);
      if (!(await UI.confirm('Leave this form? Unsaved changes will be lost.', { ok: 'Leave' }))) return;
      history.pushState(null, '', target);
    }
    App.dirty = false;
    UI.closeAll();
    document.body.classList.remove('menu-open');
    App.render();
  });
  window.addEventListener('beforeunload', e => { if (App.dirty) e.preventDefault(); });

  App.boot = () => {
    S.load();
    A.init();
    document.getElementById('branch').onchange = e => { S.prefs.branchId = e.target.value; S.savePrefs(); App.header(); App.render(); };
    document.getElementById('session').onchange = e => { S.prefs.sessionId = e.target.value; S.savePrefs(); App.render(); };
    document.getElementById('burger').onclick = () => document.body.classList.toggle('menu-open');
    document.getElementById('scrim').onclick = () => document.body.classList.remove('menu-open');
    App.shell();
    document.getElementById('loading').remove();
  };
})();
