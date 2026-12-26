const app = document.getElementById('app');
const state = { user: null, services: null, loaded: false };

/* ---------------- helpers ---------------- */
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toFixed(2);
const num = (n) => Number(n || 0).toLocaleString();
const qty = (n) => Number(n || 0).toLocaleString();
function fmtDate(s) {
  if (!s) return '';
  const d = new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z'));
  return isNaN(d) ? String(s) : d.toLocaleString();
}
function pill(status) {
  const k = String(status || '').toLowerCase();
  return `<span class="pill ${esc(k)}">${esc(status)}</span>`;
}
function toast(msg, err) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(t._t);
  t._t = setTimeout(() => (t.className = 'toast' + (err ? ' err' : '')), 2800);
}
async function api(path, options = {}) {
  const opts = { credentials: 'same-origin', ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } };
  if (opts.body && typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);
  const r = await fetch(path, opts);
  let data = null;
  try { data = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error((data && data.error) || `Request failed (${r.status})`);
  return data;
}
function go(hash) { location.hash = hash; }

async function refreshUser() {
  try {
    const d = await api('/api/me');
    state.user = d.user;
  } catch (e) {
    state.user = null;
  }
  state.loaded = true;
}

/* ---------------- topbar ---------------- */
function topbar() {
  const u = state.user;
  const links = u
    ? `<a href="#/app">Dashboard</a>${u.role === 'admin' ? '<a href="#/admin">Admin</a>' : ''}<a href="#" data-action="logout">Sign out</a>`
    : `<a href="#/services" class="hide-m">Services</a><a href="#/login">Sign in</a><a href="#/signup" class="btn sm">Create account</a>`;
  return `<header class="topbar"><div class="wrap topbar-inner">
    <a class="brand" href="#/"><span class="brand-mark">V</span> Vazionix</a>
    <nav class="nav-links">${links}</nav>
  </div></header>`;
}

