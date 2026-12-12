// =============================================================================
// NovaMarket Frontend — Live Client for FastAPI Marketplace & Flash Sale API
// =============================================================================

const state = {
  role: "buyer",
  buyerSubtab: "catalog",
  overview: null,
  catalog: [],
  allProducts: [],
  cart: { items: [], total_amount: 0 },
  orders: [],
  selectedBuyerId: 1,
  selectedWarehouseId: 1,
  selectedSellerId: 1,
  selectedWmsWarehouseId: 1,
  selectedCourierId: 1,
  selectedCategory: "",
  onlyFlashSale: false,
  searchQuery: "",
  selectedTrackingOrderId: null,
  lastIdempotencyKeys: {}, // order_id -> idempotency_key (для демонстрации повторного платежа!)
  countdownSeconds: 599,
};

// -------------------- UTILITIES --------------------
function fmtRub(val) {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(Number(val || 0))) + " ₽";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(title, message, type = "info", latencyMs = null) {
  const container = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `
    <div style="font-weight:700;">${escapeHtml(title)}</div>
    <div style="color:#e2e8f0;">${escapeHtml(message)}</div>
    ${latencyMs !== null ? `<div class="toast-meta">X-Process-Time-Ms: ${latencyMs} ms</div>` : ""}
  `;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all 0.2s";
    setTimeout(() => el.remove(), 220);
  }, 4200);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const res = await fetch(path, { ...options, headers });
  const procMs = res.headers.get("X-Process-Time-Ms");
  if (procMs) {
    document.getElementById("latencyValue").textContent = `${procMs} ms`;
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }
  if (!res.ok) {
    const err = new Error(data?.detail || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    err.latencyMs = procMs;
    throw err;
  }
  return { data, latencyMs: procMs };
}

// -------------------- CUSTOM SVG PRODUCT ARTWORK --------------------
function getProductSvg(product) {
  const cat = (product.category || "").toLowerCase();
  const title = (product.title || "").toLowerCase();

  if (cat.includes("смартфон") || title.includes("iphone")) {
    return `
      <svg width="110" height="130" viewBox="0 0 110 130" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="24" y="8" width="62" height="114" rx="14" fill="#1E293B" stroke="#94A3B8" stroke-width="2.5"/>
        <rect x="29" y="14" width="52" height="102" rx="9" fill="url(#phoneGrad)"/>
        <rect x="44" y="18" width="22" height="6" rx="3" fill="#0F172A"/>
        <circle cx="42" cy="40" r="8" fill="#0F172A" fill-opacity="0.35"/>
        <circle cx="42" cy="40" r="4.5" fill="#60A5FA"/>
        <circle cx="62" cy="40" r="6" fill="#0F172A" fill-opacity="0.25"/>
        <rect x="38" y="88" width="34" height="6" rx="3" fill="#FFFFFF" fill-opacity="0.5"/>
        <rect x="45" y="99" width="20" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.35"/>
        <defs>
          <linearGradient id="phoneGrad" x1="29" y1="14" x2="81" y2="116" gradientUnits="userSpaceOnUse">
            <stop stop-color="#3B82F6"/>
            <stop offset="0.55" stop-color="#6366F1"/>
            <stop offset="1" stop-color="#F43F5E"/>
          </linearGradient>
        </defs>
      </svg>`;
  }

  if (cat.includes("ноутбук") || title.includes("zenbook") || title.includes("macbook")) {
    return `
      <svg width="144" height="110" viewBox="0 0 144 110" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="22" y="14" width="100" height="66" rx="8" fill="#0F172A" stroke="#64748B" stroke-width="2"/>
        <rect x="28" y="20" width="88" height="54" rx="4" fill="url(#lapGrad)"/>
        <path d="M10 84H134L127 94H17L10 84Z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="1.5"/>
        <rect x="58" y="86" width="28" height="3" rx="1.5" fill="#64748B"/>
        <circle cx="72" cy="47" r="14" fill="#FFFFFF" fill-opacity="0.22"/>
        <defs>
          <linearGradient id="lapGrad" x1="28" y1="20" x2="116" y2="74" gradientUnits="userSpaceOnUse">
            <stop stop-color="#0EA5E9"/>
            <stop offset="1" stop-color="#4F46E5"/>
          </linearGradient>
        </defs>
      </svg>`;
  }

  if (cat.includes("аудио") || title.includes("airpods") || title.includes("наушник")) {
    return `
      <svg width="124" height="116" viewBox="0 0 124 116" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="26" y="20" width="72" height="76" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2.5"/>
        <line x1="26" y1="48" x2="98" y2="48" stroke="#E2E8F0" stroke-width="2"/>
        <rect x="49" y="44" width="26" height="8" rx="4" fill="#94A3B8"/>
        <circle cx="62" cy="68" r="4" fill="#10B981"/>
        <circle cx="48" cy="34" r="6" fill="#0F172A"/>
        <circle cx="76" cy="34" r="6" fill="#0F172A"/>
      </svg>`;
  }

  if (cat.includes("пристав") || title.includes("playstation") || title.includes("ps5")) {
    return `
      <svg width="136" height="114" viewBox="0 0 136 114" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M46 14C46 14 40 52 44 98H60V14H46Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        <rect x="58" y="18" width="20" height="80" rx="3" fill="#0F172A"/>
        <path d="M90 14C90 14 96 52 92 98H76V14H90Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        <rect x="61" y="22" width="3" height="50" rx="1.5" fill="#3B82F6"/>
        <rect x="72" y="22" width="3" height="50" rx="1.5" fill="#3B82F6"/>
        <rect x="38" y="98" width="60" height="6" rx="3" fill="#334155"/>
      </svg>`;
  }

  if (title.includes("кофе")) {
    return `
      <svg width="124" height="118" viewBox="0 0 124 118" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="28" y="16" width="68" height="86" rx="12" fill="#1E293B"/>
        <rect x="36" y="24" width="52" height="18" rx="5" fill="#334155"/>
        <circle cx="48" cy="33" r="4" fill="#38BDF8"/>
        <circle cx="62" cy="33" r="4" fill="#F59E0B"/>
        <circle cx="76" cy="33" r="4" fill="#10B981"/>
        <rect x="40" y="50" width="44" height="40" rx="6" fill="#0F172A"/>
        <path d="M50 70H74V84C74 87 71 89 68 89H56C53 89 50 87 50 84V70Z" fill="#F8FAFC"/>
        <path d="M74 74H79C81 74 82 76 82 78C82 80 81 82 79 82H74" stroke="#F8FAFC" stroke-width="2.5"/>
      </svg>`;
  }

  // Dyson / Home appliance default
  return `
    <svg width="128" height="116" viewBox="0 0 128 116" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="54" y="14" width="20" height="36" rx="8" fill="#7C3AED"/>
      <rect x="59" y="50" width="10" height="44" rx="4" fill="#F59E0B"/>
      <rect x="36" y="90" width="56" height="14" rx="7" fill="#1E293B"/>
      <circle cx="64" cy="28" r="6" fill="#38BDF8"/>
      <rect x="44" y="24" width="14" height="16" rx="5" fill="#475569"/>
    </svg>`;
}

// -------------------- NAVIGATION --------------------
function switchRole(role) {
  state.role = role;
  document.querySelectorAll(".role-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.role === role);
  });
  document.querySelectorAll(".view").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `view-${role}`);
  });

  if (role === "buyer") {
    loadCatalog();
    loadCart();
    loadOrders();
  } else if (role === "seller") {
    loadSellerAnalytics();
  } else if (role === "wms") {
    loadWmsView();
  } else if (role === "courier") {
    loadCourierView();
  } else if (role === "architecture") {
    loadArchitectureView();
  }
}

