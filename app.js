// ===== Helpers & state =====
const $ = sel => document.querySelector(sel);
const listEl = $('#list');
const dlg = $('#dlg');
const form = $('#form');

const KEY = 'reviewlog.v1';
const load = () => JSON.parse(localStorage.getItem(KEY) || '[]');
const save = (data) => localStorage.setItem(KEY, JSON.stringify(data));

let editingId = null;
let data = load();

// === Calificación con emoji ===
const EMOJI_OPTS = ['⭐️','🍝','🍣','🌮','🍔','🥐','🍺','☕️','🥗','🍷','🔥','🧂'];
let currentEmoji = EMOJI_OPTS[0];
let ratingValue = 0; // 0..8

// Emojis de comida/bebida para el teclado
const EMOJI_FOOD = [
  '🍕','🍔','🍟','🌭','🥪','🌮','🌯','🥙','🧆','🥗','🥓','🥩','🍗','🍖','🍤','🍣','🍱','🍛','🍝','🍜','🍲','🍚','🍙','🍘','🍢','🍡','🥟','🥠','🍥','🧇','🥞','🍳','🥚','🧀','🥐','🥖','🍞','🥯','🥨',
  '🍅','🍆','🥑','🥦','🥬','🥒','🌶️','🌽','🥕','🧄','🧅','🥔','🍠','🍄','🫘','🫛','🫑','🫒','🫚',
  '🍎','🍏','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥','🥝',
  '🍦','🍨','🍧','🧁','🍰','🎂','🥧','🍮','🍭','🍬','🍫','🍩','🍪','🍿',
  '☕️','🍵','🫖','🧋','🥤','🧃','🥛','🧉','🍺','🍻','🍷','🍾','🍸','🍹','🥂','🍶',
  '🧂','🧈','🍯','🥫','🫓','🫔','🫕'
];

// === Precio ===
let priceLevel = 0; // 0..4 (0 = sin definir)