/* ---------------- landing ---------------- */
async function renderLanding(scrollServices) {
  let stats = { users: 0, orders: 0, services: 0, completed: 0 };
  let categories = [];
  try { stats = await api('/api/stats'); } catch (e) {}
  try { const d = await api('/api/services'); categories = d.categories || []; state.services = categories; } catch (e) {}

  const svcHtml = categories
    .map(
      (c) => `<div style="margin-bottom:26px">
        <h3 style="font-size:20px;margin-bottom:14px">${esc(c.name)}</h3>
        <div class="svc-grid">${c.services
          .map(
            (s) => `<div class="svc">
              <div class="svc-row"><span class="svc-name">${esc(s.name)}</span><span class="svc-rate">${money(s.rate)} / 1k</span></div>
              <div class="svc-desc">${esc(s.description)} ${s.refill ? '· <span style="color:var(--green)">Refill</span>' : ''}</div>
              <div class="svc-desc">Min ${num(s.min)} · Max ${num(s.max)}</div>
            </div>`
          )
          .join('')}</div>
      </div>`
    )
    .join('');

  app.innerHTML =
    topbar() +
    `<section class="hero wrap">
      <span class="badge">Premium SMM Panel · Immersive 3D</span>
      <h1>Social growth, <span class="grad">engineered</span> like never before.</h1>
      <p>Vazionix delivers followers, likes, views and engagement across 70+ networks with instant automated delivery and a premium dashboard.</p>
      <div class="hero-cta">
        <a class="btn" href="#/signup">Create free account</a>
        <a class="btn ghost" href="#/services">Explore services</a>
      </div>
      <div class="stats-row">
        <div class="stat"><div class="num">${num(stats.services)}+</div><div class="lbl">Active services</div></div>
        <div class="stat"><div class="num">${num(stats.orders)}</div><div class="lbl">Orders placed</div></div>
        <div class="stat"><div class="num">${num(stats.users)}</div><div class="lbl">Members</div></div>
        <div class="stat"><div class="num">${num(stats.completed)}</div><div class="lbl">Completed</div></div>
      </div>
    </section>

    <section class="section wrap" id="services">
      <div class="section-head"><h2>Our <span class="grad">price list</span></h2><p>Transparent rates per 1,000. No hidden fees. Instant delivery starts after checkout.</p></div>
      ${svcHtml || '<div class="empty">Services are loading…</div>'}
    </section>

    <section class="section wrap">
      <div class="section-head"><h2>Why <span class="grad">Vazionix</span></h2><p>A premium panel built for speed, safety and scale.</p></div>
      <div class="cards">
        <div class="card"><div class="ico">⚡</div><h3>Instant automation</h3><p>Orders launch automatically the moment you submit them. Track every order live from your dashboard.</p></div>
        <div class="card"><div class="ico">🛡️</div><h3>Refill guarantee</h3><p>Services marked Refill are topped up for free within their guarantee window.</p></div>
        <div class="card"><div class="ico">🔑</div><h3>Developer API</h3><p>One endpoint in the standard SMM v2 format. Order, check status and balance from any script.</p></div>
        <div class="card"><div class="ico">💳</div><h3>Flexible funding</h3><p>Add funds via card, crypto or local banks. Crypto top-ups can earn a bonus.</p></div>
        <div class="card"><div class="ico">🎫</div><h3>24/7 support</h3><p>Built-in ticket system with fast replies, right inside your account.</p></div>
        <div class="card"><div class="ico">📈</div><h3>Reseller ready</h3><p>Wholesale rates and a clean API make Vazionix easy to build on.</p></div>
      </div>
    </section>

    <section class="section wrap">
      <div class="section-head"><h2>How it <span class="grad">works</span></h2><p>Four steps from sign-up to results.</p></div>
      <div class="grid4">
        <div class="card"><div class="ico">1</div><h3>Create account</h3><p>Free sign-up with your email in seconds.</p></div>
        <div class="card"><div class="ico">2</div><h3>Add funds</h3><p>Top up your wallet using your preferred method.</p></div>
        <div class="card"><div class="ico">3</div><h3>Place an order</h3><p>Pick a service, paste a link and set the quantity.</p></div>
        <div class="card"><div class="ico">4</div><h3>Get results</h3><p>Watch delivery complete from your orders page.</p></div>
      </div>
    </section>

    <section class="section wrap">
      <div class="section-head"><h2>Frequently asked <span class="grad">questions</span></h2></div>
      <div class="faq">
        <details><summary>What is an SMM panel?</summary><p>An SMM panel is a self-service dashboard that sells social media marketing services such as followers, likes and views. You choose a service, paste a public link and set a quantity.</p></details>
        <details><summary>Is it safe to buy engagement?</summary><p>Yes — when a panel only needs your public link and never asks for your password. Vazionix never asks for login credentials.</p></details>
        <details><summary>How fast is delivery?</summary><p>Most services start within minutes. The service description shows the typical start time and speed.</p></details>
        <details><summary>What is a refill guarantee?</summary><p>If engagement drops below the ordered amount during the guarantee window, we top it back up for free.</p></details>
        <details><summary>Do you have an API?</summary><p>Yes. The standard SMM v2 API is available to every account from the API tab in your dashboard.</p></details>
      </div>
    </section>

    <footer class="footer"><div class="wrap footer-inner"><span>© ${new Date().getFullYear()} Vazionix. All rights reserved.</span><span>Original SMM panel build.</span></div></footer>`;

  if (scrollServices) {
    setTimeout(() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' }), 50);
  }
}

/* ---------------- auth ---------------- */
function renderAuth(mode) {
  const isLogin = mode === 'login';
  app.innerHTML =
    topbar() +
    `<div class="auth-wrap"><form class="glass auth-card" id="authForm">
      <h1>${isLogin ? 'Welcome back' : 'Create your account'}</h1>
      <div class="sub">${isLogin ? 'Sign in to open your dashboard.' : 'Start growing with Vazionix in seconds.'}</div>
      ${
        isLogin
          ? `<div class="field"><label>Email or username</label><input name="login" autocomplete="username" required /></div>`
          : `<div class="field"><label>Username</label><input name="username" autocomplete="username" required minlength="3" maxlength="24" /></div>
             <div class="field"><label>Email</label><input name="email" type="email" autocomplete="email" required /></div>`
      }
      <div class="field"><label>Password</label><input name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required minlength="6" /></div>
      <div class="err" id="authErr"></div>
      <button class="btn" style="width:100%" type="submit">${isLogin ? 'Sign in' : 'Create account'}</button>
      <div class="alt">${isLogin ? `No account yet? <a href="#/signup">Create one</a>` : `Already have an account? <a href="#/login">Sign in</a>`}</div>
    </form></div>`;

  document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('authErr');
    errEl.textContent = '';
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd.entries());
    try {
      const d = await api('/api/auth/' + (isLogin ? 'login' : 'register'), { method: 'POST', body });
      state.user = d.user;
      toast(isLogin ? 'Signed in' : 'Account created');
      go('#/app');
    } catch (err) {
      errEl.textContent = err.message;
    }
  });
}

/* ---------------- app shell (user) ---------------- */
const userTabs = [
  ['overview', '◈', 'Overview'],
  ['order', '＋', 'New Order'],
  ['orders', '☰', 'Orders'],
  ['funds', '◉', 'Add Funds'],
  ['tickets', '✉', 'Tickets'],
  ['api', '⌘', 'API'],
  ['account', '◎', 'Account'],
];

function appShell(active, tabs, mainId) {
  const u = state.user;
  return (
    topbar() +
    `<div class="shell">
      <aside class="side">
        <div class="who"><div class="n">${esc(u.username)}</div><div class="e">${esc(u.email)}</div></div>
        ${tabs
          .map(
            ([key, ico, label]) =>
              `<a class="tab ${active === key ? 'active' : ''}" href="#/${mainId}/${key}"><span>${ico}</span>${label}</a>`
          )
          .join('')}
      </aside>
      <main class="main" id="${mainId}-view"></main>
    </div>`
  );
}

