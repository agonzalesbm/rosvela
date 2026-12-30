import { supabase, isConfigured, formatPrice, categoryLabel, escapeHtml } from './supabase.js';
import { WHATSAPP_NUMBER, CATEGORIES } from './config.js';

const $ = (sel) => document.querySelector(sel);

const state = {
  products: [],
  filter: 'all',
};

const NEW_DAYS = 14;

// ---------- WhatsApp ----------
function wppLink(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

function productWppLink(p) {
  const url = `${location.origin}${location.pathname}#p=${p.id}`;
  return wppLink(
    `¡Hola Rosvela! 🌸 Me interesa este producto:\n\n` +
    `*${p.name}*\n` +
    `Precio: ${formatPrice(p.price)}\n` +
    (p.sizes ? `Tallas: ${p.sizes}\n` : '') +
    `\n${url}\n\n¿Está disponible?`
  );
}

function setupStaticLinks() {
  const general = wppLink('¡Hola Rosvela! 🌸 Quisiera hacer una consulta.');
  ['#headerWpp', '#heroWppBtn', '#ctaWppBtn', '#footerWpp', '#floatWpp'].forEach((id) => {
    const el = $(id);
    if (el) el.href = general;
  });

  $('#year').textContent = new Date().getFullYear();
  const statCategories = $('#statCategories');
  if (statCategories) statCategories.textContent = CATEGORIES.length;

  $('#footerCategories').innerHTML = CATEGORIES.map(
    (c) => `<li><button type="button" data-cat="${c.id}">${c.label}</button></li>`
  ).join('');
  $('#footerCategories').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    setFilter(btn.dataset.cat);
    $('#coleccion').scrollIntoView({ behavior: 'smooth' });
  });
}

// ---------- Render ----------
function renderSkeleton(n = 8) {
  $('#productGrid').innerHTML = Array.from({ length: n }, () => `
    <div class="card skeleton" aria-hidden="true">
      <div class="card-media"></div>
      <div class="sk-line w-25"></div>
      <div class="sk-line w-70"></div>
      <div class="sk-line w-40"></div>
    </div>`).join('');
}

function renderFilters() {
  const counts = state.products.reduce((acc, p) => {
    acc[p.category] = (acc[p.category] || 0) + 1;
    return acc;
  }, {});

  const items = [{ id: 'all', label: 'Todo', count: state.products.length }]
    .concat(CATEGORIES.map((c) => ({ ...c, count: counts[c.id] || 0 })));

  $('#filters').innerHTML = items.map((c) => `
    <button class="chip ${state.filter === c.id ? 'active' : ''}" role="tab"
      aria-selected="${state.filter === c.id}" data-filter="${c.id}" id="filter-${c.id}">
      ${c.label}<span class="count">${c.count}</span>
    </button>`).join('');
}

function isNew(p) {
  return Date.now() - new Date(p.created_at).getTime() < NEW_DAYS * 864e5;
}

function cardTemplate(p, i) {
  const badge = !p.available
    ? `<span class="badge badge-soldout">Agotado</span>`
    : isNew(p) ? `<span class="badge badge-new">Nuevo</span>` : '';

  return `
    <article class="card ${p.available ? '' : 'soldout'}" data-id="${p.id}" tabindex="0"
      style="animation-delay:${Math.min(i, 12) * 60}ms" aria-label="${escapeHtml(p.name)}">
      <div class="card-media">
        ${badge}
        <img src="${escapeHtml(p.image_url || 'assets/hero.jpg')}" alt="${escapeHtml(p.name)}" loading="lazy">
        <div class="card-actions">
          <button class="btn btn-light" data-action="view">Ver detalle</button>
          <a class="btn btn-wpp" href="${productWppLink(p)}" target="_blank" rel="noopener"
             data-action="wpp" aria-label="Pedir ${escapeHtml(p.name)} por WhatsApp">
            <svg><use href="#i-wpp"/></svg>
          </a>
        </div>
      </div>
      <div class="card-info">
        <div class="card-cat">${categoryLabel(p.category)}</div>
        <h3 class="card-name">${escapeHtml(p.name)}</h3>
        <div class="card-price">${formatPrice(p.price)}</div>
      </div>
    </article>`;
}

