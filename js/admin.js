import { supabase, isConfigured, formatPrice, categoryLabel, escapeHtml } from './supabase.js';
import { CATEGORIES, STORAGE_BUCKET } from './config.js';

const $ = (sel) => document.querySelector(sel);

const state = {
  products: [],
  search: '',
  category: 'all',
  editing: null,     // producto en edición (o null si es nuevo)
  imageFile: null,   // archivo de imagen ya comprimido
};

// =============================================================
//  Utilidades UI
// =============================================================
function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    el.addEventListener('animationend', () => el.remove());
  }, 2800);
}

function setLoading(btn, loading, label) {
  btn.disabled = loading;
  if (loading) {
    btn.dataset.label = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span> ${label}`;
  } else if (btn.dataset.label) {
    btn.innerHTML = btn.dataset.label;
  }
}

function showError(el, msg) {
  el.textContent = msg;
  el.hidden = !msg;
}

// Redimensiona y comprime la imagen en el navegador (fotos de celular pesan 3–5 MB)
async function compressImage(file, maxSize = 1400, quality = 0.82) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();

  const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', quality));
  return blob || file;
}

// =============================================================
//  Auth
// =============================================================
async function initAuth() {
  if (!isConfigured) {
    $('#loginView').hidden = false;
    showError($('#loginError'), 'Falta configurar Supabase en js/config.js');
    $('#loginBtn').disabled = true;
    return;
  }

  const { data: { session } } = await supabase.auth.getSession();
  render(session);

  supabase.auth.onAuthStateChange((_event, session) => render(session));
}

let dashLoaded = false;
function render(session) {
  $('#loginView').hidden = !!session;
  $('#dashView').hidden = !session;
  if (session && !dashLoaded) {
    dashLoaded = true;
    loadProducts();
  }
  if (!session) dashLoaded = false;
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#loginEmail').value.trim();
  const password = $('#loginPassword').value;
  if (!email || !password) return showError($('#loginError'), 'Completa correo y contraseña.');

  showError($('#loginError'), '');
  setLoading($('#loginBtn'), true, 'Ingresando…');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  setLoading($('#loginBtn'), false);

  if (error) showError($('#loginError'), 'Correo o contraseña incorrectos.');
});

$('#logoutBtn').addEventListener('click', async () => {
  await supabase.auth.signOut();
  toast('Sesión cerrada');
});

// =============================================================
//  Listado
// =============================================================
async function loadProducts() {
  $('#productRows').innerHTML = `<tr><td colspan="5" class="table-empty">Cargando…</td></tr>`;
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    toast('No se pudieron cargar los productos', 'error');
    return;
  }
  state.products = data || [];
  renderStats();
  renderRows();
}

function renderStats() {
  const on = state.products.filter((p) => p.available).length;
  $('#statTotal').textContent = state.products.length;
  $('#statOn').textContent = on;
  $('#statOff').textContent = state.products.length - on;
}

function renderRows() {
  const q = state.search.toLowerCase();
  const list = state.products.filter((p) =>
    (state.category === 'all' || p.category === state.category) &&
    (!q || p.name.toLowerCase().includes(q))
  );

  if (!list.length) {
    $('#productRows').innerHTML = `
      <tr><td colspan="5" class="table-empty">
        <h3>${state.products.length ? 'Sin resultados' : 'Aún no hay productos'}</h3>
        <p>${state.products.length ? 'Prueba con otra búsqueda.' : 'Crea tu primer producto con el botón “Nuevo producto”.'}</p>
      </td></tr>`;
    return;
  }

  $('#productRows').innerHTML = list.map((p) => `
    <tr data-id="${p.id}">
      <td class="c-product">
        <div class="p-cell">
          <img class="p-thumb" src="${escapeHtml(p.image_url || 'assets/hero.jpg')}" alt="" loading="lazy">
          <div><strong>${escapeHtml(p.name)}</strong><small>${categoryLabel(p.category)}${p.sizes ? ' · ' + escapeHtml(p.sizes) : ''}</small></div>
        </div>
      </td>
      <td class="c-cat">${categoryLabel(p.category)}</td>
      <td class="c-price"><strong>${formatPrice(p.price)}</strong></td>
      <td class="c-status">
        <button class="pill pill-btn ${p.available ? 'pill-on' : 'pill-off'}" data-action="toggle" title="Cambiar estado">
          ${p.available ? 'Disponible' : 'Agotado'}
        </button>
      </td>
      <td class="c-actions">
        <div class="row-actions">
          <button data-action="edit" aria-label="Editar"><svg><use href="#i-edit"/></svg></button>
          <button data-action="delete" class="del" aria-label="Eliminar"><svg><use href="#i-trash"/></svg></button>
        </div>
      </td>
    </tr>`).join('');
}

$('#searchInput').addEventListener('input', (e) => {
  state.search = e.target.value;
  renderRows();
});

$('#catFilter').innerHTML = `<option value="all">Todas las categorías</option>` +
  CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('');
$('#catFilter').addEventListener('change', (e) => {
  state.category = e.target.value;
  renderRows();
});

$('#productRows').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('tr').dataset.id;
  const p = state.products.find((x) => x.id === id);
  if (!p) return;

  if (btn.dataset.action === 'edit') openDrawer(p);
  if (btn.dataset.action === 'delete') confirmDelete(p);
  if (btn.dataset.action === 'toggle') toggleAvailable(p);
});

async function toggleAvailable(p) {
  const { error } = await supabase.from('products').update({ available: !p.available }).eq('id', p.id);
  if (error) return toast('No se pudo actualizar', 'error');
  p.available = !p.available;
  renderStats();
  renderRows();
  toast(p.available ? 'Marcado como disponible' : 'Marcado como agotado');
}

// =============================================================
//  Formulario (crear / editar)
// =============================================================
$('#fCategory').innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('');

const drawer = $('#drawer');

function setPreview(src) {
  $('#dzPreview').hidden = !src;
  $('#dzChange').hidden = !src;
  $('#dzEmpty').hidden = !!src;
  if (src) $('#dzPreview').src = src;
}

function openDrawer(p = null) {
  state.editing = p;
  state.imageFile = null;
  $('#productForm').reset();
  showError($('#formError'), '');

  $('#drawerTitle').textContent = p ? 'Editar producto' : 'Nuevo producto';
  $('#fName').value = p?.name ?? '';
  $('#fPrice').value = p?.price ?? '';
  $('#fCategory').value = p?.category ?? CATEGORIES[0].id;
  $('#fSizes').value = p?.sizes ?? '';
  $('#fDesc').value = p?.description ?? '';
  $('#fAvailable').checked = p?.available ?? true;
  setPreview(p?.image_url || null);

  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  setTimeout(() => $('#fName').focus(), 300);
}

function closeDrawer() {
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
}

$('#newProductBtn').addEventListener('click', () => openDrawer());
drawer.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDrawer(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer();
});

// Imagen: selección y drag & drop
async function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) return toast('Selecciona una imagen válida', 'error');
  try {
    state.imageFile = await compressImage(file);
  } catch {
    state.imageFile = file; // fallback si el navegador no puede procesarla
  }
  setPreview(URL.createObjectURL(state.imageFile));
}

$('#imageInput').addEventListener('change', (e) => handleFile(e.target.files[0]));

const dz = $('#dropzone');
['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
dz.addEventListener('drop', (e) => handleFile(e.dataTransfer.files[0]));

async function uploadImage(blob) {
  const ext = blob.type === 'image/webp' ? 'webp' : (blob.type.split('/')[1] || 'jpg');
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
  });
  if (error) throw error;
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return { image_path: path, image_url: data.publicUrl };
}

$('#productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#fName').value.trim();
  const price = parseFloat($('#fPrice').value);

  if (!name) return showError($('#formError'), 'El nombre es obligatorio.');
  if (Number.isNaN(price) || price < 0) return showError($('#formError'), 'Ingresa un precio válido.');
  if (!state.editing && !state.imageFile) return showError($('#formError'), 'Sube una foto del producto.');

  showError($('#formError'), '');
  setLoading($('#saveBtn'), true, 'Guardando…');

  try {
    const payload = {
      name,
      price,
      category: $('#fCategory').value,
      sizes: $('#fSizes').value.trim() || null,
      description: $('#fDesc').value.trim() || null,
      available: $('#fAvailable').checked,
    };

    const oldPath = state.editing?.image_path;
    if (state.imageFile) Object.assign(payload, await uploadImage(state.imageFile));

    const query = state.editing
      ? supabase.from('products').update(payload).eq('id', state.editing.id)
      : supabase.from('products').insert(payload);

    const { error } = await query;
    if (error) throw error;

    // Si se reemplazó la foto, borramos la anterior del storage
    if (state.imageFile && oldPath) {
      await supabase.storage.from(STORAGE_BUCKET).remove([oldPath]);
    }

    toast(state.editing ? 'Producto actualizado' : 'Producto creado');
    closeDrawer();
    await loadProducts();
  } catch (err) {
    console.error(err);
    showError($('#formError'), 'No se pudo guardar. ' + (err.message || ''));
  } finally {
    setLoading($('#saveBtn'), false);
  }
});

// =============================================================
//  Eliminar
// =============================================================
const confirmModal = $('#confirmModal');
let pendingDelete = null;

function confirmDelete(p) {
  pendingDelete = p;
  $('#confirmText').textContent = `“${p.name}” se eliminará permanentemente.`;
  confirmModal.classList.add('open');
  setTimeout(() => $('#confirmCancel').focus(), 50);
}

function closeConfirm() {
  confirmModal.classList.remove('open');
  pendingDelete = null;
}

confirmModal.addEventListener('click', (e) => { if (e.target.closest('[data-cancel]')) closeConfirm(); });

$('#confirmOk').addEventListener('click', async () => {
  const p = pendingDelete;
  if (!p) return;
  setLoading($('#confirmOk'), true, 'Eliminando…');
  const { error } = await supabase.from('products').delete().eq('id', p.id);
  setLoading($('#confirmOk'), false);

  if (error) return toast('No se pudo eliminar', 'error');
  if (p.image_path) await supabase.storage.from(STORAGE_BUCKET).remove([p.image_path]);

  closeConfirm();
  toast('Producto eliminado');
  state.products = state.products.filter((x) => x.id !== p.id);
  renderStats();
  renderRows();
});

initAuth();