async function renderApp(tab, sub) {
  if (!state.user) return go('#/login');
  tab = userTabs.some((t) => t[0] === tab) ? tab : 'overview';
  app.innerHTML = appShell(tab, userTabs, 'u');
  const view = document.getElementById('u-view');
  try {
    if (tab === 'overview') await viewOverview(view);
    else if (tab === 'order') await viewNewOrder(view);
    else if (tab === 'orders') await viewOrders(view);
    else if (tab === 'funds') await viewFunds(view);
    else if (tab === 'tickets') await viewTickets(view, sub);
    else if (tab === 'api') viewApi(view);
    else if (tab === 'account') viewAccount(view);
  } catch (e) {
    view.innerHTML = `<div class="glass pad"><div class="err">${esc(e.message)}</div></div>`;
  }
}

function ordersTable(orders, admin) {
  if (!orders.length) return '<div class="empty">No orders yet.</div>';
  return `<div class="table-wrap"><table><thead><tr>
    ${admin ? '<th>#</th><th>User</th>' : '<th>#</th>'}
    <th>Service</th><th>Link</th><th>Qty</th><th>Charge</th><th>Start</th><th>Remains</th><th>Status</th><th>Created</th>
  </tr></thead><tbody>${orders
    .map(
      (o) => `<tr>
      <td>${o.id}</td>${admin ? `<td>${esc(o.username || '')}</td>` : ''}
      <td>${esc(o.service_name)}</td>
      <td class="mono" style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(o.link)}</td>
      <td>${num(o.quantity)}</td><td>${money(o.charge)}</td>
      <td>${num(o.start_count)}</td><td>${num(o.remains)}</td>
      <td>${pill(o.status)}</td><td class="muted">${fmtDate(o.created_at)}</td>
    </tr>`
    )
    .join('')}</tbody></table></div>`;
}

async function viewOverview(view) {
  const [ordersRes, depRes] = await Promise.all([api('/api/orders'), api('/api/deposits')]);
  const orders = ordersRes.orders || [];
  const pending = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length;
  const spent = orders.reduce((a, o) => a + Number(o.charge || 0), 0);
  view.innerHTML = `
    <div class="page-head"><div><h1>Overview</h1><p>Welcome back, ${esc(state.user.username)}.</p></div>
      <a class="btn" href="#/app/order">＋ New order</a></div>
    <div class="grid4" style="margin-bottom:16px">
      <div class="balance-card" style="grid-column:span 2"><div class="cap">Wallet balance</div><div class="amt">${money(state.user.balance)}</div>
        <div class="flex" style="margin-top:14px"><a class="btn sm" href="#/app/funds">Add funds</a><a class="btn sm ghost" href="#/app/order">Place order</a></div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Total orders</div><div style="font-family:'Space Grotesk';font-size:34px;font-weight:700;margin-top:6px">${num(orders.length)}</div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Total spent</div><div style="font-family:'Space Grotesk';font-size:34px;font-weight:700;margin-top:6px">${money(spent)}</div><div class="muted" style="font-size:12.5px;margin-top:4px">${pending} active</div></div>
    </div>
    <div class="glass pad" style="margin-bottom:16px">
      <div class="flex between" style="margin-bottom:12px"><h3 style="font-size:19px">Recent orders</h3><a class="btn sm ghost" href="#/app/orders">View all</a></div>
      ${ordersTable(orders.slice(0, 8), false)}
    </div>
    <div class="glass pad">
      <h3 style="font-size:19px;margin-bottom:12px">Recent deposits</h3>
      ${
        depRes.deposits && depRes.deposits.length
          ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Method</th><th>Amount</th><th>Status</th><th>Created</th></tr></thead><tbody>${depRes.deposits
              .slice(0, 6)
              .map((d) => `<tr><td>${d.id}</td><td>${esc(d.method)}</td><td>${money(d.amount)}</td><td>${pill(d.status)}</td><td class="muted">${fmtDate(d.created_at)}</td></tr>`)
              .join('')}</tbody></table></div>`
          : '<div class="empty">No deposits yet.</div>'
      }
    </div>`;
}

async function loadServices() {
  if (state.services) return state.services;
  const d = await api('/api/services');
  state.services = d.categories || [];
  return state.services;
}

async function viewNewOrder(view) {
  const categories = await loadServices();
  if (!categories.length) {
    view.innerHTML = '<div class="page-head"><div><h1>New Order</h1></div></div><div class="glass pad"><div class="empty">No services are available right now.</div></div>';
    return;
  }
  let activeCat = categories[0].id;
  view.innerHTML = `
    <div class="page-head"><div><h1>New Order</h1><p>Pick a service, paste a public link and set the quantity.</p></div></div>
    <div class="glass pad" style="max-width:760px">
      <div class="tabs" id="catTabs">${categories.map((c) => `<button type="button" data-cat="${c.id}" class="${c.id === activeCat ? 'active' : ''}">${esc(c.name)}</button>`).join('')}</div>
      <div class="field"><label>Service</label><select id="svcSel"></select></div>
      <div class="field"><label>Link</label><input id="linkInp" placeholder="https://instagram.com/yourbrand" /></div>
      <div class="grid2">
        <div class="field"><label>Quantity</label><input id="qtyInp" type="number" min="1" step="1" /></div>
        <div class="field"><label>Charge</label><input id="chargeOut" readonly value="$0.00" /></div>
      </div>
      <div class="muted" id="svcInfo" style="font-size:13px;margin-bottom:14px"></div>
      <button class="btn" id="orderBtn" type="button">Submit order</button>
      <div class="err" id="orderErr"></div>
    </div>`;

  const svcSel = document.getElementById('svcSel');
  const qtyInp = document.getElementById('qtyInp');
  const chargeOut = document.getElementById('chargeOut');
  const svcInfo = document.getElementById('svcInfo');
  const linkInp = document.getElementById('linkInp');

  function cat() { return categories.find((c) => c.id === activeCat); }
  function svc() { return cat().services.find((s) => s.id === Number(svcSel.value)); }
  function refresh() {
    const s = svc();
    if (!s) return;
    qtyInp.min = s.min;
    qtyInp.max = s.max;
    if (!qtyInp.value) qtyInp.value = s.min;
    const q = Number(qtyInp.value || 0);
    chargeOut.value = '$' + ((s.rate * q) / 1000).toFixed(4);
    svcInfo.innerHTML = `${esc(s.description)}${s.refill ? ' · <span style="color:var(--green)">Refill</span>' : ''} · Min ${num(s.min)} · Max ${num(s.max)} · Rate ${money(s.rate)} / 1k`;
  }
  function fillServices() {
    svcSel.innerHTML = cat().services.map((s) => `<option value="${s.id}">${esc(s.name)} — $${s.rate}/1k</option>`).join('');
    qtyInp.value = '';
    refresh();
  }
  fillServices();
  svcSel.addEventListener('change', () => { qtyInp.value = ''; refresh(); });
  qtyInp.addEventListener('input', refresh);
  document.getElementById('catTabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    activeCat = Number(b.dataset.cat);
    document.querySelectorAll('#catTabs button').forEach((x) => x.classList.toggle('active', x === b));
    fillServices();
  });

  document.getElementById('orderBtn').addEventListener('click', async () => {
    const errEl = document.getElementById('orderErr');
    errEl.textContent = '';
    try {
      const r = await api('/api/orders', {
        method: 'POST',
        body: { service_id: svc().id, link: linkInp.value, quantity: Number(qtyInp.value) },
      });
      state.user.balance = r.balance;
      toast(`Order #${r.id} placed — charged ${money(r.charge)}`);
      linkInp.value = '';
      qtyInp.value = '';
      refresh();
    } catch (e) {
      errEl.textContent = e.message;
    }
  });
}