function renderProducts() {
  const list = state.filter === 'all'
    ? state.products
    : state.products.filter((p) => p.category === state.filter);

  if (!list.length) {
    $('#productGrid').innerHTML = `
      <div class="empty">
        <h3>Muy pronto</h3>
        <p>Estamos preparando nuevas piezas para esta categoría. Escríbenos por WhatsApp si buscas algo en especial.</p>
      </div>`;
    return;
  }
  $('#productGrid').innerHTML = list.map(cardTemplate).join('');
}

function setFilter(id) {
  state.filter = id;
  renderFilters();
  renderProducts();
}

// ---------- Modal ----------
const modal = $('#productModal');
let lastFocus = null;

function openModal(p) {
  lastFocus = document.activeElement;
  $('#pmImage').src = p.image_url || 'assets/hero.jpg';
  $('#pmImage').alt = p.name;
  $('#pmCategory').textContent = categoryLabel(p.category);
  $('#pmTitle').textContent = p.name;
  $('#pmPrice').textContent = formatPrice(p.price);
  $('#pmDesc').textContent = p.description || '';
  $('#pmDesc').hidden = !p.description;

  const sizes = (p.sizes || '').split(',').map((s) => s.trim()).filter(Boolean);
  $('#pmSizesWrap').hidden = !sizes.length;
  $('#pmSizes').innerHTML = sizes.map((s) => `<span>${escapeHtml(s)}</span>`).join('');

  $('#pmStatus').textContent = p.available ? 'Disponible' : 'Agotado — consúltanos por reposición';
  $('#pmStatus').classList.toggle('out', !p.available);
  $('#pmWpp').href = productWppLink(p);
  $('#pmWpp').lastChild.textContent = p.available ? ' Pedir por WhatsApp' : ' Consultar por WhatsApp';

  modal.classList.add('open');
  modal.querySelector('.modal-panel').scrollTop = 0;
  document.body.classList.add('no-scroll');
  history.replaceState(null, '', `#p=${p.id}`);
  setTimeout(() => $('#pmClose').focus(), 50);
}

function closeModal() {
  modal.classList.remove('open');
  document.body.classList.remove('no-scroll');
  history.replaceState(null, '', location.pathname + location.search);
  lastFocus?.focus?.();
}

modal.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
});

// ---------- Eventos de la grilla ----------
$('#filters').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-filter]');
  if (chip) setFilter(chip.dataset.filter);
});

$('#productGrid').addEventListener('click', (e) => {
  if (e.target.closest('[data-action="wpp"]')) return; // deja abrir WhatsApp
  const card = e.target.closest('.card[data-id]');
  if (!card) return;
  const p = state.products.find((x) => x.id === card.dataset.id);
  if (p) openModal(p);
});

$('#productGrid').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.matches('.card[data-id]')) return;
  const p = state.products.find((x) => x.id === e.target.dataset.id);
  if (p) openModal(p);
});

// ---------- UI general ----------
function setupHeader() {
  const header = $('#siteHeader');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function setupReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
}

// ---------- Datos ----------
async function loadProducts() {
  renderSkeleton();

  if (!isConfigured) {
    $('#productGrid').innerHTML = `
      <div class="empty">
        <h3>Configura Supabase</h3>
        <p>Completa <code>SUPABASE_URL</code> y <code>SUPABASE_ANON_KEY</code> en <code>js/config.js</code> para ver los productos.</p>
      </div>`;
    renderFilters();
    return;
  }

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('available', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    $('#productGrid').innerHTML = `
      <div class="empty">
        <h3>Ups, algo salió mal</h3>
        <p>No pudimos cargar los productos. Intenta recargar la página en unos segundos.</p>
      </div>`;
    return;
  }

  state.products = data || [];
  $('#statProducts').textContent = state.products.length;
  renderFilters();
  renderProducts();

  // Deep link: index.html#p=<id> abre el producto directamente
  const match = location.hash.match(/^#p=(.+)$/);
  if (match) {
    const p = state.products.find((x) => x.id === match[1]);
    if (p) openModal(p);
  }
}

setupStaticLinks();
setupHeader();
setupReveal();
loadProducts();
