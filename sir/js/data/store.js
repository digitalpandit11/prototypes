/* Repository layer: the ONLY file that touches localStorage. Swap load/save for REST calls later. */
(function (root) {
  const LMS = (root.LMS = root.LMS || {});
  const KEY = 'edulead.db';
  const PREFS = 'edulead.prefs';
  const read = k => { try { return JSON.parse(root.localStorage.getItem(k)); } catch (e) { return null; } };

  const store = {
    db: null,
    prefs: { role: 'admin', branchId: '', sessionId: '', sidebar: true, scenarioLeadId: '' },
    error: '',
    load() {
      Object.assign(this.prefs, read(PREFS) || {});
      const saved = read(KEY);
      if (saved && saved.version === LMS.SCHEMA_VERSION) this.db = saved;
      else { this.db = LMS.seed(); this.save(); }
    },
    save() {
      try { root.localStorage.setItem(KEY, JSON.stringify(this.db)); this.error = ''; }
      catch (e) { this.error = 'Browser storage is full or blocked – changes will be lost on refresh.'; }
    },
    savePrefs() { try { root.localStorage.setItem(PREFS, JSON.stringify(this.prefs)); } catch (e) { /* non-critical */ } },
    reset() {
      this.db = LMS.seed();
      this.prefs.scenarioLeadId = '';
      this.save(); this.savePrefs();
    },
    nextId(key, prefix) { return prefix + (++this.db.seq[key]); },

    lead(id) { return this.db.leads.find(x => x.id === id); },
    admission(id) { return this.db.admissions.find(x => x.id === id); },
    admissionFor(leadId) { return this.db.admissions.find(x => x.leadId === leadId && x.status !== 'Cancelled'); },
    task(id) { return this.db.tasks.find(x => x.id === id); },
    branch(id) { return this.db.branches.find(x => x.id === id) || { name: '—' }; },
    course(id) { return this.db.courses.find(x => x.id === id) || { name: '—', category: '—', fee: 0 }; },
    counsellor(id) { return this.db.counsellors.find(x => x.id === id) || { name: 'Unassigned' }; },
    campaign(id) { return this.db.campaigns.find(x => x.id === id) || { name: '—' }; },
    session(id) { return this.db.sessions.find(x => x.id === id) || { name: '—' }; },
    source(name) { return this.db.sources.find(x => x.name === name) || { name, icon: 'circle-ellipsis', color: '#64748b', paid: false }; },

    /* Simulated signed-in user for the selected role. */
    user() {
      const role = this.prefs.role;
      if (role === 'manager') return { name: 'Meera Kelkar', role, branchId: 'b1' };
      if (role === 'counsellor') { const c = this.db.counsellors[0]; return { name: c.name, role, branchId: c.branchId, counsellorId: c.id }; }
      if (role === 'marketing') return { name: 'Varun Sane', role };
      return { name: 'Admin User', role: 'admin' };
    },
    can(action) {
      if (action === 'confirm') return this.db.settings.confirmRoles.includes(this.prefs.role);
      return LMS.ROLES[this.prefs.role].can.includes(action);
    }
  };
  LMS.store = store;
})(typeof window !== 'undefined' ? window : globalThis);