async function viewOrders(view) {
  const d = await api('/api/orders');
  view.innerHTML = `<div class="page-head"><div><h1>Orders</h1><p>All orders on your account.</p></div><a class="btn" href="#/app/order">＋ New order</a></div>
    <div class="glass pad">${ordersTable(d.orders || [], false)}</div>`;
}

async function viewFunds(view) {
  const d = await api('/api/deposits');
  const deposits = d.deposits || [];
  view.innerHTML = `
    <div class="page-head"><div><h1>Add Funds</h1><p>Top up your wallet. A deposit is credited after admin review.</p></div></div>
    <div class="grid2">
      <div class="glass pad">
        <h3 style="font-size:19px;margin-bottom:14px">New deposit</h3>
        <div class="field"><label>Method</label><select id="depMethod">
          <option>Cryptocurrency</option><option>Card</option><option>Bank Transfer</option><option>PayPal</option>
        </select></div>
        <div class="field"><label>Amount (USD)</label><input id="depAmount" type="number" min="1" step="0.01" placeholder="50" /></div>
        <div class="field"><label>Reference / TX ID (optional)</label><input id="depRef" placeholder="Payment reference" /></div>
        <button class="btn" id="depBtn" type="button">Submit deposit</button>
        <div class="err" id="depErr"></div>
      </div>
      <div class="glass pad">
        <h3 style="font-size:19px;margin-bottom:14px">Deposit history</h3>
        ${
          deposits.length
            ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Method</th><th>Amount</th><th>Status</th><th>Created</th></tr></thead><tbody>${deposits
                .map((x) => `<tr><td>${x.id}</td><td>${esc(x.method)}</td><td>${money(x.amount)}</td><td>${pill(x.status)}</td><td class="muted">${fmtDate(x.created_at)}</td></tr>`)
                .join('')}</tbody></table></div>`
            : '<div class="empty">No deposits yet.</div>'
        }
      </div>
    </div>`;
  document.getElementById('depBtn').addEventListener('click', async () => {
    const errEl = document.getElementById('depErr');
    errEl.textContent = '';
    try {
      await api('/api/deposits', {
        method: 'POST',
        body: { amount: Number(document.getElementById('depAmount').value), method: document.getElementById('depMethod').value, reference: document.getElementById('depRef').value },
      });
      toast('Deposit submitted');
      await viewFunds(view);
    } catch (e) {
      errEl.textContent = e.message;
    }
  });
}

async function viewTickets(view, sub) {
  if (sub) return renderTicketDetail(view, sub, 'app');
  const d = await api('/api/tickets');
  const tickets = d.tickets || [];
  view.innerHTML = `
    <div class="page-head"><div><h1>Support Tickets</h1><p>Get help from our team.</p></div></div>
    <div class="grid2">
      <div class="glass pad">
        <h3 style="font-size:19px;margin-bottom:14px">New ticket</h3>
        <div class="field"><label>Subject</label><input id="tkSubject" placeholder="I need help with…" /></div>
        <div class="field"><label>Priority</label><select id="tkPriority"><option>Normal</option><option>Low</option><option>High</option></select></div>
        <div class="field"><label>Message</label><textarea id="tkMessage" placeholder="Describe your issue"></textarea></div>
        <button class="btn" id="tkBtn" type="button">Create ticket</button>
        <div class="err" id="tkErr"></div>
      </div>
      <div class="glass pad">
        <h3 style="font-size:19px;margin-bottom:14px">Your tickets</h3>
        ${
          tickets.length
            ? `<div class="table-wrap"><table><thead><tr><th>#</th><th>Subject</th><th>Priority</th><th>Status</th><th></th></tr></thead><tbody>${tickets
                .map((t) => `<tr><td>${t.id}</td><td>${esc(t.subject)}</td><td>${esc(t.priority)}</td><td>${pill(t.status)}</td><td><a class="btn sm ghost" href="#/app/tickets/${t.id}">Open</a></td></tr>`)
                .join('')}</tbody></table></div>`
            : '<div class="empty">No tickets yet.</div>'
        }
      </div>
    </div>`;
  document.getElementById('tkBtn').addEventListener('click', async () => {
    const errEl = document.getElementById('tkErr');
    errEl.textContent = '';
    try {
      const r = await api('/api/tickets', {
        method: 'POST',
        body: { subject: document.getElementById('tkSubject').value, priority: document.getElementById('tkPriority').value, message: document.getElementById('tkMessage').value },
      });
      toast('Ticket created');
      go(`#/app/tickets/${r.ticket.id}`);
    } catch (e) {
      errEl.textContent = e.message;
    }
  });
}