// ===== Render list =====
function render(filter = '') {
  const q = filter.trim().toLowerCase();

  const items = data
  .slice()
  .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  .filter(it => {
    if (!q) return true;
    const h = [
      it.name,
      it.style || it.category,
      (it.tags || []).join(' '),
      it.placeType || '',
      it.outingType || '',
      it.aesthetic || '',
      (it.mealTimes || []).join(' ')
    ].join(' ').toLowerCase();
    return h.includes(q);
  });


  if (!items.length) {
    listEl.innerHTML = '<div class="empty">Aún no hay reseñas. Tocá el botón ＋ para crear la primera.</div>';
    return;
  }

  const cards = items.map(it => {
    const emoji = it.emoji || '⭐️';
    const stars = emoji.repeat(Number(it.rating) || 0) + (it.rating !== undefined ? ` (${it.rating||0})` : '');
    const tags = (it.tags||[]).filter(Boolean).map(t => `<span class="tag">${escapeHtml(t.trim())}</span>`).join(' ');
    const when = it.date ? fmtDateShort(it.date) : '—';
    const loc = (it.lat && it.lon) ? `${(+it.lat).toFixed(5)}, ${(+it.lon).toFixed(5)}` : '';
    const styleTxt = it.style || 'Sin estilo';
    const priceTxt = it.price || (it.priceLevel ? '$'.repeat(it.priceLevel) : '');
    const placeTxt = it.placeType ? ` · ${escapeHtml(it.placeType)}` : '';

    return `
      <div class="card">
        <div class="row" style="justify-content:space-between;gap:6px">
          <div style="font-weight:800;font-size:16px">${escapeHtml(it.name)}</div>
          <div class="stars">${stars}</div>
        </div>
        <div class="muted">
          ${escapeHtml(styleTxt)}${placeTxt} · ${when}
          ${priceTxt ? ' · ' + escapeHtml(priceTxt) : ''}
          ${loc ? ' · ' + loc : ''}
        </div>
        <div style="white-space:pre-wrap;font-size:15px;line-height:1.35">
          ${escapeHtml((it.notes||'').slice(0,180))}${(it.notes||'').length>180?'…':''}
        </div>
        <div class="row" style="justify-content:space-between;margin-top:auto">
          <div class="row" style="gap:6px">${tags}</div>
          <div class="row" style="gap:8px">
            <button class="btn ghost small" onclick="editItem('${it.id}')">Editar</button>
            <button class="btn danger small" onclick="delItem('${it.id}')">Borrar</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  listEl.innerHTML = `<div class="grid">${cards}</div>`;
}

function escapeHtml(str=''){
  return String(str).replace(/[&<>"']/g, m => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[m]);
}

function parseMaps(input) {
  if (!input) return { url: '', lat: '', lon: '' };
  const s = String(input).trim();
  const m1 = s.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
  if (m1) return { url: '', lat: m1[1], lon: m1[3] };
  try {
    const url = new URL(s);
    let lat = '', lon = '';
    const m2 = url.pathname.match(/@(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/);
    if (m2) { lat = m2[1]; lon = m2[3]; }
    if (!lat && url.searchParams.has('q')) {
      const q = url.searchParams.get('q');
      const m3 = q && q.match(/(-?\d+(\.\d+)?),\s*(-?\d+(\.\d+)?)/);
      if (m3) { lat = m3[1]; lon = m3[3]; }
    }
    return { url: s, lat, lon };
  } catch {
    return { url: s, lat: '', lon: '' };
  }
}

function setEmoji(next) {
  currentEmoji = next;
  $('#btnEmojiPick').textContent = currentEmoji;
  renderRatingDots();
}

function setRating(n) {
  ratingValue = Math.max(0, Math.min(8, n));
  renderRatingDots();
}

function renderRatingDots() {
  const cont = $('#ratingDots');
  cont.innerHTML = '';
  for (let i = 0; i <= 8; i++) {  // 0..8
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rating-dot' + (i <= ratingValue ? ' active' : '');
    b.textContent = currentEmoji;
    b.setAttribute('aria-label', `Puntaje ${i}`);
    b.onclick = () => setRating(i);
    cont.appendChild(b);
  }
  $('#ratingNum').textContent = `(${ratingValue})`;
}

function setPrice(level) {
  priceLevel = level;
  document.querySelectorAll('.price-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.val) === priceLevel);
  });
}

// ==== Picker de Emojis ====
const dlgEmoji = $('#dlgEmoji');
const emojiGrid = $('#emojiGrid');
const emojiSearch = $('#emojiSearch');

function renderEmojiGrid(filter = '') {
  const f = filter.trim().toLowerCase();
  emojiGrid.innerHTML = '';
  const alias = {
    pizza:'🍕', sushi:'🍣', pasta:'🍝', ramen:'🍜', noodles:'🍜', burger:'🍔', hamburguesa:'🍔',
    papas:'🍟', taco:'🌮', tacos:'🌮', burrito:'🌯', parrilla:'🥩', asado:'🥩', steak:'🥩',
    pollo:'🍗', cerdo:'🍖', pescado:'🍣', mariscos:'🍤', ensalada:'🥗', desayuno:'🥞', waffle:'🧇',
    pan:'🍞', queso:'🧀', cafe:'☕️', té:'🍵', te:'🍵', cerveza:'🍺', vino:'🍷', cocktail:'🍸',
    postre:'🍰', helado:'🍦', chocolate:'🍫', dumpling:'🥟', gyoza:'🥟', empanada:'🥟'
  };

  const pool = EMOJI_FOOD.filter(e => {
    if (!f) return true;
    const ali = Object.keys(alias).filter(k => k.includes(f)).map(k => alias[k]);
    return ali.includes(e);
  });
  const list = (pool.length ? pool : EMOJI_FOOD);

  list.forEach(e => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'emoji-btn';
    b.textContent = e;
    b.title = 'Usar ' + e;
    b.onclick = () => {
      setEmoji(e);
      dlgEmoji.close();
    };
    emojiGrid.appendChild(b);
  });
}

// ===== Form open/fill =====
function openForm(item = null) {
  editingId = item?.id || null;
  $('#formTitle').textContent = editingId ? 'Editar reseña' : 'Nueva reseña';
  $('#f_id').textContent = editingId || 'nuevo';
  $('#f_status').textContent = 'borrador';

  const nowISO = new Date().toISOString().slice(0,16);
  $('#f_name').value  = item?.name || '';
  $('#f_placeType').value = item?.placeType || '';
  $('#f_style').value = item?.style || item?.category || '';
  $('#f_date').value  = (item?.date || nowISO).slice(0,16);
  $('#f_outingType').value = item?.outingType || '';
  $('#f_aesthetic').value  = item?.aesthetic  || '';
  const meals = item?.mealTimes || [];
  document.querySelectorAll('#f_mealTimes input').forEach(cb => { cb.checked = meals.includes(cb.value); });

  // Calificación
  currentEmoji = item?.emoji || EMOJI_OPTS[0];
  ratingValue  = Number(item?.rating || 0);
  $('#btnEmojiPick').textContent = currentEmoji;
  renderRatingDots();

  // Ubicación (Maps)
  const locUrl = item?.locationUrl || '';
  if (locUrl) {
    $('#f_location').value = locUrl;
  } else if (item?.lat && item?.lon) {
    $('#f_location').value = `https://maps.google.com/?q=${item.lat},${item.lon}`;
  } else {
    $('#f_location').value = '';
  }

  // Precio ($ a $$$$)
  priceLevel = Number(item?.priceLevel || 0);
  setPrice(priceLevel);

  // Tags y opinión
  $('#f_tags').value  = (item?.tags || []).join(', ');
  $('#f_notes').value = item?.notes || '';

  $('#formError').textContent = '';
  document.documentElement.classList.add('has-dialog-open');
  dlg.showModal();
}

// ===== Create/Update/Delete =====
function uid(){ return (Date.now().toString(36) + Math.random().toString(36).slice(2,7)).toUpperCase(); }

function collectForm(){
  const loc = parseMaps($('#f_location').value);

  // NUEVO: leer los checkboxes tildados
  const mealTimes = Array.from(
    document.querySelectorAll('#f_mealTimes input:checked')
  ).map(cb => cb.value);

  return {
    id: editingId || uid(),
    name: $('#f_name').value.trim(),
    placeType: $('#f_placeType').value.trim(),
    style: $('#f_style').value.trim(),
    category: undefined,
    date: new Date($('#f_date').value || Date.now()).toISOString(),
    rating: ratingValue,
    emoji: currentEmoji,
    locationUrl: loc.url,
    lat: loc.lat || '',
    lon: loc.lon || '',
    priceLevel: priceLevel,
    price: '$'.repeat(priceLevel),
    tags: $('#f_tags').value.split(',').map(s=>s.trim()).filter(Boolean),
    notes: $('#f_notes').value.trim(),

    // NUEVO: persistir momentos del día
    mealTimes,

    createdAt: editingId ? (data.find(x=>x.id===editingId)?.createdAt || Date.now()) : Date.now(),
    updatedAt: Date.now()
  };
}


function saveItem(evt){
  evt?.preventDefault();
  const item = collectForm();

  // Validaciones obligatorias
  const errs = [];
  if(!item.name) errs.push('• El nombre es obligatorio.');
  if(!item.placeType) errs.push('• Seleccioná el tipo de lugar.');
  if(!item.style) errs.push('• Estilo/Cocina es obligatorio.');
  if(item.priceLevel < 1 || item.priceLevel > 4) errs.push('• Seleccioná un precio ($ a $$$$).');

  if (errs.length) {
    $('#formError').textContent = errs.join(' ');
    return;
  }

  const i = data.findIndex(x => x.id === item.id);
  if(i>=0) data[i] = item; else data.push(item);
  save(data);
  dlg.close();
  document.documentElement.classList.remove('has-dialog-open');
  render($('#q').value);
}

function editItem(id){
  const item = data.find(x => x.id === id);
  if(item) openForm(item);
}
window.editItem = editItem;

function delItem(id){
  if(!confirm('¿Borrar esta reseña?')) return;
  data = data.filter(x => x.id !== id);
  save(data);
  render($('#q').value);
}
window.delItem = delItem;

// ===== Export / Import =====
function toCSV(rows){
  const headers = [
    'id','name','placeType','style','category','date','rating','emoji',
    'address','lat','lon','price','priceLevel','tags','notes',
    'outingType','aesthetic','mealTimes','createdAt','updatedAt'
  ];
  const esc = v => ('"'+String(v).replace(/"/g,'""')+'"');
  const lines = [headers.join(',')].concat(rows.map(r => headers.map(h => {
    let v = r[h];
    if (Array.isArray(v)) v = v.join('; ');
    return esc(v ?? '');
  }).join(',')));
  return lines.join('\r\n');
}

function download(filename, content, mime='text/plain'){
  const blob = new Blob([content], {type:mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(url); a.remove(); }, 100);
}

$('#btnExport').addEventListener('click', () => {
  const rows = load();
  if(!rows.length){ alert('No hay datos para exportar.'); return; }
  const ts = new Date().toISOString().replace(/[:.]/g,'-');
  const menu = confirm('OK: exportar CSV\nCancelar: exportar JSON');
  if(menu){
    download('bitacora-'+ts+'.csv', toCSV(rows), 'text/csv');
  }else{
    download('bitacora-'+ts+'.json', JSON.stringify(rows,null,2), 'application/json');
  }
});

$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0]; if(!file) return;
  try{
    const text = await file.text();
    const arr = JSON.parse(text);
    if(!Array.isArray(arr)) throw new Error('Formato no válido');
    const map = new Map(data.map(x=>[x.id,x]));
    for(const r of arr){
      const cur = map.get(r.id);
      if(!cur || (+r.updatedAt > +cur.updatedAt)) map.set(r.id, r);
    }
    data = Array.from(map.values());
    save(data);
    render($('#q').value);
    alert('Importación completa.');
  }catch(err){
    alert('No se pudo importar: ' + err.message);
  }finally{
    e.target.value='';
  }
});