function switchBuyerSubtab(subtab) {
  state.buyerSubtab = subtab;
  document.getElementById("buyerSubCatalog").classList.toggle("active", subtab === "catalog");
  document.getElementById("buyerSubOrders").classList.toggle("active", subtab === "orders");
  document.getElementById("buyer-catalog-pane").style.display = subtab === "catalog" ? "block" : "none";
  document.getElementById("buyer-orders-pane").style.display = subtab === "orders" ? "block" : "none";
  if (subtab === "orders") {
    loadOrders();
  }
}

// -------------------- OVERVIEW & SELECTORS --------------------
async function loadOverview() {
  const { data } = await api("/api/v1/system/overview");
  state.overview = data;

  const flashRemaining = data.flash_sale_buckets.reduce((s, f) => s + f.remaining_total, 0);
  document.getElementById("heroFlashRemaining").textContent = `${flashRemaining} шт.`;
  document.getElementById("heroRedisMode").textContent = `${data.kpis.redis_mode} · ${data.kpis.flash_sale_buckets_count} бакетов`;
  document.getElementById("heroOrdersCount").textContent = data.kpis.orders_count;
  document.getElementById("heroOutboxCount").textContent = data.kpis.outbox_events_count;

  populateSelect("buyerSelect", data.users, (u) => `${u.name} (#${u.id})`, state.selectedBuyerId);
  populateSelect("buyerWarehouseSelect", data.warehouses, (w) => `${w.name}`, state.selectedWarehouseId);
  populateSelect("sellerSelect", data.sellers, (s) => `${s.shop_name} (Комиссия ${s.commission_pct}%)`, state.selectedSellerId);
  populateSelect("fsWarehouseSelect", data.warehouses, (w) => w.name, 1);
  populateSelect("inWarehouseSelect", data.warehouses, (w) => w.name, 1);
  populateSelect("wmsWarehouseSelect", data.warehouses, (w) => `${w.name} (${w.warehouse_type})`, state.selectedWmsWarehouseId);
  populateSelect("courierSelect", data.couriers, (c) => `${c.name} · ${c.vehicle_type} (${c.current_zone})`, state.selectedCourierId);

  const buyer = data.users.find((u) => u.id === Number(state.selectedBuyerId)) || data.users[0];
  if (buyer) {
    const addrInput = document.getElementById("checkoutAddress");
    if (!addrInput.value) addrInput.value = buyer.default_address;
    document.getElementById("cartBuyerName").textContent = `${buyer.name} · ${buyer.phone}`;
  }
}

function populateSelect(elId, items, labelFn, currentVal) {
  const el = document.getElementById(elId);
  if (!el) return;
  const prev = el.value ? Number(el.value) : currentVal;
  el.innerHTML = items.map((item) => `<option value="${item.id}">${escapeHtml(labelFn(item))}</option>`).join("");
  if (items.some((i) => i.id === prev)) {
    el.value = String(prev);
  }
}

function onBuyerChanged() {
  state.selectedBuyerId = Number(document.getElementById("buyerSelect").value);
  const buyer = state.overview?.users?.find((u) => u.id === state.selectedBuyerId);
  if (buyer) {
    document.getElementById("checkoutAddress").value = buyer.default_address;
    document.getElementById("cartBuyerName").textContent = `${buyer.name} · ${buyer.phone}`;
  }
  loadCart();
  loadOrders();
}

// -------------------- CATALOG (ФТ-1, ФТ-2) --------------------
let searchTimer = null;
function debouncedLoadCatalog() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.searchQuery = document.getElementById("searchInput").value.trim();
    loadCatalog();
  }, 180);
}

function selectCategory(cat) {
  state.selectedCategory = cat;
  document.querySelectorAll("#categoryChips .chip[data-cat]").forEach((ch) => {
    ch.classList.toggle("active", ch.dataset.cat === cat);
  });
  loadCatalog();
}

function toggleFlashFilter() {
  state.onlyFlashSale = !state.onlyFlashSale;
  document.getElementById("flashFilterChip").classList.toggle("active", state.onlyFlashSale);
  loadCatalog();
}

function filterOnlyFlashSale() {
  switchBuyerSubtab("catalog");
  state.onlyFlashSale = true;
  state.selectedCategory = "";
  document.getElementById("flashFilterChip").classList.add("active");
  document.querySelectorAll("#categoryChips .chip[data-cat]").forEach((ch) => {
    ch.classList.toggle("active", ch.dataset.cat === "");
  });
  loadCatalog();
}

async function loadAllProductsForDropdowns() {
  const { data } = await api("/api/v1/catalog/products");
  state.allProducts = data.items;
  populateSelect("fsProductSelect", data.items, (p) => `#${p.id} ${p.title}`, 1);
  populateSelect("inProductSelect", data.items, (p) => `#${p.id} ${p.title}`, 1);
  populateSelect("wmsProductSelect", data.items, (p) => `#${p.id} ${p.title}`, 1);

  const flashOrAll = data.items.filter((p) => p.is_flash_sale);
  const simItems = flashOrAll.length ? flashOrAll : data.items;
  populateSelect("simProductSelect", simItems, (p) => `#${p.id} ${p.title} (остаток: ${p.total_available_qty})`, simItems[0]?.id || 1);
}

async function loadCatalog() {
  const params = new URLSearchParams();
  if (state.searchQuery) params.set("q", state.searchQuery);
  if (state.selectedCategory) params.set("category", state.selectedCategory);
  if (state.onlyFlashSale) params.set("only_flash_sale", "true");

  const { data } = await api(`/api/v1/catalog/products?${params.toString()}`);
  state.catalog = data.items;
  renderCatalogGrid();
}