async function renderTicketDetail(view, id, area) {
  const d = await api(`/api/tickets/${id}`);
  const t = d.ticket;
  const msgs = d.messages || [];
  const backHref = area === 'admin' ? '#/admin/tickets' : '#/app/tickets';
  view.innerHTML = `
    <div class="page-head"><div><h1>Ticket #${t.id}</h1><p>${esc(t.subject)} · ${esc(t.priority)} · ${pill(t.status)}</p></div><a class="btn ghost" href="${backHref}">Back</a></div>
    <div class="glass pad" style="max-width:820px">
      ${msgs
        .map(
          (m) => `<div class="msg ${m.is_admin ? 'admin' : ''}">
            <div class="meta">${m.is_admin ? 'Support' : 'You'} · ${fmtDate(m.created_at)}</div>
            <div>${esc(m.message)}</div>
          </div>`
        )
        .join('')}
      <div class="field" style="margin-top:14px"><label>Reply</label><textarea id="replyBox" placeholder="Write a reply"></textarea></div>
      <button class="btn" id="replyBtn" type="button">Send reply</button>
      <div class="err" id="replyErr"></div>
    </div>`;
  document.getElementById('replyBtn').addEventListener('click', async () => {
    const errEl = document.getElementById('replyErr');
    errEl.textContent = '';
    try {
      await api(`/api/tickets/${id}/messages`, { method: 'POST', body: { message: document.getElementById('replyBox').value } });
      toast('Reply sent');
      await renderTicketDetail(view, id, area);
    } catch (e) {
      errEl.textContent = e.message;
    }
  });
}

function viewApi(view) {
  const u = state.user;
  const origin = location.origin;
  view.innerHTML = `
    <div class="page-head"><div><h1>Developer API</h1><p>Standard SMM API v2. One endpoint for balance, services, orders and status.</p></div></div>
    <div class="glass pad" style="max-width:860px">
      <div class="field"><label>Endpoint</label><input readonly value="${esc(origin)}/api/v2" /></div>
      <div class="field"><label>Your API key</label><input readonly class="mono" value="${esc(u.api_key || '')}" /></div>
      <h3 style="font-size:18px;margin:18px 0 10px">Example</h3>
      <div class="codeblock">curl -X POST ${esc(origin)}/api/v2 \\
  -H "Content-Type: application/json" \\
  -d '{"key":"${esc(u.api_key || '')}","action":"services"}'

# Add an order
curl -X POST ${esc(origin)}/api/v2 \\
  -H "Content-Type: application/json" \\
  -d '{"key":"${esc(u.api_key || '')}","action":"add","service":1,"link":"https://instagram.com/yourbrand","quantity":1000}'</div>
      <h3 style="font-size:18px;margin:18px 0 10px">Actions</h3>
      <div class="muted" style="font-size:13.5px;line-height:1.8">
        <div><span class="mono">balance</span> — returns your wallet balance.</div>
        <div><span class="mono">services</span> — returns the active price list.</div>
        <div><span class="mono">add</span> — creates an order (service, link, quantity).</div>
        <div><span class="mono">status</span> — returns charge, start count, remains and status (order).</div>
      </div>
    </div>`;
}

