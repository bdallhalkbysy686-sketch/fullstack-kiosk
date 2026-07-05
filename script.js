/* Frontend is intentionally "dumb": every value it sends gets fully
   re-validated, re-sanitized, and re-priced on the server (backend/routes/orders.js).
   Client-side checks here are for instant UX feedback only — never trust them. */
const API = ''; // same-origin relative paths; the static site's render.yaml
                 // rewrite rule proxies /api/* to the backend service, so
                 // this works without hardcoding a backend URL here.
let categories = [], products = [], cart = [], activeCategory = 'all', selectedOrderType = 'محلي';

function clean(str, maxLen = 500) {
  if (str == null) return '';
  return DOMPurify.sanitize(String(str).slice(0, maxLen).trim(), { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}
function escapeHtml(str) { const d = document.createElement('div'); d.textContent = str || ''; return d.innerHTML; }
function toast(msg, type = 'info', ms = 4500) {
  const wrap = document.getElementById('toastWrap');
  const el = document.createElement('div'); el.className = `toast ${type}`; el.textContent = msg;
  wrap.appendChild(el); setTimeout(() => el.remove(), ms);
}

async function loadMenu() {
  try {
    const [catRes, prodRes] = await Promise.all([fetch(`${API}/api/products/categories`), fetch(`${API}/api/products/products`)]);
    if (!catRes.ok || !prodRes.ok) throw new Error('menu fetch failed');
    categories = await catRes.json();
    products = await prodRes.json();
  } catch (e) {
    toast('تعذر تحميل القائمة من السيرفر. تحقق من الاتصال.', 'error', 6000);
    categories = []; products = [];
  }
  renderCategoriesBar();
  renderProducts();
}

function renderCategoriesBar() {
  const bar = document.getElementById('catsBar');
  bar.innerHTML = '';
  const allChip = document.createElement('button');
  allChip.className = 'cat-chip' + (activeCategory === 'all' ? ' active' : '');
  allChip.textContent = 'الكل';
  allChip.onclick = () => { activeCategory = 'all'; renderCategoriesBar(); renderProducts(); };
  bar.appendChild(allChip);
  categories.forEach(c => {
    const chip = document.createElement('button');
    chip.className = 'cat-chip' + (activeCategory === c.id ? ' active' : '');
    chip.textContent = c.name;
    chip.onclick = () => { activeCategory = c.id; renderCategoriesBar(); renderProducts(); };
    bar.appendChild(chip);
  });
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  grid.innerHTML = '';
  let list = products;
  if (activeCategory !== 'all') list = list.filter(p => p.category_id === activeCategory);
  if (list.length === 0) { grid.innerHTML = `<div class="empty-state">لا توجد أصناف حاليًا</div>`; return; }
  list.forEach(p => {
    const card = document.createElement('div');
    card.className = 'card glass';
    card.innerHTML = `
      <div class="card-body">
        <div class="card-name">${escapeHtml(p.name)}</div>
        <div class="card-desc">${escapeHtml(p.description || '')}</div>
        <div class="card-foot">
          <span class="card-price">${p.price} ريال</span>
          <button class="add-btn" data-id="${p.id}">+</button>
        </div>
      </div>`;
    card.querySelector('.add-btn').onclick = () => addToCart(p);
    grid.appendChild(card);
  });
}

function addToCart(p) {
  const line = cart.find(c => c.productId === p.id);
  if (line) line.qty++;
  else cart.push({ productId: p.id, name: p.name, price: Number(p.price), qty: 1 });
  updateCartBadge();
  toast(`أُضيف ${p.name} إلى السلة`, 'success', 1800);
}
function updateCartBadge() {
  document.getElementById('cartCount').textContent = cart.reduce((a, c) => a + c.qty, 0);
}
function cartSubtotal() { return cart.reduce((a, c) => a + c.price * c.qty, 0); }

function renderCartModal() {
  const linesEl = document.getElementById('cartLines');
  linesEl.innerHTML = cart.length === 0 ? `<p style="color:var(--muted);text-align:center;">السلة فارغة</p>` : '';
  cart.forEach(line => {
    const row = document.createElement('div');
    row.className = 'cart-line';
    row.innerHTML = `<div>${escapeHtml(line.name)}</div>
      <div class="qty-ctrl"><button data-act="dec">−</button><span>${line.qty}</span><button data-act="inc">+</button></div>
      <div>${line.price * line.qty} ريال</div>`;
    row.querySelector('[data-act="inc"]').onclick = () => { line.qty++; renderCartModal(); updateCartBadge(); };
    row.querySelector('[data-act="dec"]').onclick = () => { line.qty--; if (line.qty <= 0) cart = cart.filter(c => c !== line); renderCartModal(); updateCartBadge(); };
    linesEl.appendChild(row);
  });
  document.getElementById('cartTotal').textContent = `${cartSubtotal()} ريال`;
}

function renderDynamicFields() {
  const wrap = document.getElementById('dynamicOrderFields');
  if (selectedOrderType === 'محلي') {
    wrap.innerHTML = `<div class="field"><label>اسم الزبون *</label><input id="custName"></div>
      <div class="field"><label>رقم الطاولة *</label><input id="custTable"></div>`;
  } else if (selectedOrderType === 'سفري') {
    wrap.innerHTML = `<div class="field"><label>اسم الزبون *</label><input id="custName"></div>
      <div class="field"><label>رقم الانتظار *</label><input id="custWaitNumber"></div>`;
  } else {
    wrap.innerHTML = `<div class="field"><label>اسم الزبون *</label><input id="custName"></div>
      <div class="field"><label>رقم الجوال *</label><input id="custPhone"></div>
      <div class="field"><label>العنوان *</label><input id="custAddress"></div>`;
  }
}

document.getElementById('cartFab').onclick = () => {
  renderDynamicFields(); renderCartModal();
  document.getElementById('cartOverlay').classList.add('open');
};
document.getElementById('closeCart').onclick = () => document.getElementById('cartOverlay').classList.remove('open');
document.querySelectorAll('#orderTypeBtns .type-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('#orderTypeBtns .type-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedOrderType = btn.dataset.type;
    renderDynamicFields();
  };
});

