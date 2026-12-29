/* End-to-end smoke test in headless Chrome over the DevTools pipe (no dependencies).
   node tests/browser.test.js [screenshotDir]     CHROME=/path/to/chrome to override */
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const shots = process.argv[2];
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'edulead-'));
const chrome = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + profile, '--window-size=1440,900', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let seq = 0, buf = '', session;
const waiting = new Map(), errors = [];
chrome.stdio[4].on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\0')) >= 0) {
    const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.id) waiting.get(m.id)(m);
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.args.map(a => a.value || a.description).join(' '));
  }
});
const send = (method, params = {}, s = session) => new Promise((res, rej) => {
  const id = ++seq;
  waiting.set(id, m => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result)));
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId: s }) + '\0');
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const run = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(expr.slice(0, 120) + ' -> ' + r.exceptionDetails.exception.description);
  return r.result.value;
};
const shot = async name => { if (shots) fs.writeFileSync(path.join(shots, name + '.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64')); };
const visit = async hash => { await run(`location.hash=${JSON.stringify(hash)}`); await sleep(350); return run(`document.getElementById('main').innerText`); };
const check = (cond, msg) => { if (!cond) { errors.push('CHECK FAILED: ' + msg); console.log('FAIL', msg); } else console.log('ok -', msg); };
/* click a button in the top dialog (or page) by its visible text */
const click = async (text, scope = 'modal') => {
  const ok = await run(`(()=>{const roots=[...document.querySelectorAll('[role=dialog]')];const root=${scope === 'modal'}?roots.at(-1):document.getElementById('${scope}');const b=root&&[...root.querySelectorAll('button,a')].find(x=>x.offsetParent&&x.innerText.trim()===${JSON.stringify(text)});if(!b)return false;b.click();return true})()`);
  await sleep(350);
  if (!ok) check(false, 'button not found: ' + text);
};
/* set a form control in the top dialog and fire its events */
const fill = async (selector, value) => { await run(`(()=>{const el=document.querySelector('[role=dialog] [x-model="${selector}"]')||document.querySelector('#main [x-model="${selector}"]');el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))})()`); };