function viewAccount(view) {
  const u = state.user;
  view.innerHTML = `
    <div class="page-head"><div><h1>Account</h1><p>Your profile details.</p></div></div>
    <div class="glass pad" style="max-width:620px">
      <div class="field"><label>Username</label><input readonly value="${esc(u.username)}" /></div>
      <div class="field"><label>Email</label><input readonly value="${esc(u.email)}" /></div>
      <div class="field"><label>Role</label><input readonly value="${esc(u.role)}" /></div>
      <div class="field"><label>Member since</label><input readonly value="${esc(fmtDate(u.created_at))}" /></div>
      <button class="btn danger" data-action="logout" type="button">Sign out</button>
    </div>`;
}

/* ---------------- admin ---------------- */
const adminTabs = [
  ['overview', '◈', 'Overview'],
  ['users', '☺', 'Users'],
  ['services', '◫', 'Services'],
  ['orders', '☰', 'Orders'],
  ['deposits', '◉', 'Deposits'],
  ['tickets', '✉', 'Tickets'],
];

async function renderAdmin(tab, sub) {
  if (!state.user) return go('#/login');
  if (state.user.role !== 'admin') return go('#/app');
  tab = adminTabs.some((t) => t[0] === tab) ? tab : 'overview';
  app.innerHTML = appShell(tab, adminTabs, 'a').replace('href="#/a/', 'href="#/admin/');
  const view = document.getElementById('a-view');
  try {
    if (tab === 'overview') await adminOverview(view);
    else if (tab === 'users') await adminUsers(view);
    else if (tab === 'services') await adminServices(view);
    else if (tab === 'orders') await adminOrders(view);
    else if (tab === 'deposits') await adminDeposits(view);
    else if (tab === 'tickets') {
      if (sub) await renderTicketDetail(view, sub, 'admin');
      else await adminTickets(view);
    }
  } catch (e) {
    view.innerHTML = `<div class="glass pad"><div class="err">${esc(e.message)}</div></div>`;
  }
}

async function adminOverview(view) {
  const s = await api('/api/admin/stats');
  view.innerHTML = `
    <div class="page-head"><div><h1>Admin Overview</h1><p>Vazionix control panel.</p></div></div>
    <div class="grid3">
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Users</div><div class="num" style="font-family:'Space Grotesk';font-size:36px;font-weight:700">${num(s.users)}</div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Orders</div><div style="font-family:'Space Grotesk';font-size:36px;font-weight:700">${num(s.orders)}</div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Services</div><div style="font-family:'Space Grotesk';font-size:36px;font-weight:700">${num(s.services)}</div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Revenue</div><div style="font-family:'Space Grotesk';font-size:36px;font-weight:700">${money(s.revenue)}</div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Pending deposits</div><div style="font-family:'Space Grotesk';font-size:36px;font-weight:700">${num(s.pending_deposits)}</div></div>
      <div class="glass pad"><div class="cap muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.08em">Open tickets</div><div style="font-family:'Space Grotesk';font-size:36px;font-weight:700">${num(s.open_tickets)}</div></div>
    </div>`;
}

async function adminUsers(view) {
  const d = await api('/api/admin/users');
  view.innerHTML = `
    <div class="page-head"><div><h1>Users</h1><p>Manage accounts, roles and balances.</p></div></div>
    <div class="glass pad"><div class="table-wrap"><table><thead><tr><th>#</th><th>Username</th><th>Email</th><th>Role</th><th>Balance</th><th>Actions</th></tr></thead><tbody>
    ${(d.users || [])
      .map(
        (u) => `<tr>
        <td>${u.id}</td><td>${esc(u.username)}</td><td>${esc(u.email)}</td>
        <td>${u.role === 'admin' ? '<span class="pill answered">admin</span>' : 'user'}</td>
        <td>${money(u.balance)}</td>
        <td><div class="flex">
          <button class="btn sm ghost" data-credit="${u.id}">+ Balance</button>
          <button class="btn sm ghost" data-role="${u.id}" data-rolenow="${u.role}">${u.role === 'admin' ? 'Make user' : 'Make admin'}</button>
        </div></td></tr>`
      )
      .join('')}
    </tbody></table></div></div>`;
  view.querySelectorAll('[data-credit]').forEach((b) =>
    b.addEventListener('click', async () => {
      const v = prompt('Add balance amount (use negative to subtract):', '10');
      if (v === null) return;
      try {
        await api(`/api/admin/users/${b.dataset.credit}`, { method: 'PATCH', body: { delta: Number(v) } });
        toast('Balance updated');
        await adminUsers(view);
      } catch (e) { toast(e.message, true); }
    })
  );
  view.querySelectorAll('[data-role]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api(`/api/admin/users/${b.dataset.role}`, { method: 'PATCH', body: { role: b.dataset.rolenow === 'admin' ? 'user' : 'admin' } });
        toast('Role updated');
        await adminUsers(view);
      } catch (e) { toast(e.message, true); }
    })
  );
}