dlg.addEventListener('close', () => {
  document.documentElement.classList.remove('has-dialog-open');
});

// ===== iOS keyboard focus helper =====
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) {
    setTimeout(()=>{ el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 150);
  }
});

// ===== Initial bindings =====
render();

// Momentos del día (selección múltiple)
document.querySelectorAll('#f_mealTimes .multi-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.classList.toggle('active');
    const cb = btn.querySelector('input[type="checkbox"]');
    if (cb) cb.checked = !cb.checked;
  });
});

form.addEventListener('submit', saveItem);

$('#btnClear').addEventListener('click', () => {
  form.reset();
  $('#f_id').textContent = 'nuevo';
  $('#f_status').textContent = 'borrador';
  $('#f_placeType').value = '';
  setEmoji(EMOJI_OPTS[0]);
  setRating(0);
  setPrice(0);
  $('#formError').textContent = '';
});

$('#fab').addEventListener('click', () => openForm());
$('#q').addEventListener('input', (e) => render(e.target.value));

// Cancelar
$('#btnCancel').addEventListener('click', () => {
  dlg.close();
  document.documentElement.classList.remove('has-dialog-open');
});

// Abrir picker de emoji
$('#btnEmojiPick').addEventListener('click', () => {
  renderEmojiGrid('');
  emojiSearch.value = '';
  dlgEmoji.showModal();
});

// Buscar dentro del picker
emojiSearch.addEventListener('input', (e) => {
  renderEmojiGrid(e.target.value);
});

// Cerrar picker
$('#btnEmojiClose').addEventListener('click', () => {
  dlgEmoji.close();
});

// Precio ($ a $$$$)
document.querySelectorAll('.price-btn').forEach(btn => {
  btn.addEventListener('click', () => setPrice(Number(btn.dataset.val)));
});

// Abrir Google Maps
$('#btnOpenMaps').addEventListener('click', () => {
  window.open('https://maps.google.com', '_blank');
});

// ===== Utils =====
function fmtDateShort(iso){
  try{
    const d = new Date(iso);
    return d.toLocaleString(undefined, { year:'numeric', month:'short', day:'2-digit', hour:'2-digit', minute:'2-digit'});
  }catch{ return iso; }
}