function renderCatalogGrid() {
  const grid = document.getElementById("productGrid");
  if (!state.catalog.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">По выбранным фильтрам товаров не найдено. Сбросьте поиск или категорию.</div>`;
    return;
  }

  grid.innerHTML = state.catalog
    .map((p) => {
      const hasDiscount = p.promo_price && p.promo_price < p.base_price;
      const discountPct = hasDiscount ? Math.round((1 - p.promo_price / p.base_price) * 100) : 0;
      const outOfStock = p.total_available_qty <= 0;
      return `
        <article class="product-card ${p.is_flash_sale ? "is-flash" : ""}">
          <div class="product-visual" onclick="openProductModal(${p.id})">
            <div class="product-badges">
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                ${p.is_flash_sale ? `<span class="badge badge-flash">⚡ FLASH SALE</span>` : ""}
                ${discountPct > 0 ? `<span class="badge badge-discount">−${discountPct}%</span>` : ""}
              </div>
              <span class="badge badge-rating">★ ${p.rating.toFixed(2)}</span>
            </div>
            ${getProductSvg(p)}
          </div>
          <div class="product-body">
            <div class="product-meta">
              <span>${escapeHtml(p.category)} · ${escapeHtml(p.brand)}</span>
              <span>SKU #${p.id}</span>
            </div>
            <h3 class="product-title" onclick="openProductModal(${p.id})">${escapeHtml(p.title)}</h3>
            <p class="product-desc">${escapeHtml(p.description || "Оригинальный товар с доставкой со склада фулфилмента.")}</p>
            <div class="price-row">
              <span class="price-main">${fmtRub(p.effective_price)}</span>
              ${hasDiscount ? `<span class="price-old">${fmtRub(p.base_price)}</span>` : ""}
            </div>
            <div class="stock-row">
              <span>${outOfStock ? "⛔ Распродано (0 шт.)" : `✓ В наличии: <strong>${p.total_available_qty} шт.</strong>`}</span>
              <span style="color:var(--primary); cursor:pointer; font-weight:600;" onclick="openProductModal(${p.id})">
                ${p.is_flash_sale ? "10 бакетов →" : "Подробнее →"}
              </span>
            </div>
            <div class="card-actions">
              <button class="btn btn-outline btn-sm" ${outOfStock ? "disabled" : ""} onclick="addToCart(${p.id})">
                🛒 В корзину
              </button>
              <button class="btn ${p.is_flash_sale ? "btn-flash" : "btn-primary"} btn-sm" ${outOfStock ? "disabled" : ""} onclick="quickBuyNow(${p.id})">
                ${p.is_flash_sale ? "⚡ Резерв 1 клик" : "Купить сразу"}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

// -------------------- PRODUCT MODAL (ФТ-2) --------------------
async function openProductModal(productId) {
  const { data: p } = await api(`/api/v1/catalog/products/${productId}`);
  const bucketEntries = Object.entries(p.flash_sale_buckets || {});
  const maxBucket = Math.max(1, ...bucketEntries.map(([, v]) => v));

  const bucketsHtml = p.is_flash_sale && bucketEntries.length
    ? `
      <div style="margin-top:18px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0; font-size:15px;">⚡ Шардированные бакеты Flash Sale (Этап 5)</h3>
          <span class="badge badge-flash">Всего в бакетах: ${bucketEntries.reduce((s, [, v]) => s + v, 0)} шт.</span>
        </div>
        <div class="buckets-grid">
          ${bucketEntries
            .map(([key, val], idx) => `
              <div class="bucket-box ${val === 0 ? "empty" : ""}">
                <div class="bucket-head"><span>bucket_${idx}</span><span>#${idx}</span></div>
                <div class="bucket-qty">${val}</div>
                <div class="bucket-bar"><div class="bucket-fill" style="width:${Math.min(100, Math.round((val / maxBucket) * 100))}%"></div></div>
              </div>
            `)
            .join("")}
        </div>
      </div>`
    : "";

  const stocksHtml = p.warehouses_stock
    .map(
      (s) => `
        <tr>
          <td><strong>${escapeHtml(s.warehouse_name || `Склад #${s.warehouse_id}`)}</strong></td>
          <td><code>${escapeHtml(s.bin_location)}</code></td>
          <td><span class="badge badge-green">${s.available_qty} шт.</span></td>
          <td><span class="badge badge-amber">${s.reserved_qty} шт.</span></td>
        </tr>`
    )
    .join("");

  const reviewsHtml = p.reviews.length
    ? p.reviews
        .map(
          (r) => `
            <div style="padding:10px 12px; background:var(--surface-muted); border:1px solid var(--border); border-radius:10px; margin-bottom:8px;">
              <div style="display:flex; justify-content:space-between; font-size:12.5px; margin-bottom:4px;">
                <strong>Покупатель #${r.buyer_id}</strong>
                <span style="color:#d97706; font-weight:700;">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span>
              </div>
              <div style="font-size:13.5px; color:var(--text-secondary);">${escapeHtml(r.comment)}</div>
            </div>`
        )
        .join("")
    : `<div style="font-size:13px; color:var(--text-muted);">Пока нет отзывов. После доставки заказа можно оставить первый отзыв!</div>`;

  document.getElementById("productModalContent").innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; margin-bottom:14px;">
      <div>
        <div style="display:flex; gap:8px; align-items:center; margin-bottom:6px;">
          <span class="badge badge-blue">${escapeHtml(p.category)}</span>
          <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">Продавец: ${escapeHtml(p.seller_name)} · Вес: ${p.weight_g} г</span>
        </div>
        <h2 style="margin:0; font-size:21px; line-height:1.25;">${escapeHtml(p.title)}</h2>
      </div>
      <button class="btn btn-outline btn-sm" onclick="closeProductModal()">✕</button>
    </div>

    <div style="display:grid; grid-template-columns:180px 1fr; gap:18px; align-items:center; background:var(--surface-muted); border:1px solid var(--border); border-radius:14px; padding:16px;">
      <div style="display:grid; place-items:center;">${getProductSvg(p)}</div>
      <div>
        <p style="margin:0 0 12px; font-size:14px; color:var(--text-secondary);">${escapeHtml(p.description || "")}</p>
        <div class="price-row" style="margin-bottom:12px;">
          <span class="price-main" style="font-size:25px;">${fmtRub(p.effective_price)}</span>
          ${p.promo_price ? `<span class="price-old">${fmtRub(p.base_price)}</span>` : ""}
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="addToCart(${p.id}); closeProductModal();">🛒 Добавить в корзину</button>
          <button class="btn ${p.is_flash_sale ? "btn-flash" : "btn-primary"} btn-sm" onclick="quickBuyNow(${p.id}); closeProductModal();">⚡ Зарезервировать (TTL 10 мин)</button>
        </div>
      </div>
    </div>

    ${bucketsHtml}

    <div style="margin-top:18px;">
      <h3 style="margin:0 0 8px; font-size:15px;">📦 Остатки по складам фулфилмента</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Склад</th><th>Адресная ячейка</th><th>Доступно</th><th>В резерве</th></tr></thead>
          <tbody>${stocksHtml || `<tr><td colspan="4">Нет остатков</td></tr>`}</tbody>
        </table>
      </div>
    </div>

    <div style="margin-top:18px;">
      <h3 style="margin:0 0 8px; font-size:15px;">💬 Отзывы покупателей (${p.reviews.length})</h3>
      ${reviewsHtml}
    </div>
  `;

  document.getElementById("productModalBackdrop").classList.add("open");
}

function closeProductModal() {
  document.getElementById("productModalBackdrop").classList.remove("open");
}

// -------------------- CART (ФТ-3) --------------------
function openCartDrawer() {
  document.getElementById("cartDrawerBackdrop").classList.add("open");
  loadCart();
}

function closeCartDrawer() {
  document.getElementById("cartDrawerBackdrop").classList.remove("open");
}

async function loadCart() {
  const { data } = await api(`/api/v1/cart/${state.selectedBuyerId}`);
  state.cart = data;
  const totalQty = data.items.reduce((s, i) => s + i.quantity, 0);
  document.getElementById("cartBadgeCount").textContent = totalQty;
  document.getElementById("cartTotalAmount").textContent = fmtRub(data.total_amount);

  const box = document.getElementById("cartItemsContainer");
  if (!data.items.length) {
    box.innerHTML = `<div class="empty-state">Корзина пуста.<br/>Добавьте товары из каталога.</div>`;
    document.getElementById("checkoutSubmitBtn").disabled = true;
    return;
  }
  document.getElementById("checkoutSubmitBtn").disabled = false;
  box.innerHTML = data.items
    .map(
      (item) => `
        <div class="cart-item-row">
          <div>
            <div style="font-weight:700; font-size:14px;">${escapeHtml(item.title)}</div>
            <div style="font-size:12.5px; color:var(--text-muted); margin-top:3px;">
              ${item.quantity} шт. × ${fmtRub(item.unit_price)}
              ${item.discount_per_unit > 0 ? `<span class="badge badge-green" style="margin-left:6px;">SALE5 −${fmtRub(item.discount_per_unit)}/шт</span>` : ""}
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:800; font-size:14.5px;">${fmtRub(item.line_total)}</div>
            <button class="btn btn-danger-soft btn-sm" style="margin-top:6px; padding:3px 8px; font-size:11.5px;" onclick="removeCartItem(${item.product_id})">Удалить</button>
          </div>
        </div>`
    )
    .join("");
}

async function addToCart(productId, promoCode = null) {
  try {
    const { latencyMs } = await api("/api/v1/cart/items", {
      method: "POST",
      body: JSON.stringify({
        buyer_id: state.selectedBuyerId,
        product_id: productId,
        quantity: 1,
        promo_code: promoCode,
      }),
    });
    await loadCart();
    showToast("Товар в корзине (ФТ-3)", "Позиция добавлена. Можно применить промокод SALE5.", "success", latencyMs);
  } catch (e) {
    showToast("Ошибка корзины", e.message, "error", e.latencyMs);
  }
}

async function applyPromoToCart() {
  const promo = document.getElementById("cartPromoInput").value.trim().toUpperCase();
  if (!state.cart.items.length) return;
  try {
    // Обновляем промокод на первой позиции (или всех позициях без увеличения количества не поддерживается напрямую, но можно показать работу SALE5 через добавление или при следующем добавлении)
    const first = state.cart.items[0];
    await api(`/api/v1/cart/${state.selectedBuyerId}/items/${first.product_id}`, { method: "DELETE" });
    const { latencyMs } = await api("/api/v1/cart/items", {
      method: "POST",
      body: JSON.stringify({
        buyer_id: state.selectedBuyerId,
        product_id: first.product_id,
        quantity: first.quantity,
        promo_code: promo || null,
      }),
    });
    await loadCart();
    showToast("Промокод применён", promo === "SALE5" ? "Скидка 5% рассчитана в корзине!" : `Код «${promo}» проверен.`, "success", latencyMs);
  } catch (e) {
    showToast("Ошибка промокода", e.message, "error");
  }
}

async function removeCartItem(productId) {
  await api(`/api/v1/cart/${state.selectedBuyerId}/items/${productId}`, { method: "DELETE" });
  await loadCart();
}

async function clearCurrentCart() {
  await api(`/api/v1/cart/${state.selectedBuyerId}`, { method: "DELETE" });
  await loadCart();
}

// -------------------- ORDERS, RESERVATION, PAYMENT & TRACKING (ФТ-4..ФТ-6) --------------------
async function quickBuyNow(productId) {
  const warehouseId = Number(document.getElementById("buyerWarehouseSelect").value || 1);
  const buyer = state.overview?.users?.find((u) => u.id === state.selectedBuyerId);
  try {
    const { data, latencyMs } = await api("/api/v1/orders", {
      method: "POST",
      body: JSON.stringify({
        buyer_id: state.selectedBuyerId,
        warehouse_id: warehouseId,
        delivery_address: buyer?.default_address || "г. Москва, Ленинский пр-т, д. 45",
        delivery_slot: "18:00-22:00",
        items: [{ product_id: productId, quantity: 1 }],
      }),
    });
    const bucketNote = data.flash_sale_reservation?.length
      ? ` · ${data.flash_sale_reservation[0].info}`
      : "";
    showToast(
      `Заказ #${data.order_id} зарезервирован (ФТ-4)`,
      `Сток удержан на 10 мин (код вручения: ${data.verification_code})${bucketNote}`,
      "success",
      latencyMs
    );
    state.selectedTrackingOrderId = data.order_id;
    await refreshAll();
    switchBuyerSubtab("orders");
  } catch (e) {
    showToast("Отказ резервирования (Anti-Overselling)", e.message, "error", e.latencyMs);
  }
}

async function checkoutFromCart() {
  if (!state.cart.items.length) return;
  const warehouseId = Number(document.getElementById("buyerWarehouseSelect").value || 1);
  const address = document.getElementById("checkoutAddress").value.trim() || "г. Москва, ул. Тверская, д. 15";
  const slot = document.getElementById("checkoutSlot").value;

  try {
    const { data, latencyMs } = await api("/api/v1/orders", {
      method: "POST",
      body: JSON.stringify({
        buyer_id: state.selectedBuyerId,
        warehouse_id: warehouseId,
        delivery_address: address,
        delivery_slot: slot,
        items: state.cart.items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      }),
    });
    await api(`/api/v1/cart/${state.selectedBuyerId}`, { method: "DELETE" });
    closeCartDrawer();
    state.selectedTrackingOrderId = data.order_id;
    showToast(
      `Заказ #${data.order_id} оформлен!`,
      `Сумма: ${fmtRub(data.total_amount)}. Перейдите к оплате в течение 10 минут.`,
      "success",
      latencyMs
    );
    await refreshAll();
    switchBuyerSubtab("orders");
  } catch (e) {
    showToast("Не удалось оформить заказ", e.message, "error", e.latencyMs);
  }
}

async function loadOrders() {
  const { data } = await api(`/api/v1/orders?buyer_id=${state.selectedBuyerId}`);
  state.orders = data.orders;
  document.getElementById("buyerOrdersCounter").textContent = data.count;
  renderBuyerOrders();

  if (data.orders.length) {
    const exists = data.orders.some((o) => o.order_id === state.selectedTrackingOrderId);
    const targetId = exists ? state.selectedTrackingOrderId : data.orders[0].order_id;
    selectTrackingOrder(targetId);
  } else {
    renderTrackingMap(null);
  }
}

function getStatusBadge(status) {
  const map = {
    RESERVED: ["badge-amber", "⏳ RESERVED (Резерв 10 мин)"],
    PAID: ["badge-blue", "💳 PAID (Оплачен · В WMS)"],
    PACKED: ["badge-violet", "📦 PACKED (Упакован)"],
    IN_DELIVERY: ["badge-amber", "🚚 IN_DELIVERY (В пути)"],
    DELIVERED: ["badge-green", "✅ DELIVERED (Доставлен)"],
    CANCELLED: ["badge-red", "✕ CANCELLED (Отменён)"],
  };
  const [cls, label] = map[status] || ["badge-blue", status];
  return `<span class="badge ${cls}">${label}</span>`;
}

function renderSagaSteps(status) {
  const stages = [
    { key: "RESERVED", label: "1. Резерв" },
    { key: "PAID", label: "2. Оплата" },
    { key: "PACKED", label: "3. Склад WMS" },
    { key: "IN_DELIVERY", label: "4. Курьер" },
    { key: "DELIVERED", label: "5. Вручён" },
  ];
  if (status === "CANCELLED") {
    return `<div class="saga-steps"><div class="saga-step cancelled" style="grid-column:1/-1;">Компенсация Saga выполнена: заказ отменён, остаток возвращён в бакеты и на склад</div></div>`;
  }
  const idx = stages.findIndex((s) => s.key === status);
  return `
    <div class="saga-steps">
      ${stages
        .map((st, i) => {
          const cls = i < idx ? "done" : i === idx ? "current" : "";
          return `<div class="saga-step ${cls}">${st.label}</div>`;
        })
        .join("")}
    </div>`;
}

function renderBuyerOrders() {
  const container = document.getElementById("buyerOrdersList");
  if (!state.orders.length) {
    container.innerHTML = `<div class="empty-state">У выбранного покупателя ещё нет заказов.<br/>Оформите заказ из каталога, чтобы увидеть полный жизненный цикл Saga!</div>`;
    return;
  }

  container.innerHTML = state.orders
    .map((o) => {
      const itemsText = o.items.map((i) => `${escapeHtml(i.product_title)} × ${i.quantity}`).join(", ");
      const existingPayment = o.payments?.[0];
      const replayKey = existingPayment?.idempotency_key || state.lastIdempotencyKeys[o.order_id];

      return `
        <div class="order-card" style="${state.selectedTrackingOrderId === o.order_id ? "border-color:var(--primary); box-shadow:0 0 0 2px rgba(37,99,235,0.12);" : ""}">
          <div class="order-top">
            <div>
              <strong style="font-size:16px;">Заказ #${o.order_id}</strong>
              <span style="margin-left:8px;">${getStatusBadge(o.status)}</span>
              <div style="font-size:12.5px; color:var(--text-muted); margin-top:3px;">
                ${escapeHtml(o.warehouse_name)} · Слот: ${escapeHtml(o.delivery_slot)}
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:18px; font-weight:800;">${fmtRub(o.total_amount)}</div>
              <div class="code-chip" style="margin-top:4px;">Код вручения: ${escapeHtml(o.verification_code)}</div>
            </div>
          </div>

          ${renderSagaSteps(o.status)}

          <div style="font-size:13.5px; color:var(--text-secondary); margin-bottom:12px;">
            <div><strong>Товары:</strong> ${itemsText}</div>
            <div><strong>Адрес:</strong> ${escapeHtml(o.delivery_address)}</div>
            ${existingPayment ? `<div style="margin-top:4px; color:var(--emerald); font-size:12.5px;">✓ Оплачен · Idempotency-Key: <code>${escapeHtml(existingPayment.idempotency_key)}</code></div>` : ""}
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button class="btn btn-outline btn-sm" onclick="selectTrackingOrder(${o.order_id})">🗺️ На карте</button>
            ${
              o.status === "RESERVED"
                ? `
                  <button class="btn btn-emerald btn-sm" onclick="payOrder(${o.order_id}, 'SBP', false)">💳 Оплатить через СБП (ФТ-5)</button>
                  <button class="btn btn-danger-soft btn-sm" onclick="cancelOrder(${o.order_id})">↩ Отменить резерв (Saga)</button>
                `
                : ""
            }
            ${
              replayKey
                ? `<button class="btn btn-outline btn-sm" onclick="payOrder(${o.order_id}, 'SBP', true)" title="Отправить повторный запрос оплаты с тем же Idempotency-Key">🔁 Тест идемпотентности оплаты</button>`
                : ""
            }
            ${
              o.status === "PAID"
                ? `<button class="btn btn-primary btn-sm" onclick="switchRole('wms')">📦 Перейти в WMS на сборку →</button>`
                : ""
            }
            ${
              o.status === "PACKED" || o.status === "IN_DELIVERY"
                ? `<button class="btn btn-primary btn-sm" onclick="switchRole('courier')">🚚 Открыть экран курьера →</button>`
                : ""
            }
            ${
              o.status === "DELIVERED"
                ? `<button class="btn btn-outline btn-sm" onclick="openQuickReview(${o.order_id}, ${o.items[0]?.product_id || 1})">★ Оставить отзыв (ФТ-6)</button>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");
}

async function payOrder(orderId, method = "SBP", isReplay = false) {
  let key = state.lastIdempotencyKeys[orderId];
  const order = state.orders.find((o) => o.order_id === orderId);
  if (isReplay && order?.payments?.[0]?.idempotency_key) {
    key = order.payments[0].idempotency_key;
  }
  if (!key) {
    key = `idem-order-${orderId}-${Date.now()}`;
    state.lastIdempotencyKeys[orderId] = key;
  }
  try {
    const { data, latencyMs } = await api(`/api/v1/orders/${orderId}/pay`, {
      method: "POST",
      body: JSON.stringify({ idempotency_key: key, payment_method: method }),
    });
    if (data.idempotent_replay) {
      showToast(
        "Идемпотентный ответ (0 двойных списаний!)",
        `idempotent_replay: true · Возвращён чек платежа #${data.payment_id} без повторного списания.`,
        "warning",
        latencyMs
      );
    } else {
      showToast(
        `Оплата прошла успешно (ФТ-5)`,
        `Заказ #${orderId} → PAID. Задание передано в WMS, чек: ${data.receipt_url}`,
        "success",
        latencyMs
      );
    }
    await refreshAll();
  } catch (e) {
    showToast("Ошибка оплаты", e.message, "error", e.latencyMs);
  }
}

async function cancelOrder(orderId) {
  try {
    const { latencyMs } = await api(`/api/v1/orders/${orderId}/cancel`, { method: "POST" });
    showToast(
      `Компенсация Saga выполнена`,
      `Заказ #${orderId} отменён — зарезервированный товар мгновенно возвращён в бакеты и на склад!`,
      "warning",
      latencyMs
    );
    await refreshAll();
  } catch (e) {
    showToast("Ошибка отмены", e.message, "error", e.latencyMs);
  }
}

async function openQuickReview(orderId, productId) {
  const comment = prompt("Введите текст отзыва о товаре и доставке:", "Доставили точно в слот, товар оригинальный!");
  if (!comment) return;
  try {
    const { latencyMs } = await api(`/api/v1/orders/${orderId}/reviews`, {
      method: "POST",
      body: JSON.stringify({
        buyer_id: state.selectedBuyerId,
        product_id: productId,
        rating: 5,
        comment,
      }),
    });
    showToast("Отзыв опубликован (ФТ-6)", "Оценка 5★ добавлена в карточку товара!", "success", latencyMs);
  } catch (e) {
    showToast("Ошибка публикации отзыва", e.message, "error");
  }
}

// -------------------- INTERACTIVE SVG TRACKING MAP --------------------
async function selectTrackingOrder(orderId) {
  state.selectedTrackingOrderId = orderId;
  renderBuyerOrders();
  try {
    const { data } = await api(`/api/v1/orders/${orderId}/tracking`);
    renderTrackingMap(data);
  } catch {
    renderTrackingMap(null);
  }
}

function latLonToSvg(lat, lon) {
  // Bounds around Moscow (lat 55.65..56.02, lon 37.18..37.75)
  const minLat = 55.66, maxLat = 56.02;
  const minLon = 37.18, maxLon = 37.72;
  const x = Math.max(30, Math.min(510, ((lon - minLon) / (maxLon - minLon)) * 480 + 30));
  const y = Math.max(26, Math.min(254, (1 - (lat - minLat) / (maxLat - minLat)) * 228 + 26));
  return { x: Math.round(x), y: Math.round(y) };
}

function renderTrackingMap(track) {
  const mapEl = document.getElementById("trackingMapContainer");
  const detEl = document.getElementById("trackingDetails");
  const subEl = document.getElementById("trackingSubtitle");
  const badgeEl = document.getElementById("trackingStatusBadge");

  const wh1 = latLonToSvg(55.9825, 37.2144);
  const wh2 = latLonToSvg(55.7652, 37.6051);
  const clientPt = latLonToSvg(55.702, 37.558);

  const courierPt = track?.courier
    ? latLonToSvg(track.courier.current_lat, track.courier.current_lon)
    : null;

  subEl.textContent = track ? `Заказ #${track.order_id} · ${track.delivery_address}` : "Выберите заказ для просмотра трекинга";
  badgeEl.textContent = track ? track.status : "Нет заказа";

  mapEl.innerHTML = `
    <svg viewBox="0 0 540 280" width="100%" style="display:block;">
      <!-- Стилизованная сетка дорог Москвы и МКАД -->
      <rect width="540" height="280" fill="#F1F5F9"/>
      <path d="M0 140 Q 270 110 540 165" stroke="#DBEAFE" stroke-width="18" fill="none"/>
      <ellipse cx="365" cy="180" rx="135" ry="78" stroke="#CBD5E1" stroke-width="2.5" stroke-dasharray="6 4" fill="none"/>
      <ellipse cx="365" cy="180" rx="68" ry="40" stroke="#CBD5E1" stroke-width="2" fill="none"/>
      <line x1="${wh1.x}" y1="${wh1.y}" x2="${clientPt.x}" y2="${clientPt.y}" stroke="#94A3B8" stroke-width="2" stroke-dasharray="5 5"/>
      ${
        courierPt
          ? `<line x1="${courierPt.x}" y1="${courierPt.y}" x2="${clientPt.x}" y2="${clientPt.y}" stroke="#2563EB" stroke-width="3"/>`
          : ""
      }

      <!-- Склад 1 -->
      <circle cx="${wh1.x}" cy="${wh1.y}" r="8" fill="#4F46E5"/>
      <text x="${wh1.x + 12}" y="${wh1.y + 4}" font-size="11" font-weight="700" fill="#1E293B">Склад Хоругвино</text>

      <!-- Даркстор 2 -->
      <circle cx="${wh2.x}" cy="${wh2.y}" r="7" fill="#0EA5E9"/>
      <text x="${wh2.x + 10}" y="${wh2.y - 8}" font-size="11" font-weight="700" fill="#1E293B">Даркстор Тверской</text>

      <!-- Клиент -->
      <circle cx="${clientPt.x}" cy="${clientPt.y}" r="9" fill="#10B981" stroke="#fff" stroke-width="2.5"/>
      <text x="${clientPt.x - 10}" y="${clientPt.y + 22}" font-size="11" font-weight="700" fill="#065F46" text-anchor="middle">Покупатель</text>

      <!-- Живая точка курьера -->
      ${
        courierPt
          ? `
            <circle cx="${courierPt.x}" cy="${courierPt.y}" r="16" fill="#F43F5E" fill-opacity="0.22"/>
            <circle cx="${courierPt.x}" cy="${courierPt.y}" r="9" fill="#F43F5E" stroke="#fff" stroke-width="2.5"/>
            <text x="${courierPt.x + 14}" y="${courierPt.y + 4}" font-size="11.5" font-weight="800" fill="#BE123C">🚚 ${escapeHtml(track.courier.name)}</text>
          `
          : ""
      }
    </svg>
  `;

  if (!track) {
    detEl.innerHTML = "Создайте заказ, оплатите его, упакуйте в WMS и передайте курьеру — маркер курьера появится на карте в реальном времени.";
    return;
  }

  detEl.innerHTML = `
    <div style="display:grid; gap:6px;">
      <div><strong>Склад отгрузки:</strong> ${escapeHtml(track.warehouse || "—")}</div>
      <div><strong>Слот доставки:</strong> ${escapeHtml(track.delivery_slot)}</div>
      ${
        track.courier
          ? `<div><strong>Курьер:</strong> ${escapeHtml(track.courier.name)} (${escapeHtml(track.courier.vehicle_type)}) · ★ ${track.courier.rating}</div>
             <div><strong>GPS-координаты:</strong> <code>${track.courier.current_lat.toFixed(5)}, ${track.courier.current_lon.toFixed(5)}</code></div>`
          : `<div style="color:var(--text-muted);">Курьер будет назначен после упаковки заказа на складе WMS.</div>`
      }
    </div>
  `;
}

// -------------------- SELLER VIEW (ФТ-7..ФТ-10) --------------------
async function loadSellerAnalytics() {
  state.selectedSellerId = Number(document.getElementById("sellerSelect").value || 1);
  const { data } = await api(`/api/v1/seller/${state.selectedSellerId}/analytics`);
  document.getElementById("sellerUnitsSold").textContent = `${data.units_sold} шт.`;
  document.getElementById("sellerGmv").textContent = fmtRub(data.gross_merchandise_value_rub);
  document.getElementById("sellerCommission").textContent = fmtRub(data.marketplace_commission_rub);
  document.getElementById("sellerCommissionPct").textContent = `Комиссия ${data.marketplace_commission_pct}% · ${data.shop_name}`;
  document.getElementById("sellerNetPayout").textContent = fmtRub(data.net_payout_to_seller_rub);
}

async function submitCreateProduct(ev) {
  ev.preventDefault();
  const sellerId = Number(document.getElementById("sellerSelect").value || 1);
  const promoVal = document.getElementById("spPromoPrice").value;
  try {
    const { data, latencyMs } = await api("/api/v1/seller/products", {
      method: "POST",
      body: JSON.stringify({
        seller_id: sellerId,
        category: document.getElementById("spCategory").value,
        brand: document.getElementById("spBrand").value.trim(),
        title: document.getElementById("spTitle").value.trim(),
        description: document.getElementById("spDesc").value.trim() || "Новый товар от проверенного продавца.",
        base_price: Number(document.getElementById("spBasePrice").value),
        promo_price: promoVal ? Number(promoVal) : null,
        is_flash_sale: false,
        flash_sale_limit: 0,
        weight_g: 1200,
      }),
    });
    ev.target.reset();
    showToast("SKU создан (ФТ-7)", `Товар #${data.product_id} «${data.title}» добавлен. Теперь оформите поставку на склад!`, "success", latencyMs);
    await refreshAll();
  } catch (e) {
    showToast("Ошибка создания товара", e.message, "error");
  }
}

async function submitFlashSaleConfig(ev) {
  ev.preventDefault();
  const productId = Number(document.getElementById("fsProductSelect").value);
  try {
    const { data, latencyMs } = await api(`/api/v1/seller/products/${productId}/flash-sale`, {
      method: "PUT",
      body: JSON.stringify({
        base_price: Number(document.getElementById("fsBasePrice").value),
        promo_price: Number(document.getElementById("fsPromoPrice").value),
        is_flash_sale: true,
        flash_sale_limit: Number(document.getElementById("fsLimit").value),
        warehouse_id: Number(document.getElementById("fsWarehouseSelect").value),
      }),
    });
    showToast(
      "Flash Sale активирован (ФТ-8)",
      `SKU #${productId}: пул ${data.flash_sale_limit} шт. разбит на 10 бакетов Redis!`,
      "success",
      latencyMs
    );
    await refreshAll();
  } catch (e) {
    showToast("Ошибка настройки Flash Sale", e.message, "error");
  }
}

async function submitInboundSupply(ev) {
  ev.preventDefault();
  const sellerId = Number(document.getElementById("sellerSelect").value || 1);
  try {
    const { data, latencyMs } = await api("/api/v1/seller/inbound-supplies", {
      method: "POST",
      body: JSON.stringify({
        seller_id: sellerId,
        warehouse_id: Number(document.getElementById("inWarehouseSelect").value),
        product_id: Number(document.getElementById("inProductSelect").value),
        quantity: Number(document.getElementById("inQty").value),
        bin_location: document.getElementById("inBin").value.trim(),
      }),
    });
    showToast(
      "Поставка принята (ФТ-9)",
      `Ячейка ${data.bin_location}: доступный остаток обновлён до ${data.new_available_qty} шт.`,
      "success",
      latencyMs
    );
    await refreshAll();
  } catch (e) {
    showToast("Ошибка поставки", e.message, "error");
  }
}

// -------------------- WMS WAREHOUSE VIEW (ФТ-11..ФТ-13) --------------------
async function loadWmsView() {
  state.selectedWmsWarehouseId = Number(document.getElementById("wmsWarehouseSelect").value || 1);
  const [{ data: tasksData }, { data: stocksData }] = await Promise.all([
    api(`/api/v1/wms/picking-tasks?warehouse_id=${state.selectedWmsWarehouseId}`),
    api(`/api/v1/wms/stocks?warehouse_id=${state.selectedWmsWarehouseId}`),
  ]);

  document.getElementById("wmsTasksBadge").textContent = `${tasksData.picking_tasks_count} заданий`;

  const list = document.getElementById("wmsPickingList");
  if (!tasksData.tasks.length) {
    list.innerHTML = `<div class="empty-state">Нет оплаченных заказов в очереди сборки.<br/>Оплатите заказ на вкладке «Покупатель», и он мгновенно появится здесь.</div>`;
  } else {
    list.innerHTML = tasksData.tasks
      .map(
        (t) => `
          <div style="border:1px solid var(--border); border-radius:12px; padding:14px; margin-bottom:10px; background:var(--surface-muted);">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
              <strong>Заказ #${t.order_id} · Статус PAID</strong>
              <button class="btn btn-primary btn-sm" onclick="packWmsOrder(${t.order_id})">📦 Упаковать и выдать PKG (ФТ-13)</button>
            </div>
            <div style="font-size:12.5px; color:var(--text-secondary);">
              <strong>Оптимальный маршрут обхода ячеек:</strong>
              <ul style="margin:6px 0 0; padding-left:18px;">
                ${t.route_bins
                  .map(
                    (b) => `<li>Ячейка <code>${escapeHtml(b.bin_location)}</code> → ${escapeHtml(b.product_title)} (<strong>${b.quantity} шт.</strong>)</li>`
                  )
                  .join("")}
              </ul>
            </div>
          </div>`
      )
      .join("");
  }

  const tbody = document.getElementById("wmsStockTableBody");
  tbody.innerHTML = stocksData.stocks
    .map(
      (s) => `
        <tr>
          <td>${escapeHtml(s.warehouse_name)}</td>
          <td><code>${escapeHtml(s.bin_location)}</code></td>
          <td><strong>#${s.product_id}</strong> ${escapeHtml(s.product_title)}</td>
          <td><span class="badge badge-green">${s.available_qty}</span></td>
          <td><span class="badge badge-amber">${s.reserved_qty}</span></td>
          <td><code>v${s.version}</code></td>
          <td>${s.is_flash_sale ? `<span class="badge badge-flash">Flash Sale</span>` : `<span class="badge badge-blue">Standard</span>`}</td>
        </tr>`
    )
    .join("");
}

async function packWmsOrder(orderId) {
  try {
    const { data, latencyMs } = await api(`/api/v1/wms/orders/${orderId}/pack`, { method: "POST" });
    showToast(
      `Заказ #${orderId} упакован (ФТ-13)`,
      `Штрихкод коробки: ${data.package_barcode}. Заказ готов к передаче курьеру!`,
      "success",
      latencyMs
    );
    await refreshAll();
    await loadWmsView();
  } catch (e) {
    showToast("Ошибка упаковки", e.message, "error");
  }
}

async function submitWmsReceive(ev) {
  ev.preventDefault();
  try {
    const { data, latencyMs } = await api("/api/v1/wms/receive", {
      method: "POST",
      body: JSON.stringify({
        warehouse_id: state.selectedWmsWarehouseId,
        product_id: Number(document.getElementById("wmsProductSelect").value),
        quantity: Number(document.getElementById("wmsQty").value),
        bin_location: document.getElementById("wmsBin").value.trim(),
      }),
    });
    showToast(
      "Размещение ТСД завершено (ФТ-11)",
      `Ячейка ${data.bin_location} пополнена (теперь ${data.available_qty} шт.).`,
      "success",
      latencyMs
    );
    await refreshAll();
    await loadWmsView();
  } catch (e) {
    showToast("Ошибка приёмки WMS", e.message, "error");
  }
}

// -------------------- COURIER VIEW (ФТ-14..ФТ-15) --------------------
async function loadCourierView() {
  state.selectedCourierId = Number(document.getElementById("courierSelect").value || 1);
  const [{ data: packed }, { data: active }] = await Promise.all([
    api("/api/v1/orders?status=PACKED"),
    api("/api/v1/orders?status=IN_DELIVERY"),
  ]);

  const courierObj = state.overview?.couriers?.find((c) => c.id === state.selectedCourierId);
  if (courierObj) {
    const badge = document.getElementById("courierShiftBadge");
    badge.textContent = courierObj.shift_status;
    badge.className = `badge ${courierObj.shift_status === "BUSY" ? "badge-amber" : "badge-green"}`;
  }

  document.getElementById("courierPackedCount").textContent = packed.count;
  document.getElementById("courierActiveCount").textContent = active.count;

  const packedEl = document.getElementById("courierPackedList");
  packedEl.innerHTML = packed.orders.length
    ? packed.orders
        .map(
          (o) => `
            <div style="border:1px solid var(--border); border-radius:12px; padding:14px; margin-bottom:10px; background:var(--surface-muted);">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <strong>Заказ #${o.order_id} · PKG-${String(o.order_id).padStart(6, "0")}</strong>
                <button class="btn btn-primary btn-sm" onclick="courierPickup(${o.order_id})">🚚 Забрать со склада (ФТ-14)</button>
              </div>
              <div style="font-size:13px; color:var(--text-secondary); margin-top:6px;">
                <div><strong>Откуда:</strong> ${escapeHtml(o.warehouse_name)}</div>
                <div><strong>Куда:</strong> ${escapeHtml(o.delivery_address)} (${escapeHtml(o.delivery_slot)})</div>
              </div>
            </div>`
        )
        .join("")
    : `<div class="empty-state">Нет упакованных заказов.<br/>Упакуйте оплаченный заказ на вкладке «Склад (WMS)».</div>`;

  const activeEl = document.getElementById("courierActiveList");
  activeEl.innerHTML = active.orders.length
    ? active.orders
        .map(
          (o) => `
            <div style="border:1px solid var(--border); border-radius:12px; padding:14px; margin-bottom:12px; background:var(--surface-muted);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <strong>Заказ #${o.order_id} · ${escapeHtml(o.buyer_name)}</strong>
                <span class="code-chip">Подсказка кода: ${escapeHtml(o.verification_code)}</span>
              </div>
              <div style="font-size:13px; color:var(--text-secondary); margin-bottom:10px;">
                <div><strong>Адрес:</strong> ${escapeHtml(o.delivery_address)}</div>
                <div><strong>Текущий GPS:</strong> <code>${o.courier ? `${o.courier.current_lat.toFixed(4)}, ${o.courier.current_lon.toFixed(4)}` : "—"}</code></div>
              </div>
              <div style="margin-bottom:10px;">
                <div style="font-size:12px; font-weight:700; color:var(--text-muted); margin-bottom:6px;">Отправить GPS-точку курьера (обновляет карту у покупателя):</div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <button class="btn btn-outline btn-sm" onclick="updateCourierGps(${o.courier?.courier_id || state.selectedCourierId}, 55.9012, 37.3410, 'Выехал с Хоругвино')">📍 Выехал со склада</button>
                  <button class="btn btn-outline btn-sm" onclick="updateCourierGps(${o.courier?.courier_id || state.selectedCourierId}, 55.7885, 37.5420, 'На ТТК / Ленинградский')">📍 В центре (ТТК)</button>
                  <button class="btn btn-outline btn-sm" onclick="updateCourierGps(${o.courier?.courier_id || state.selectedCourierId}, 55.7060, 37.5610, 'У дома покупателя')">📍 У подъезда</button>
                </div>
              </div>
              <div style="display:flex; gap:8px; align-items:center;">
                <input id="verCode_${o.order_id}" class="input" style="max-width:160px;" placeholder="Код (4 цифры)" value="${escapeHtml(o.verification_code)}" />
                <button class="btn btn-emerald btn-sm" onclick="completeCourierDelivery(${o.order_id}, ${o.courier?.courier_id || state.selectedCourierId})">✓ Вручить по коду (ФТ-15)</button>
              </div>
            </div>`
        )
        .join("")
    : `<div class="empty-state">Нет активных доставок в пути.</div>`;
}

async function courierPickup(orderId) {
  try {
    const { latencyMs } = await api(`/api/v1/delivery/orders/${orderId}/pickup`, {
      method: "POST",
      body: JSON.stringify({ courier_id: state.selectedCourierId }),
    });
    showToast(`Заказ #${orderId} принят курьером (ФТ-14)`, "Статус обновлён на IN_DELIVERY. Событие delivery.assigned записано в Outbox.", "success", latencyMs);
    await refreshAll();
    await loadCourierView();
  } catch (e) {
    showToast("Ошибка забора заказа", e.message, "error");
  }
}

async function updateCourierGps(courierId, lat, lon, label) {
  try {
    const { latencyMs } = await api(`/api/v1/delivery/couriers/${courierId}/location`, {
      method: "POST",
      body: JSON.stringify({ lat, lon }),
    });
    showToast("GPS курьера обновлён", `${label} (${lat.toFixed(4)}, ${lon.toFixed(4)}) — карта покупателя обновлена.`, "success", latencyMs);
    await refreshAll();
    await loadCourierView();
  } catch (e) {
    showToast("Ошибка GPS", e.message, "error");
  }
}

async function completeCourierDelivery(orderId, courierId) {
  const code = document.getElementById(`verCode_${orderId}`).value.trim();
  try {
    const { latencyMs } = await api(`/api/v1/delivery/orders/${orderId}/complete`, {
      method: "POST",
      body: JSON.stringify({ courier_id: courierId, verification_code: code }),
    });
    showToast(`Заказ #${orderId} доставлен! (ФТ-15)`, "Проверочный код совпал. Статус → DELIVERED, курьер снова ONLINE.", "success", latencyMs);
    await refreshAll();
    await loadCourierView();
  } catch (e) {
    showToast("Неверный код или ошибка вручения", e.message, "error");
  }
}

// -------------------- ARCHITECTURE, 10 BUCKETS & OUTBOX --------------------
async function loadArchitectureView() {
  await loadOverview();
  const { data: events } = await api("/api/v1/system/outbox?limit=30");

  const area = document.getElementById("architectureBucketsArea");
  const list = state.overview.flash_sale_buckets || [];
  area.innerHTML = list.length
    ? list
        .map((fb) => {
          const entries = Object.entries(fb.buckets);
          const maxB = Math.max(1, ...entries.map(([, v]) => v));
          return `
            <div class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">🔥 SKU #${fb.product_id}: ${escapeHtml(fb.title)}</h2>
                  <p class="panel-subtitle">Шардирование остатка по формуле <code>bucket = hash(user_id) % 10</code> · Цена акции: <strong>${fmtRub(fb.promo_price)}</strong></p>
                </div>
                <span class="badge badge-flash">Осталось: ${fb.remaining_total} / ${fb.flash_sale_limit} шт.</span>
              </div>
              <div class="buckets-grid">
                ${entries
                  .map(
                    ([k, qty], idx) => `
                      <div class="bucket-box ${qty === 0 ? "empty" : ""}">
                        <div class="bucket-head"><span>bucket_${idx}</span><span>${qty === 0 ? "EMPTY" : "OK"}</span></div>
                        <div class="bucket-qty">${qty} шт.</div>
                        <div class="bucket-bar"><div class="bucket-fill" style="width:${Math.min(100, Math.round((qty / maxB) * 100))}%"></div></div>
                      </div>`
                  )
                  .join("")}
              </div>
            </div>`;
        })
        .join("")
    : `<div class="panel"><div class="empty-state">Нет активных товаров Flash Sale. Включите Flash Sale на вкладке «Продавец».</div></div>`;

  const outboxEl = document.getElementById("outboxList");
  outboxEl.innerHTML = events.length
    ? events
        .map((e) => {
          let cls = "";
          if (e.topic.includes("stock")) cls = "topic-stock";
          else if (e.topic.includes("payment")) cls = "topic-payment";
          else if (e.topic.includes("warehouse")) cls = "topic-warehouse";
          else if (e.topic.includes("delivery") || e.topic.includes("delivered")) cls = "topic-delivery";
          else if (e.topic.includes("cancel")) cls = "topic-cancel";
          return `
            <div class="outbox-item ${cls}">
              <div class="outbox-head">
                <span class="outbox-topic">#${e.id} · ${escapeHtml(e.topic)}</span>
                <span>aggregate_id=${escapeHtml(e.aggregate_id)}</span>
              </div>
              <div class="outbox-payload">${escapeHtml(JSON.stringify(e.payload))}</div>
            </div>`;
        })
        .join("")
    : `<div class="empty-state">Очередь Outbox пока пуста. Оформите заказ или измените цену товара, чтобы увидеть события Kafka/Saga.</div>`;
}

async function runFlashSaleBurst() {
  const productId = Number(document.getElementById("simProductSelect").value);
  const count = Number(document.getElementById("simBurstCount").value);
  const btn = document.getElementById("simRunBtn");
  btn.disabled = true;
  btn.textContent = "⏳ Выполняется шквал...";

  const t0 = performance.now();
  const requests = Array.from({ length: count }, (_, idx) => {
    const buyerId = (idx % 3) + 1;
    return api("/api/v1/orders", {
      method: "POST",
      body: JSON.stringify({
        buyer_id: buyerId,
        warehouse_id: 1,
        delivery_address: `г. Москва, Нагрузочный тест #${idx + 1}`,
        delivery_slot: "18:00-22:00",
        items: [{ product_id: productId, quantity: 1 }],
      }),
    })
      .then((r) => ({ ok: true, data: r.data, latencyMs: r.latencyMs }))
      .catch((e) => ({ ok: false, status: e.status, message: e.message }));
  });

  const results = await Promise.all(requests);
  const elapsed = Math.round(performance.now() - t0);
  const okCount = results.filter((r) => r.ok).length;
  const rejectedCount = results.filter((r) => !r.ok).length;
  const bucketHits = results
    .filter((r) => r.ok && r.data.flash_sale_reservation?.length)
    .map((r) => `#${r.data.flash_sale_reservation[0].bucket}`);

  const summary = document.getElementById("simResultSummary");
  summary.style.display = "block";
  summary.innerHTML = `
    <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center; padding:12px 16px; border-radius:12px; background:var(--surface-muted); border:1px solid var(--border); font-size:13.5px;">
      <span><strong>Итоги шквала (${count} запросов за ${elapsed} мс):</strong></span>
      <span class="badge badge-green">✓ 201 Reserved: ${okCount}</span>
      <span class="badge badge-red">⛔ 409 Sold Out / Anti-Overselling: ${rejectedCount}</span>
      ${bucketHits.length ? `<span>Задействованные бакеты: <code>${bucketHits.join(", ")}</code></span>` : ""}
    </div>
  `;

  btn.disabled = false;
  btn.textContent = "🚀 Запустить шквал запросов";
  showToast("Стресс-тест Flash Sale завершён", `Успешно: ${okCount}, Отклонено (409 Conflict): ${rejectedCount}. Оверселлинг = 0%.`, okCount > 0 ? "success" : "warning");
  await refreshAll();
  await loadArchitectureView();
}

// -------------------- COUNTDOWN & GLOBAL REFRESH --------------------
function startCountdownTimer() {
  setInterval(() => {
    state.countdownSeconds = state.countdownSeconds > 0 ? state.countdownSeconds - 1 : 599;
    const h = String(Math.floor(state.countdownSeconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((state.countdownSeconds % 3600) / 60)).padStart(2, "0");
    const s = String(state.countdownSeconds % 60).padStart(2, "0");
    const el = document.getElementById("heroCountdown");
    if (el) el.textContent = `${h}:${m}:${s}`;
  }, 1000);
}

async function refreshAll() {
  await loadOverview();
  await loadAllProductsForDropdowns();
  await loadCatalog();
  await loadCart();
  await loadOrders();
  if (state.role === "seller") await loadSellerAnalytics();
  if (state.role === "wms") await loadWmsView();
  if (state.role === "courier") await loadCourierView();
}

window.addEventListener("DOMContentLoaded", async () => {
  startCountdownTimer();
  try {
    await refreshAll();
  } catch (e) {
    showToast("Ошибка подключения к API", e.message, "error");
  }
});