async function adminServices(view) {
  const d = await api('/api/admin/services');
  const cats = d.categories || [];
  const services = d.services || [];
  view.innerHTML = `
    <div class="page-head"><div><h1>Services</h1><p>Add, edit and toggle services.</p></div></div>
    <div class="glass pad" style="margin-bottom:16px">
      <h3 style="font-size:18px;margin-bottom:12px">Add service</h3>
      <div class="grid3">
        <div class="field"><label>Category</label><select id="nsCat">${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Name</label><input id="nsName" placeholder="Instagram Followers" /></div>
        <div class="field"><label>Rate per 1k (USD)</label><input id="nsRate" type="number" step="0.001" min="0.001" placeholder="1.20" /></div>
        <div class="field"><label>Min</label><input id="nsMin" type="number" value="100" /></div>
        <div class="field"><label>Max</label><input id="nsMax" type="number" value="100000" /></div>
        <div class="field"><label>Description</label><input id="nsDesc" placeholder="Start 0–5 min · Speed fast" /></div>
      </div>
      <label class="muted" style="font-size:13px;display:flex;gap:8px;align-items:center;margin-bottom:12px"><input type="checkbox" id="nsRefill" style="width:auto" /> Refill guarantee</label>
      <button class="btn" id="nsBtn" type="button">Add service</button>
      <div class="err" id="nsErr"></div>
    </div>
    <div class="glass pad"><div class="table-wrap"><table><thead><tr><th>#</th><th>Category</th><th>Service</th><th>Rate/1k</th><th>Min</th><th>Max</th><th>Refill</th><th>Active</th><th>Actions</th></tr></thead><tbody>
    ${services
      .map(
        (s) => `<tr>
        <td>${s.id}</td><td>${esc(s.category)}</td><td>${esc(s.name)}</td><td>${money(s.rate)}</td>
        <td>${num(s.min)}</td><td>${num(s.max)}</td><td>${s.refill ? 'Yes' : 'No'}</td>
        <td>${s.active ? '<span class="pill completed">Active</span>' : '<span class="pill rejected">Off</span>'}</td>
        <td><div class="flex">
          <button class="btn sm ghost" data-edit="${s.id}">Edit</button>
          <button class="btn sm ghost" data-toggle="${s.id}" data-active="${s.active}">${s.active ? 'Disable' : 'Enable'}</button>
        </div></td></tr>`
      )
      .join('')}
    </tbody></table></div></div>`;

  document.getElementById('nsBtn').addEventListener('click', async () => {
    const errEl = document.getElementById('nsErr');
    errEl.textContent = '';
    try {
      await api('/api/admin/services', {
        method: 'POST',
        body: {
          category_id: Number(document.getElementById('nsCat').value),
          name: document.getElementById('nsName').value,
          rate: Number(document.getElementById('nsRate').value),
          min: Number(document.getElementById('nsMin').value),
          max: Number(document.getElementById('nsMax').value),
          description: document.getElementById('nsDesc').value,
          refill: document.getElementById('nsRefill').checked,
        },
      });
      toast('Service added');
      await adminServices(view);
    } catch (e) { errEl.textContent = e.message; }
  });
  view.querySelectorAll('[data-toggle]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api(`/api/admin/services/${b.dataset.toggle}`, { method: 'PUT', body: { active: b.dataset.active === '1' ? false : true } });
        await adminServices(view);
      } catch (e) { toast(e.message, true); }
    })
  );
  view.querySelectorAll('[data-edit]').forEach((b) =>
    b.addEventListener('click', async () => {
      const s = services.find((x) => x.id === Number(b.dataset.edit));
      const name = prompt('Service name:', s.name);
      if (name === null) return;
      const rate = prompt('Rate per 1k:', s.rate);
      if (rate === null) return;
      const min = prompt('Min:', s.min);
      if (min === null) return;
      const max = prompt('Max:', s.max);
      if (max === null) return;
      try {
        await api(`/api/admin/services/${s.id}`, { method: 'PUT', body: { name, rate: Number(rate), min: Number(min), max: Number(max) } });
        toast('Service updated');
        await adminServices(view);
      } catch (e) { toast(e.message, true); }
    })
  );
}