document.getElementById('submitOrderBtn').onclick = async () => {
  const btn = document.getElementById('submitOrderBtn');
  if (cart.length === 0) { toast('السلة فارغة', 'error'); return; }

  const name = clean(document.getElementById('custName')?.value, 80);
  const notes = clean(document.getElementById('custNotes').value, 300);
  const payload = { customerName: name, orderType: selectedOrderType, notes,
    items: cart.map(c => ({ productId: c.productId, qty: c.qty })) };

  if (selectedOrderType === 'محلي') payload.tableNumber = clean(document.getElementById('custTable')?.value, 20);
  if (selectedOrderType === 'سفري') payload.waitNumber = clean(document.getElementById('custWaitNumber')?.value, 20);
  if (selectedOrderType === 'توصيل') {
    payload.phone = clean(document.getElementById('custPhone')?.value, 20);
    payload.address = clean(document.getElementById('custAddress')?.value, 300);
  }
  if (!name) { toast('الرجاء إدخال اسم الزبون', 'error'); return; }

  btn.disabled = true; btn.textContent = 'جارٍ الإرسال...';
  try {
    const res = await fetch(`${API}/api/orders`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const body = await res.json();
    if (res.status === 429) { toast(body.error, 'error', 6000); return; }
    if (!res.ok) { toast(body.error || 'فشل إرسال الطلب', 'error', body.details ? 6500 : 4000); if (body.details) toast(body.details.join(' | '), 'error', 6500); return; }

    cart = []; updateCartBadge();
    document.getElementById('cartOverlay').classList.remove('open');
    toast(body.message, body.isBusy ? 'info' : 'success', 6500);
    if (body.whatsappLink) window.open(body.whatsappLink, '_blank');
  } catch (e) {
    toast('تعذر الاتصال بالسيرفر', 'error');
  } finally {
    btn.disabled = false; btn.textContent = 'إرسال الطلب';
  }
};

loadMenu();
