'use strict';

const WRITEUPS_DIR = 'writeups/';
let writeups = [];
let currentFilter = 'all';
let currentSearch = '';

// DOM Elements
const gridEl = document.getElementById('cardsGrid');
const statusBoxEl = document.getElementById('statusBox');
const listViewEl = document.getElementById('listView');
const readViewEl = document.getElementById('readView');
const readTitleEl = document.getElementById('readTitle');
const readMetaEl = document.getElementById('readMeta');
const readBodyEl = document.getElementById('readBody');
const searchInputEl = document.getElementById('searchInput');
const diffTabsEl = document.getElementById('diffTabs');
const goHomeBtnEl = document.getElementById('goHomeBtn');
const backBtnEl = document.getElementById('backBtn');

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

function stripFrontmatter(md) {
  return md.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '');
}

function getDifficulty(w) {
  if (w.difficulty) return w.difficulty.toLowerCase();
  const folder = (w.file || '').split('/')[0].toLowerCase();
  if (['easy', 'medium', 'hard'].includes(folder)) return folder;
  return 'easy';
}

function showStatus(msg) {
  statusBoxEl.innerHTML = msg;
  statusBoxEl.classList.remove('hidden');
}

function renderList() {
  gridEl.innerHTML = '';
  statusBoxEl.classList.add('hidden');

  const q = currentSearch.trim().toLowerCase();
  const filtered = writeups
    .filter(w => currentFilter === 'all' || getDifficulty(w) === currentFilter)
    .filter(w => {
      if (!q) return true;
      return (
        (w.title || '').toLowerCase().includes(q) ||
        (w.platform || '').toLowerCase().includes(q) ||
        (w.os || '').toLowerCase().includes(q)
      );
    });

  if (!filtered.length) {
    showStatus('No se encontraron writeups en esta categoría.');
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const w of filtered) {
    const diff = getDifficulty(w);
    const card = document.createElement('div');
    card.className = 'card';
    card.onclick = () => {
      location.hash = `writeup=${encodeURIComponent(w.file)}`;
    };
    card.innerHTML = `
      <div class="card-top">
        <span class="platform">${escapeHtml(w.platform || 'HTB')}</span>
        <span class="badge ${escapeHtml(diff)}">${escapeHtml(diff)}</span>
      </div>
      <h2>${escapeHtml(w.title)}</h2>
      <div class="card-meta">
        <span>${escapeHtml(w.os || '—')}</span>
        <span>${escapeHtml(w.date || '')}</span>
      </div>
    `;
    fragment.appendChild(card);
  }

  gridEl.appendChild(fragment);
}

async function openWriteup(file) {
  const w = writeups.find(x => x.file === file);
  if (!w) {
    goHome();
    return;
  }

  const diff = getDifficulty(w);
  readTitleEl.textContent = w.title;
  readMetaEl.innerHTML = `
    <span class="badge ${escapeHtml(diff)}">${escapeHtml(diff)}</span>
    <span>${escapeHtml(w.platform || 'HTB')}</span>
    ${w.os ? `<span>• ${escapeHtml(w.os)}</span>` : ''}
    ${w.date ? `<span>• ${escapeHtml(w.date)}</span>` : ''}
  `;

  readBodyEl.innerHTML = '<p style="color:var(--muted)">Cargando...</p>';

  listViewEl.classList.add('hidden');
  readViewEl.classList.remove('hidden');
  window.scrollTo(0, 0);

  try {
    const res = await fetch(WRITEUPS_DIR + file);
    if (!res.ok) throw new Error('No encontrado');
    const md = stripFrontmatter(await res.text());
    const cleanHtml = DOMPurify.sanitize(marked.parse(md));
    readBodyEl.innerHTML = cleanHtml;

    // Wrap tables for horizontal scroll responsiveness
    readBodyEl.querySelectorAll('table').forEach(table => {
      if (!table.parentElement.classList.contains('table-wrapper')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'table-wrapper';
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }
    });

    // Fix relative image paths in writeups
    const subDir = file.includes('/') ? file.slice(0, file.lastIndexOf('/') + 1) : '';
    const baseFileUrl = new URL(WRITEUPS_DIR + subDir, location.href);

    readBodyEl.querySelectorAll('img').forEach(img => {
      const rawSrc = img.getAttribute('src') || '';
      if (!rawSrc || /^(https?:|\/\/|data:)/i.test(rawSrc)) return;

      if (rawSrc.startsWith('/')) {
        const clean = rawSrc.replace(/^\/+/, '');
        if (clean.startsWith(WRITEUPS_DIR)) {
          img.src = clean;
        } else if (clean.startsWith('images/')) {
          img.src = WRITEUPS_DIR + clean;
        } else {
          img.src = WRITEUPS_DIR + 'images/' + clean;
        }
        return;
      }

      if (rawSrc.startsWith(WRITEUPS_DIR)) {
        img.src = rawSrc;
        return;
      }

      img.src = new URL(rawSrc, baseFileUrl).href;

      img.onerror = () => {
        if (!img.dataset.fallback) {
          img.dataset.fallback = '1';
          const clean = rawSrc.replace(/^\.\//, '');
          img.src = clean.startsWith('images/')
            ? WRITEUPS_DIR + clean
            : WRITEUPS_DIR + 'images/' + clean;
        }
      };
    });
  } catch (err) {
    readBodyEl.innerHTML = '<p style="color:var(--hard)">No se pudo cargar el archivo Markdown.</p>';
  }
}

function goHome() {
  if (location.hash) {
    history.pushState('', document.title, window.location.pathname + window.location.search);
  }
  readViewEl.classList.add('hidden');
  listViewEl.classList.remove('hidden');
  renderList();
}

function handleRoute() {
  const match = location.hash.match(/^#writeup=(.+)$/);
  if (match) {
    openWriteup(decodeURIComponent(match[1]));
  } else {
    readViewEl.classList.add('hidden');
    listViewEl.classList.remove('hidden');
    renderList();
  }
}

// Event Listeners
if (goHomeBtnEl) goHomeBtnEl.onclick = goHome;
if (backBtnEl) backBtnEl.onclick = goHome;

if (diffTabsEl) {
  diffTabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (!btn) return;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.diff;
    renderList();
  });
}

if (searchInputEl) {
  searchInputEl.addEventListener('input', (e) => {
    currentSearch = e.target.value;
    renderList();
  });
}

window.addEventListener('hashchange', handleRoute);

// Initialize App
(async function init() {
  try {
    const res = await fetch(WRITEUPS_DIR + 'index.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    writeups = await res.json();
    handleRoute();
  } catch (err) {
    showStatus('No se pudieron cargar los writeups.');
  }
})();