async function adminOrders(view) {
  const d = await api('/api/admin/orders');
  const orders = d.orders || [];
  view.innerHTML = `
    <div class="page-head"><div><h1>Orders</h1><p>Update order status and delivery counts.</p></div></div>
    <div class="glass pad"><div class="table-wrap"><table><thead><tr><th>#</th><th>User</th><th>Service</th><th>Link</th><th>Qty</th><th>Charge</th><th>Start</th><th>Remains</th><th>Status</th><th></th></tr></thead><tbody>
    ${orders
      .map(
        (o) => `<tr data-order="${o.id}">
        <td>${o.id}</td><td>${esc(o.username)}</td><td>${esc(o.service_name)}</td>
        <td class="mono" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(o.link)}</td>
        <td>${num(o.quantity)}</td><td>${money(o.charge)}</td>
        <td><input type="number" value="${o.start_count}" data-start style="width:90px;padding:7px" /></td>
        <td><input type="number" value="${o.remains}" data-remains style="width:90px;padding:7px" /></td>
        <td><select data-status style="width:130px;padding:7px">${['Pending', 'Processing', 'Completed', 'Partial', 'Cancelled'].map((x) => `<option ${x === o.status ? 'selected' : ''}>${x}</option>`).join('')}</select></td>
        <td><button class="btn sm" data-save="${o.id}">Save</button></td></tr>`
      )
      .join('')}
    </tbody></table></div></div>`;
  view.querySelectorAll('[data-save]').forEach((b) =>
    b.addEventListener('click', async () => {
      const tr = b.closest('tr');
      try {
        await api(`/api/admin/orders/${b.dataset.save}`, {
          method: 'PATCH',
          body: {
            status: tr.querySelector('[data-status]').value,
            start_count: Number(tr.querySelector('[data-start]').value),
            remains: Number(tr.querySelector('[data-remains]').value),
          },
        });
        toast('Order updated');
      } catch (e) { toast(e.message, true); }
    })
  );
}

async function adminDeposits(view) {
  const d = await api('/api/admin/deposits');
  const rows = d.deposits || [];
  view.innerHTML = `
    <div class="page-head"><div><h1>Deposits</h1><p>Approve or reject wallet top-ups.</p></div></div>
    <div class="glass pad"><div class="table-wrap"><table><thead><tr><th>#</th><th>User</th><th>Method</th><th>Amount</th><th>Reference</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>
    ${rows
      .map(
        (x) => `<tr>
        <td>${x.id}</td><td>${esc(x.username)}</td><td>${esc(x.method)}</td><td>${money(x.amount)}</td>
        <td class="mono">${esc(x.reference || '—')}</td><td>${pill(x.status)}</td><td class="muted">${fmtDate(x.created_at)}</td>
        <td><div class="flex">
          ${x.status === 'Pending' ? `<button class="btn sm ok" data-dep-ok="${x.id}">Approve</button><button class="btn sm danger" data-dep-no="${x.id}">Reject</button>` : '—'}
        </div></td></tr>`
      )
      .join('')}
    </tbody></table></div></div>`;
  view.querySelectorAll('[data-dep-ok]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api(`/api/admin/deposits/${b.dataset.depOk}`, { method: 'PATCH', body: { status: 'Completed' } });
        toast('Deposit approved');
        await adminDeposits(view);
      } catch (e) { toast(e.message, true); }
    })
  );
  view.querySelectorAll('[data-dep-no]').forEach((b) =>
    b.addEventListener('click', async () => {
      try {
        await api(`/api/admin/deposits/${b.dataset.depNo}`, { method: 'PATCH', body: { status: 'Rejected' } });
        toast('Deposit rejected');
        await adminDeposits(view);
      } catch (e) { toast(e.message, true); }
    })
  );
}

async function adminTickets(view) {
  const d = await api('/api/admin/tickets');
  const tickets = d.tickets || [];
  view.innerHTML = `
    <div class="page-head"><div><h1>Tickets</h1><p>Reply to user support tickets.</p></div></div>
    <div class="glass pad"><div class="table-wrap"><table><thead><tr><th>#</th><th>User</th><th>Subject</th><th>Priority</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>
    ${tickets
      .map(
        (t) => `<tr><td>${t.id}</td><td>${esc(t.username)}</td><td>${esc(t.subject)}</td><td>${esc(t.priority)}</td><td>${pill(t.status)}</td><td class="muted">${fmtDate(t.created_at)}</td>
        <td><a class="btn sm ghost" href="#/admin/tickets/${t.id}">Open</a></td></tr>`
      )
      .join('')}
    </tbody></table></div></div>`;
}

/* ---------------- router ---------------- */
async function route() {
  if (!state.loaded) await refreshUser();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const sec = parts[0] || 'home';
  window.scrollTo(0, 0);
  if (sec === 'home') return renderLanding(false);
  if (sec === 'services') return renderLanding(true);
  if (sec === 'login') return state.user ? go('#/app') : renderAuth('login');
  if (sec === 'signup') return state.user ? go('#/app') : renderAuth('signup');
  if (sec === 'app') return renderApp(parts[1], parts[2]);
  if (sec === 'admin') return renderAdmin(parts[1], parts[2]);
  return renderLanding(false);
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action="logout"]');
  if (!el) return;
  e.preventDefault();
  try { await api('/api/auth/logout', { method: 'POST' }); } catch (err) {}
  state.user = null;
  toast('Signed out');
  go('#/');
});

window.addEventListener('hashchange', route);
route();