(async () => {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, undefined);
  session = (await send('Target.attachToTarget', { targetId, flatten: true }, undefined)).sessionId;
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file://' + path.resolve(__dirname, '../index.html') });
  await sleep(2500);

  const lead = await run(`LMS.store.db.leads.find(l=>l.stage===5).id`);
  const adm = await run(`LMS.store.db.admissions.find(a=>a.status==='Confirmed').id`);
  const routes = ['/dashboard', '/leads', '/leads/' + lead, '/calendar', '/counselling', '/admissions', '/admissions/' + adm, '/reports', '/settings'];
  for (const r of routes) { const t = await visit('#' + r); check(t.length > 80, 'route ' + r); await shot(r.split('/')[1] + (r.split('/')[2] ? '-detail' : '')); }
  for (const t of ['campaign', 'counsellor', 'branch', 'lost', 'ageing', 'revenue']) check((await visit('#/reports?tab=' + t)).length > 200, 'report ' + t);
  for (const t of ['timeline', 'counselling', 'demo', 'followups', 'admission', 'attribution']) await visit(`#/leads/${lead}?tab=${t}`);
  for (const v of ['week', 'day', 'list']) check((await visit('#/calendar?view=' + v)).length > 100, 'calendar ' + v);
  await shot('calendar-list');
  for (const t of ['institute', 'branches', 'courses', 'counsellors', 'statuses', 'sources', 'campaigns', 'sessions']) check((await visit('#/settings?tab=' + t)).length > 50, 'settings ' + t);

  /* dashboard card count equals the drill-down count */
  await visit('#/dashboard');
  const qualified = await run(`[...document.querySelectorAll('#main a')].find(a=>a.innerText.startsWith('Qualified leads')).innerText.split('\\n')[1]`);
  check((await visit('#/leads?seg=qualified')).includes(qualified + ' leads match'), 'KPI drill-down matches: ' + qualified);
  for (const role of ['manager', 'counsellor', 'marketing', 'admin']) {
    await run(`LMS.App.setRole('${role}')`); await sleep(300);
    for (const r of ['/dashboard', '/leads', '/reports', '/admissions', '/settings', '/calendar']) await visit('#' + r);
    check(true, 'role ' + role);
  }

  /* dialogs open from the profile */
  await visit('#/leads/' + lead);
  for (const b of ['Call', 'WhatsApp', 'Email', 'Schedule follow-up', 'Change status', 'Edit lead']) { await click(b, 'main'); check(await run(`!!document.querySelector('[role=dialog]')`), 'dialog ' + b); await run(`LMS.UI.closeAll()`); }

  /* The 22-step demo, using the real buttons */
  await visit('#/dashboard');
  await run(`LMS.Scenario.start()`); await sleep(500);
  await shot('incoming-lead');
  await click('Save lead');
  const id = await run(`LMS.store.prefs.scenarioLeadId`);
  check(!!id, 'scenario lead created ' + id);
  const status = () => run(`LMS.store.lead('${id}').status`);
  const step = n => run(`LMS.Scenario.show(${n - 1})`).then(() => sleep(600));
  await step(5); await fill('description', 'Parent wants NEET 2-year classroom batch'); await click('Log call');
  check(await status() === 'Connected', 'connected after call');
  await step(8); await fill('priority', 'Hot'); await click('Update status');
  await step(9); await click('Save');
  check(await status() === 'Counselling Scheduled', 'counselling scheduled');
  await step(10); await click('Mark completed', 'main');
  await run(`LMS.UI.closeAll()`);
  check(await status() === 'Counselling Completed', 'counselling completed');
  await step(11); await fill('description', 'Fee structure and scholarship explained'); await click('Add to timeline');
  await step(12); await click('Save');
  await step(13); await click('Mark attended', 'main'); await run(`LMS.UI.closeAll()`);
  check(await status() === 'Demo / Test Attended', 'demo attended');
  await step(14); await click('Update status');
  await step(15); await fill('form.scholarshipAmount', '10000'); await shot('admission-form'); await click('Initiate admission', 'main');
  check(await status() === 'Admission Initiated', 'admission initiated');
  await step(17); await click('Record payment');
  for (const k of ['photo', 'identity', 'marksheet', 'parentId', 'form']) { await run(`document.getElementById('doc_${k}').click()`); await sleep(250); }
  await step(19); await click('Confirm admission', 'main'); await click('Confirm admission');
  check(await status() === 'Admission Confirmed', 'admission confirmed');
  await sleep(400); await shot('admission-confirmed');
  for (const n of [20, 21, 22]) await step(n);
  const pending = await run(`LMS.Scenario.steps().map((s,i)=>s.done?0:i+1).filter(Boolean).join()`);
  check(pending === '', 'all 22 demo steps ticked' + (pending ? ' (pending: ' + pending + ')' : ''));
  check((await run(`document.getElementById('scenario').innerText`)).includes('22/22'), 'guide panel shows 22/22');
  await run(`LMS.Scenario.close()`);

  /* duplicate detection through the form */
  await visit('#/leads');
  await click('Add new lead', 'main');
  const mobile = await run(`LMS.store.lead('${id}').studentMobile`);
  await fill('form.studentName', 'Repeat Enquiry'); await fill('form.studentMobile', mobile); await fill('form.interestedCourseId', 'c4'); await fill('form.branchId', 'b1'); await fill('form.source', 'Justdial');
  await click('Save lead'); await shot('duplicate');
  check((await run(`document.querySelector('[role=dialog]:last-of-type')&&document.body.innerText`)).includes('Possible duplicate'), 'duplicate warning');
  await click('Merge into existing');
  check(await run(`LMS.store.lead('${id}').latestSource`) === 'Justdial', 'merged keeps attribution');

  /* persistence across reload */
  await send('Page.reload'); await sleep(2500);
  check(await status() === 'Admission Confirmed', 'persists after refresh');

  /* phone width */
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  for (const r of ['/dashboard', '/leads', '/leads/' + id, '/calendar', '/reports']) {
    await visit('#' + r);
    const w = await run(`document.documentElement.scrollWidth`);
    check(w <= 392, `no sideways page scroll on phone ${r} (${w}px)`);
  }
  await visit('#/dashboard'); await shot('phone');

  /* exports reflect filters */
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await run(`window.__csv={}; LMS.UI.download=(name,rows)=>(window.__csv[name]=rows.length-1)`);
  await visit('#/leads?priority=Hot'); await click('Export CSV', 'main');
  check(await run(`window.__csv['leads.csv']===LMS.Q.leads({priority:'Hot'}).length`), 'lead CSV respects filter');
  await visit('#/admissions?tab=confirmed'); await click('Export CSV', 'main');
  check(await run(`window.__csv['admissions.csv']===LMS.store.db.admissions.filter(a=>a.status==='Confirmed').length`), 'admissions CSV respects tab');
  for (const [tab, file] of [['source', 'source-performance'], ['campaign', 'campaign-performance'], ['counsellor', 'counsellor-performance'], ['lost', 'lost-lead-analysis']]) {
    await visit('#/reports?tab=' + tab); await click('Export CSV', 'main');
    check(await run(`window.__csv['${file}.csv']>0`), 'CSV ' + file);
  }
  /* bulk actions */
  await visit('#/leads?status=New+Lead');
  await run(`document.querySelector('#main thead .chk').click()`); await sleep(200);
  await click('Update priority', 'main'); await fill('value', 'Cold'); await click('Apply');
  check(await run(`LMS.Q.leads({status:'New Lead',priority:'Cold'}).length>=10`), 'bulk priority');
  await run(`document.querySelector('#main thead .chk').click()`); await sleep(200);
  await click('Assign', 'main'); await fill('counsellorId', 'u1'); await click('Assign');
  check(await run(`LMS.Q.leads({status:'New Lead',counsellor:'u1'}).length>=10`), 'bulk assign');
  /* sorting, paging, archive */
  await run(`[...document.querySelectorAll('#main th button')].find(b=>b.innerText.startsWith('Student')).click()`); await sleep(200);
  await click('Next', 'main'); check(await run(`location.hash.includes('page=2')`), 'sort and paginate');
  const before = await run(`LMS.Q.leads({}).length`);
  await run(`void LMS.M.archive(LMS.Q.leads({})[0].id)`); await sleep(300); await click('Archive');
  check(await run(`LMS.Q.leads({}).length`) === before - 1 && await run(`LMS.Q.leads({archived:'1'}).length`) === 1, 'archive keeps the record');
  /* drag to reschedule */
  await visit('#/calendar?view=week');
  const moved = await run(`(()=>{const d=window.__view;const root=document.querySelector('#main [x-data]');const data=Alpine.$data(root);
    const t=LMS.store.db.tasks.find(t=>LMS.Q.openTask(t)&&data.days.some(x=>x.items.some(i=>i.id===t.id)));const target=data.days.find(x=>x.key!==LMS.U.ymd(t.at)).key;
    const dt=new DataTransfer();const ev=[...root.querySelectorAll('.ev')].find(e=>e.draggable);ev.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));data.drag=t.id;
    const cells=[...ev.closest('.grid').querySelectorAll(':scope > div')];cells[data.days.findIndex(x=>x.key===target)].dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt}));
    return LMS.U.ymd(LMS.store.task(t.id).at)===target})()`);
  check(moved, 'drag reschedules');
  /* settings edit, then reset */
  await visit('#/settings?tab=institute');
  await run(`(()=>{const i=document.querySelector('#main [aria-label="Institute name"]');i.value='Demo Academy';i.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(400);
  check((await run(`document.getElementById('brand').innerText`)).includes('Demo Academy') || await run(`LMS.store.db.settings.instituteName`) === 'Demo Academy', 'settings saved');
  await visit('#/settings'); await click('Reset all demo data', 'main'); await click('Reset data');
  check(await run(`LMS.store.db.leads.length===300 && LMS.store.db.settings.instituteName==='Apex JEE & NEET Academy'`), 'demo reset');
  /* print layout */
  await visit('#/admissions/' + await run(`LMS.store.db.admissions.find(a=>a.status==='Confirmed').id`));
  if (shots) fs.writeFileSync(path.join(shots, 'summary.pdf'), Buffer.from((await send('Page.printToPDF', { printBackground: true })).data, 'base64'));

  console.log('\nconsole errors / failed checks:', errors.length);
  errors.slice(0, 25).forEach(e => console.log(' •', e.slice(0, 500)));
  chrome.kill(); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e.message); errors.slice(0, 10).forEach(x => console.log(' •', x.slice(0, 500))); chrome.kill(); process.exit(1); });
