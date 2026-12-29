/* Shared UI helpers: icons, badges, form fields, toasts, modals, CSV, charts. */
(function () {
  const { U, store: S } = LMS;
  const UI = {};

  UI.icon = (name, cls = 'w-4 h-4') => {
    const key = String(name).replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
    const node = lucide.icons[key] || lucide.icons.Circle;
    const el = lucide.createElement(node);
    el.setAttribute('class', cls + ' shrink-0');
    el.setAttribute('aria-hidden', 'true');
    return el.outerHTML;
  };

  const TONE = {
    green: 'bg-green-50 text-green-700 ring-green-600/20', amber: 'bg-amber-50 text-amber-700 ring-amber-600/30', red: 'bg-red-50 text-red-700 ring-red-600/20',
    blue: 'bg-blue-50 text-blue-700 ring-blue-600/20', indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20', slate: 'bg-slate-100 text-slate-600 ring-slate-500/20'
  };
  const STATUS_TONE = {
    'New Lead': 'blue', 'Contact Attempted': 'slate', 'Admission Follow-up': 'amber', 'Admission Initiated': 'amber', 'Admission Confirmed': 'green',
    'Not Contactable': 'red', 'Not Interested': 'red', 'Not Eligible': 'red', 'Lost to Competitor': 'red', 'Invalid Lead': 'red', 'Duplicate': 'slate', 'On Hold': 'slate', 'Future Prospect': 'slate',
    Hot: 'red', Warm: 'amber', Cold: 'blue', Unclassified: 'slate',
    Scheduled: 'blue', Confirmed: 'green', Completed: 'green', Rescheduled: 'amber', 'No-show': 'red', Cancelled: 'slate', Overdue: 'red',
    Initiated: 'amber', Paid: 'green', 'Partially Paid': 'amber', 'Payment Pending': 'red', High: 'red', Medium: 'amber', Low: 'slate'
  };
  UI.badge = (text, tone) => `<span class="inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE[tone || STATUS_TONE[text] || 'indigo']}">${U.esc(text)}</span>`;
  UI.source = name => { const s = S.source(name); return `<span class="inline-flex items-center gap-1.5 whitespace-nowrap"><span style="color:${s.color}">${UI.icon(s.icon)}</span>${U.esc(name)}</span>`; };

  UI.highlight = (text, q) => {
    const t = String(text ?? '');
    const i = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1;
    return i < 0 ? U.esc(t) : `${U.esc(t.slice(0, i))}<mark class="bg-amber-200 rounded-sm">${U.esc(t.slice(i, i + q.length))}</mark>${U.esc(t.slice(i + q.length))}`;
  };

  /* <option> list from [value, label] pairs or strings. */
  UI.options = list => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${U.esc(v)}">${U.esc(l)}</option>`; }).join('');

  /* Labelled input bound with x-model; shows errors[key]. */
  UI.field = (label, model, { type = 'text', options, placeholder = '', span = '', attrs = '', blank = 'Select…', required = false } = {}) => {
    const key = model.split('.').pop();
    const id = 'f_' + model.replace(/\W/g, '_');
    let control;
    if (options) control = `<select id="${id}" class="inp" x-model="${model}" ${attrs}>${blank === false ? '' : `<option value="">${blank}</option>`}${UI.options(options)}</select>`;
    else if (type === 'textarea') control = `<textarea id="${id}" class="inp" rows="2" x-model="${model}" placeholder="${U.esc(placeholder)}" ${attrs}></textarea>`;
    else if (type === 'checkbox') return `<label class="flex items-center gap-2 text-sm ${span}"><input type="checkbox" class="chk" x-model="${model}" ${attrs}>${label}</label>`;
    else control = `<input id="${id}" class="inp" type="${type}" x-model="${model}" placeholder="${U.esc(placeholder)}" ${attrs}>`;
    return `<div class="${span}"><label class="lbl" for="${id}">${label}${required ? ' <span class="text-red-600">*</span>' : ''}</label>${control}<p class="mt-1 text-xs text-red-600" x-show="errors && errors.${key}" x-text="errors && errors.${key}"></p></div>`;
  };

  UI.empty = (text, icon = 'inbox') => `<div class="py-10 text-center text-sm text-slate-500">${UI.icon(icon, 'w-8 h-8 mx-auto mb-2 text-slate-300')}${text}</div>`;

  UI.toast = (text, kind = 'success') => {
    const el = document.createElement('div');
    const color = { success: 'border-green-500', error: 'border-red-500', info: 'border-indigo-500', warning: 'border-amber-500' }[kind];
    el.className = `toast pointer-events-auto rounded-lg border-l-4 ${color} bg-white px-4 py-3 text-sm shadow-lg ring-1 ring-slate-200`;
    el.setAttribute('role', 'status');
    el.textContent = text;
    const box = document.getElementById('toasts');
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), 4200);
  };

  /* Modal stack. `data` becomes the Alpine scope of the dialog. */
  window.__modals = {};
  let seq = 0;
  const stack = [];
  UI.modal = ({ title, html, data = {}, size = 'max-w-xl', submit, onSubmit, footer = '', guard = true }) => {
    const id = 'm' + ++seq;
    const el = document.createElement('div');
    const opener = document.activeElement;
    data.errors = data.errors || {};
    data.dirty = false;
    data.close = () => UI.close(id);
    data.submit = function () {
      if (onSubmit && onSubmit.call(this) === false) return;
      UI.close(id, true);
    };
    window.__modals[id] = data;
    el.className = 'no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-3 sm:p-8';
    el.innerHTML = `<div class="w-full ${size} rounded-xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="${U.esc(title)}" x-data="__modals['${id}']">
      <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3"><h2 class="font-semibold">${U.esc(title)}</h2>
        <button type="button" class="icon-btn" @click="close()" aria-label="Close">${UI.icon('x')}</button></div>
      <form @submit.prevent="submit()" @input="dirty = true" novalidate>
        <div class="max-h-[70vh] overflow-y-auto px-5 py-4">${html}</div>
        <div class="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3">${footer}
          <button type="button" class="btn" @click="close()">${submit ? 'Cancel' : 'Close'}</button>
          ${submit ? `<button type="submit" class="btn btn-primary">${submit}</button>` : ''}</div>
      </form></div>`;
    document.body.appendChild(el);
    stack.push({ id, el, data, opener, guard: guard && !!submit });
    el.addEventListener('mousedown', e => { if (e.target === el) UI.close(id); });
    setTimeout(() => (el.querySelector('input:not([type=hidden]),select,textarea,button[type=submit]') || el).focus(), 30);
    return id;
  };
  UI.close = (id, force) => {
    const i = id ? stack.findIndex(m => m.id === id) : stack.length - 1;
    if (i < 0) return;
    const m = stack[i];
    if (!force && m.guard && m.data.dirty && !window.__discarding) {
      UI.confirm('Discard unsaved changes?', { ok: 'Discard' }).then(yes => { if (yes) { m.data.dirty = false; UI.close(m.id); } });
      return;
    }
    stack.splice(i, 1);
    m.el.remove();
    delete window.__modals[m.id];
    if (m.opener && m.opener.focus && document.contains(m.opener)) m.opener.focus();
  };
  UI.closeAll = () => { while (stack.length) UI.close(null, true); };
  document.addEventListener('keydown', e => {
    if (!stack.length) return;
    if (e.key === 'Escape') UI.close();
    if (e.key === 'Tab') { // keep focus inside the top dialog
      const els = [...stack[stack.length - 1].el.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled && x.offsetParent);
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  UI.confirm = (message, { ok = 'Confirm' } = {}) => new Promise(resolve => {
    let answered = false;
    const id = UI.modal({ title: 'Please confirm', size: 'max-w-md', html: `<p class="text-sm">${U.esc(message)}</p>`, submit: ok, guard: false, onSubmit: () => { answered = true; resolve(true); } });
    const data = window.__modals[id];
    data.close = () => { UI.close(id, true); if (!answered) resolve(false); };
  });

  UI.download = (filename, rows) => {
    const url = URL.createObjectURL(new Blob(['\ufeff' + U.csv(rows)], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    UI.toast(`Exported ${rows.length - 1} rows to ${filename}`);
  };

  const charts = new Map();
  UI.chart = (canvas, config) => {
    if (!canvas) return;
    if (charts.has(canvas)) charts.get(canvas).destroy();
    config.options = { responsive: true, maintainAspectRatio: false, animation: false, ...config.options };
    charts.set(canvas, new Chart(canvas, config));
  };
  UI.destroyCharts = () => { charts.forEach(c => c.destroy()); charts.clear(); };

  LMS.UI = UI;
})();
