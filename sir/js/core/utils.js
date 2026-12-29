/* Formatting and date helpers (Indian formats). No DOM access. */
(function (root) {
  const LMS = (root.LMS = root.LMS || {});
  const DAY = 86400000;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p2 = n => String(n).padStart(2, '0');

  const U = {
    DAY, MONTHS,
    now: () => new Date(),
    iso: d => new Date(d).toISOString(),
    startOfDay: d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; },
    addDays: (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
    ymd: d => { if (!d) return ''; const x = new Date(d); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; },
    hm: d => { const x = new Date(d); return `${p2(x.getHours())}:${p2(x.getMinutes())}`; },
    /* value for <input type="datetime-local"> */
    local: d => (d ? `${U.ymd(d)}T${U.hm(d)}` : ''),
    fromDate: s => new Date(s + 'T00:00:00'),
    sameDay: (a, b) => U.ymd(a) === U.ymd(b),
    date: d => { if (!d) return '—'; const x = new Date(d); return `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; },
    time: d => { if (!d) return '—'; const x = new Date(d); const h = x.getHours(); return `${h % 12 || 12}:${p2(x.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`; },
    dateTime: d => (d ? `${U.date(d)}, ${U.time(d)}` : '—'),
    num: n => (n == null || !isFinite(n) ? 'N/A' : Math.round(n).toLocaleString('en-IN')),
    money: n => (n == null || !isFinite(n) ? 'N/A' : '₹' + Math.round(n).toLocaleString('en-IN')),
    pct: n => (n == null || !isFinite(n) ? 'N/A' : (Math.round(n * 10) / 10) + '%'),
    ratio: (a, b) => (b ? a / b : null),
    percent: (a, b) => (b ? (a / b) * 100 : null),
    sum: (arr, fn) => arr.reduce((s, x) => s + (fn ? fn(x) : x), 0),
    groupBy: (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] = m[k] || []).push(x); return m; }, {}),
    ageDays: d => Math.max(0, Math.round((U.startOfDay(new Date()) - U.startOfDay(d)) / DAY)),
    initials: s => (s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(''),
    esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    normMobile: s => { let d = String(s || '').replace(/\D/g, ''); if (d.length === 12 && d.startsWith('91')) d = d.slice(2); if (d.length === 11 && d.startsWith('0')) d = d.slice(1); return d; },
    validMobile: s => /^[6-9]\d{9}$/.test(U.normMobile(s)),
    validEmail: s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
    mobile: s => { const d = U.normMobile(s); return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : (s || '—'); },
    csv: rows => rows.map(r => r.map(v => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s.,]+$/.test(s)) s = "'" + s; // block spreadsheet formula injection
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(',')).join('\r\n')
  };
  LMS.U = U;
})(typeof window !== 'undefined' ? window : globalThis);
