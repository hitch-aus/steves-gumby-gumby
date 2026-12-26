/* Steve's Gumby Gumby — basket & order form.
   No server: the order is emailed to us through Formspree. Nothing is paid online —
   customers pay when they receive their order (we send our own invoice).
   Golden rule: only say "order sent" when Formspree answers OK. */
(() => {
  const FORM_URL = 'https://formspree.io/f/mojpvykn';
  const ORDER_EMAIL = 'orders@stevesgumbygumby.com';
  const PHONE = '0400 508 309';
  const TERMS_DAYS = 14;
  const MAX_QTY = 10;
  // Prices here must match the product cards in index.html (and its structured data).
  const PRODUCTS = {
    'gumby-gumby': { name: 'Gumby Gumby', unit: '200 capsule pack', price: 4000 },
    'garlic-olive-leaf': { name: 'Garlic & Olive Leaf', unit: '200 capsule pack', price: 3000 },
    'turmeric-blend': { name: 'Turmeric blend', unit: '200 capsule pack', price: 3500 },
  };
  const DELIVERY = {
    post: { label: 'Postage within Australia', price: 1000, needsAddress: true },
    pickup: { label: 'Local pickup, Rubyvale QLD', price: 0, needsAddress: false },
  };
  const STATES = ['QLD', 'NSW', 'VIC', 'TAS', 'SA', 'WA', 'NT', 'ACT'];
  const BASKET = 'sgg-basket-v1', DETAILS = 'sgg-details-v1', ATTEMPT = 'sgg-attempt-v1';
  // Kept on the customer's own device only (never sent anywhere until they order).
  const REMEMBER = 'sgg-remember-v1', LAST = 'sgg-last-order-v1';

  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null && k !== false)); return e; };
  const money = (c) => (c / 100).toLocaleString('en-AU', { style: 'currency', currency: 'AUD' });
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const track = (name, data) => { try { window.umami?.track(name, data); } catch {} };
  const contactHtml = `call or text <a href="tel:0400508309">${PHONE}</a>, or email <a href="mailto:${ORDER_EMAIL}">${ORDER_EMAIL}</a>`;

  /* ---------- basket ---------- */
  const basket = () => load(BASKET, []).filter((l) => l && PRODUCTS[l.sku] && l.qty > 0).map((l) => ({ sku: l.sku, qty: Math.min(l.qty, MAX_QTY) }));
  const setBasket = (b) => { save(BASKET, b.length ? b : null); renderCount(); };
  const count = () => basket().reduce((s, l) => s + l.qty, 0);
  const subtotal = (b) => b.reduce((s, l) => s + PRODUCTS[l.sku].price * l.qty, 0);
  const dollars = (c) => Math.round(c) / 100;
  const lastOrder = () => { const o = load(LAST, null); const lines = (o?.lines || []).filter((l) => PRODUCTS[l.sku] && l.qty > 0); return lines.length ? { ...o, lines } : null; };
  function orderAgain(from) {
    const o = lastOrder(); if (!o) return;
    o.lines.forEach((l) => add(l.sku, l.qty));
    track('Order Again', { from, items: o.lines.reduce((s, l) => s + l.qty, 0) });
    location.href = '/order.html';
  }
  function add(sku, qty) {
    const b = basket(), l = b.find((x) => x.sku === sku);
    if (l) l.qty = Math.min(l.qty + qty, MAX_QTY); else b.push({ sku, qty: Math.min(qty, MAX_QTY) });
    setBasket(b);
  }

  /* ---------- header link (every page) ---------- */
  const link = h('a', { href: '/order.html', className: 'basket-link' });
  function renderCount() {
    const n = count();
    link.innerHTML = 'Basket' + (n ? ` <span class="basket-n">${n}</span>` : '');
    link.setAttribute('aria-label', n ? `Basket, ${n} item${n > 1 ? 's' : ''}` : 'Basket');
  }
  $('.topbar .nav')?.append(link);
  renderCount();
  addEventListener('storage', (e) => { if (e.key === BASKET) { renderCount(); if (root && !done) render(); } });

  /* ---------- contact form stats (home + Gumby pages) ---------- */
  document.querySelectorAll('.contact-form').forEach((cf) => {
    cf.addEventListener('focusin', () => track('Contact Form Started', { page: location.pathname }), { once: true });
    cf.elements.enquiry_type?.addEventListener('change', (e) => e.target.value && track('Enquiry Type Selected', { type: e.target.value }));
    cf.elements.product?.addEventListener('change', (e) => e.target.value && track('Product Selected', { product: e.target.value }));
  });

  /* ---------- "Order now" links (e.g. Gumby Gumby page): add one and open the basket ---------- */
  document.querySelectorAll('[data-add-sku]').forEach((a) => {
    const p = PRODUCTS[a.dataset.addSku]; if (!p) return;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      add(a.dataset.addSku, 1);
      track('Add to Basket', { product: p.name, qty: 1, value: dollars(p.price), from: location.pathname });
      location.href = '/order.html';
    });
  });

  /* ---------- product cards (home page) ---------- */
  document.querySelectorAll('[data-sku]').forEach((card) => {
    const sku = card.dataset.sku, p = PRODUCTS[sku];
    const copy = card.querySelector('.flip-card-front .product-copy');
    if (!p || !copy) return;
    const qty = h('select', { className: 'buy-qty', ariaLabel: `Quantity of ${p.name}` },
      ...Array.from({ length: MAX_QTY }, (_, i) => h('option', { value: i + 1, textContent: i + 1 })));
    const btn = h('button', { type: 'button', className: 'buy-add', textContent: 'Add to basket' });
    const note = h('p', { className: 'buy-note', role: 'status' });
    btn.addEventListener('click', () => {
      add(sku, +qty.value);
      track('Add to Basket', { product: p.name, qty: +qty.value, value: dollars(p.price * +qty.value) });
      note.innerHTML = 'Added. <a href="/order.html">View basket &rarr;</a>';
    });
    const row = h('div', { className: 'buy' }, qty, btn);
    // Clicking a card flips it; keep the buy controls from doing that.
    [row, note].forEach((el) => el.addEventListener('click', (e) => e.stopPropagation()));
    copy.querySelector('.flip-toggle').before(row, note);
  });

  const products = $('#products .product-meta');
  const prev = lastOrder();
  if (products && prev && !count()) {
    products.after(h('div', { className: 'reorder' },
      h('p', {}, h('strong', {}, 'Welcome back. '), 'Your last order: ', prev.lines.map((l) => `${l.qty} × ${PRODUCTS[l.sku].name}`).join(', ') + '.'),
      h('button', { type: 'button', className: 'buy-add', textContent: 'Order the same again', onclick: () => orderAgain('home') })));
  }

  /* ---------- order page ---------- */
  const root = $('#shop');
  let form = null, sending = false, done = null;

  const field = (label, control, hint) => h('label', { className: 'shop-field' }, h('span', {}, label), control, hint && h('small', {}, hint));
  const input = (name, props = {}) => h('input', { name, ...props });

  function buildForm() {
    form = h('form', { className: 'shop-form', noValidate: true });
    form.append(
      h('h2', {}, 'Your details'),
      field('Full name', input('name', { autocomplete: 'name', required: true, maxLength: 120 })),
      h('div', { className: 'shop-cols two' },
        field('Email', input('email', { type: 'email', autocomplete: 'email', required: true, maxLength: 200 })),
        field('Phone', input('phone', { type: 'tel', autocomplete: 'tel', required: true, maxLength: 40 }))),
      h('h2', {}, 'Delivery'),
      h('div', { className: 'shop-options' }, ...Object.entries(DELIVERY).map(([code, d], i) =>
        h('label', { className: 'shop-radio' }, input('delivery', { type: 'radio', value: code, checked: i === 0 }),
          h('span', {}, d.label, !d.needsAddress && h('small', {}, 'We’ll contact you to arrange a time.')), h('strong', {}, d.price ? money(d.price) : 'Free')))),
      h('p', { className: 'shop-hint' }, 'Outside Australia? ', h('a', { href: '/#contact' }, 'Contact us'), ' and we’re happy to arrange international shipping.'),
      h('fieldset', { className: 'shop-address' }, h('legend', {}, 'Delivery address'),
        field('Address', input('line1', { autocomplete: 'address-line1', maxLength: 200 })),
        field('Address line 2 (optional)', input('line2', { autocomplete: 'address-line2', maxLength: 200 })),
        h('div', { className: 'shop-cols' },
          field('Suburb / town', input('suburb', { autocomplete: 'address-level2', maxLength: 100 })),
          field('State', h('select', { name: 'state', autocomplete: 'address-level1' }, ...STATES.map((s) => h('option', { value: s, textContent: s })))),
          field('Postcode', input('postcode', { autocomplete: 'postal-code', inputMode: 'numeric', maxLength: 4 })))),
      field('Note for us (optional)', h('textarea', { name: 'note', rows: 3, maxLength: 1000 })),
      h('label', { className: 'shop-check shop-remember' }, input('remember', { type: 'checkbox', checked: true }),
        h('span', {}, 'Remember my details on this device for next time', h('small', {}, 'Saved only in this browser. Untick on a shared computer.'))),
      h('div', { className: 'shop-hp', ariaHidden: 'true' }, h('label', {}, 'Leave this empty', input('_gotcha', { tabIndex: -1, autocomplete: 'off' }))),
      h('section', { className: 'shop-pay' },
        h('h2', {}, 'Payment'),
        h('p', { className: 'shop-pay-h' }, 'Pay when you receive your order'),
        h('p', {}, `No payment is taken online. We’ll send you an invoice with your order. Please pay within ${TERMS_DAYS} days of receiving it.`),
        h('label', { className: 'shop-check' }, input('acceptTerms', { type: 'checkbox' }), h('span', {}, `I understand payment is due within ${TERMS_DAYS} days of receiving my order.`))),
      h('p', { className: 'shop-error', role: 'alert' }),
      h('button', { type: 'submit', className: 'shop-submit' }, 'Send order'));
    const saved = load(DETAILS, null) || load(REMEMBER, null);
    if (load(REMEMBER, null)) form.prepend(h('p', { className: 'shop-hint shop-welcome' }, 'Welcome back. We’ve filled in your details from last time. ',
      h('button', { type: 'button', className: 'shop-forget', textContent: 'Forget my details', onclick: forget })));
    if (saved) for (const [k, v] of Object.entries(saved)) {
      const el = form.elements[k]; if (!el || typeof v !== 'string') continue;
      if (el instanceof RadioNodeList) { const r = [...el].find((x) => x.value === v); if (r) r.checked = true; } else el.value = v;
    }
    form.addEventListener('input', () => save(DETAILS, details()));
    form.addEventListener('change', (e) => {
      if (e.target.name === 'delivery') track('Delivery Chosen', { delivery: e.target.value });
      syncAddress(); renderTotals();
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    syncAddress();
  }
  function forget() {
    save(REMEMBER, null); save(DETAILS, null); save(LAST, null);
    track('Forget Details');
    form = null; render();
  }
  const details = () => Object.fromEntries(['name', 'email', 'phone', 'delivery', 'line1', 'line2', 'suburb', 'state', 'postcode', 'note'].map((k) => [k, form.elements[k].value]));
  const delivery = () => DELIVERY[form?.elements.delivery.value] || DELIVERY.post;
  function syncAddress() { $('.shop-address', form).hidden = !delivery().needsAddress; }

  function renderLines(b) {
    return h('div', { className: 'shop-lines' }, ...b.map((l) => {
      const p = PRODUCTS[l.sku];
      const sel = h('select', { ariaLabel: `Quantity of ${p.name}`, disabled: sending, onchange: () => { setBasket(basket().map((x) => (x.sku === l.sku ? { ...x, qty: +sel.value } : x))); render(); } },
        ...Array.from({ length: MAX_QTY }, (_, i) => h('option', { value: i + 1, textContent: i + 1, selected: i + 1 === l.qty })));
      return h('div', { className: 'shop-line' },
        h('div', { className: 'shop-line-name' }, h('strong', {}, p.name), h('small', {}, `${p.unit} · ${money(p.price)}`)),
        sel, h('span', { className: 'shop-amt' }, money(p.price * l.qty)),
        h('button', { type: 'button', className: 'shop-remove', disabled: sending, textContent: 'Remove', ariaLabel: `Remove ${p.name}`, onclick: () => { track('Remove from Basket', { product: p.name }); setBasket(basket().filter((x) => x.sku !== l.sku)); render(); } }));
    }));
  }
  function renderTotals() {
    const t = $('.shop-totals', root); if (!t) return;
    const b = basket(), d = delivery(), sub = subtotal(b);
    t.replaceChildren(
      h('p', {}, h('span', {}, 'Subtotal'), h('span', {}, money(sub))),
      h('p', {}, h('span', {}, d.needsAddress ? 'Postage' : 'Pickup'), h('span', {}, d.price ? money(d.price) : 'Free')),
      h('p', { className: 'shop-total' }, h('span', {}, 'Total'), h('span', {}, money(sub + d.price))),
      h('small', {}, 'Nothing is paid now.'));
  }
  function render() {
    if (done) return renderDone();
    const b = basket();
    if (!form) buildForm();
    root.replaceChildren(h('h1', { className: 'section-title' }, 'Your basket'));
    if (!b.length) {
      const o = lastOrder();
      root.append(h('div', { className: 'shop-empty' }, h('p', {}, 'Your basket is empty.'),
        o && h('p', {}, 'Your last order: ', o.lines.map((l) => `${l.qty} × ${PRODUCTS[l.sku].name}`).join(', ') + '.'),
        h('div', { className: 'shop-empty-actions' },
          o && h('button', { type: 'button', className: 'btn btn-primary', textContent: 'Order the same again', onclick: () => orderAgain('basket') }),
          h('a', { href: '/#products', className: o ? 'btn btn-outline' : 'btn btn-primary' }, 'View products'))));
      return;
    }
    root.append(h('div', { className: 'shop-grid' },
      h('div', { className: 'shop-summary' }, h('h2', {}, 'Order summary'), renderLines(b), h('div', { className: 'shop-totals' })),
      form));
    renderTotals();
    const btn = $('.shop-submit', form);
    btn.disabled = sending; btn.textContent = sending ? 'Sending your order…' : 'Send order';
  }
  function renderDone() {
    const c = done;
    root.replaceChildren(h('div', { className: 'shop-done' },
      h('h1', { className: 'section-title' }, 'Thank you'),
      h('p', { className: 'shop-lead' }, 'Your order has been sent to us.'),
      h('p', { className: 'shop-ordno' }, `Order ${c.orderNumber}`),
      h('div', { className: 'shop-summary' }, h('h2', {}, 'Your order'),
        h('div', { className: 'shop-lines' }, ...c.lines.map((l) => h('div', { className: 'shop-line done' }, h('div', { className: 'shop-line-name' }, h('strong', {}, `${l.qty} × ${l.name}`), h('small', {}, l.unit)), h('span', { className: 'shop-amt' }, money(l.price * l.qty))))),
        h('div', { className: 'shop-totals' },
          h('p', {}, h('span', {}, c.deliveryLabel), h('span', {}, c.deliveryPrice ? money(c.deliveryPrice) : 'Free')),
          h('p', { className: 'shop-total' }, h('span', {}, 'Total'), h('span', {}, money(c.total))))),
      h('p', {}, c.pickup
        ? 'We’ll be in touch to confirm your order and arrange a pickup time in Rubyvale.'
        : 'We’ll be in touch to confirm your order, and let you know when it’s on its way.'),
      h('p', {}, `No payment is needed now. We’ll send you an invoice with your order. Please pay within ${TERMS_DAYS} days of receiving it.`),
      h('p', { className: 'shop-muted', innerHTML: `Questions about your order? Please ${contactHtml} and quote your order number.` }),
      h('a', { href: '/', className: 'btn btn-primary' }, 'Back to home')));
    scrollTo({ top: 0 });
  }

  /* ---------- send ---------- */
  function showError(msg) { const e = $('.shop-error', form); if (typeof msg === 'string') e.textContent = msg; else e.replaceChildren(msg); if (msg) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  // Readable order number, e.g. SGG-261224-K7Q3. The same details keep the same number, so a retry is easy to spot.
  function newOrderNumber() {
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(4));
    return `SGG-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${[...r].map((x) => abc[x % abc.length]).join('')}`;
  }
  function mailtoLink(text) {
    return h('a', { href: `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent('Order request')}&body=${encodeURIComponent(text)}` }, 'email your order to us');
  }

  async function submit() {
    if (sending) return;
    const f = form.elements, d = details(), b = basket(), dl = delivery();
    const missing = !d.name.trim() ? 'your name' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()) ? 'a valid email address' : !d.phone.trim() ? 'a phone number'
      : dl.needsAddress && (!d.line1.trim() || !d.suburb.trim() || !/^\d{4}$/.test(d.postcode.trim())) ? 'your full delivery address (address, suburb and 4-digit postcode)' : null;
    if (!b.length) return showError('Your basket is empty.');
    if (missing) { track('Order Form Problem', { problem: missing.split(' (')[0] }); return showError(`Please enter ${missing}.`); }
    if (!f.acceptTerms.checked) { track('Order Form Problem', { problem: 'payment terms box' }); return showError('Please tick the box to confirm the payment terms.'); }

    const lines = b.map((l) => ({ ...PRODUCTS[l.sku], sku: l.sku, qty: l.qty }));
    const sub = subtotal(b), total = sub + dl.price;
    const address = dl.needsAddress ? [d.line1, d.line2, `${d.suburb} ${d.state} ${d.postcode}`].map((x) => x.trim()).filter(Boolean).join('\n') : '';
    const fingerprint = JSON.stringify({ lines, d });
    let attempt = load(ATTEMPT, null);
    if (!attempt || attempt.fingerprint !== fingerprint) { attempt = { orderNumber: newOrderNumber(), fingerprint }; save(ATTEMPT, attempt); }
    const itemsText = lines.map((l) => `${l.qty} × ${l.name} (${l.unit}) @ ${money(l.price)} = ${money(l.price * l.qty)}`).join('\n');
    const payload = {
      _subject: `New website order ${attempt.orderNumber}: ${money(total)} from ${d.name.trim()}`,
      _replyto: d.email.trim(),
      _gotcha: f._gotcha.value,
      form: 'order',
      'Order number': attempt.orderNumber,
      Items: itemsText,
      Subtotal: money(sub),
      Delivery: `${dl.label}: ${dl.price ? money(dl.price) : 'Free'}`,
      Total: money(total),
      Payment: `Pay on receipt, within ${TERMS_DAYS} days. Customer agreed to the payment terms.`,
      Name: d.name.trim(), email: d.email.trim(), Phone: d.phone.trim(),
      'Delivery address': address || 'Pickup, Rubyvale QLD',
      Note: d.note.trim() || '-',
    };

    const stats = { items: lines.reduce((s, l) => s + l.qty, 0), value: dollars(total), delivery: form.elements.delivery.value };
    track('Send Order Clicked', stats);
    sending = true; showError(''); render();
    let ok = false, status = 0;
    for (const wait of [0, 2000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
      try {
        const r = await fetch(FORM_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload), signal: ac.signal });
        status = r.status; ok = r.ok;
      } catch { status = 0; } finally { clearTimeout(t); }
      if (ok || (status >= 400 && status < 500)) break; // a definite answer
    }
    sending = false;

    if (ok) {
      done = { orderNumber: attempt.orderNumber, lines, deliveryLabel: dl.label, deliveryPrice: dl.price, total, pickup: !dl.needsAddress };
      // revenue + currency feed Umami's Revenue report
      track('Order Sent', { ...stats, revenue: dollars(total), currency: 'AUD', returning: !!lastOrder() });
      save(LAST, { date: new Date().toISOString().slice(0, 10), lines: b });
      if (f.remember.checked) { const { note, ...keep } = d; save(REMEMBER, keep); } else { save(REMEMBER, null); save(LAST, null); }
      save(ATTEMPT, null); save(DETAILS, null); setBasket([]); form = null;
      return render();
    }
    track('Order Failed', { status: String(status) });
    render();
    const text = [`Hello, I’d like to place this order (${attempt.orderNumber}):`, '', itemsText, '', `Delivery: ${dl.label}`, `Total: ${money(total)}`, '',
      `Name: ${d.name}`, `Phone: ${d.phone}`, address ? `Address: ${address.replace(/\n/g, ', ')}` : '', d.note ? `Note: ${d.note}` : ''].filter((x) => x !== '').join('\n');
    showError(h('span', {}, 'Sorry, your order could ', h('strong', {}, 'not'), ' be sent. Your basket is saved. Please try ', h('em', {}, 'Send order'), ' again in a moment, or ', mailtoLink(text), ` and we’ll confirm it personally. You can also call or text ${PHONE}.`));
  }

  if (root) {
    const b = basket();
    if (b.length) track('Basket Opened', { items: b.reduce((s, l) => s + l.qty, 0), value: dollars(subtotal(b)) });
    render();
  }
})();
