// Price list: one row open at a time, driven by scroll; supports Bensin / Diesel / Mobil Tua × Manual & Matic with itemized price breakdown.
import { SERVICES, resolveService, fmtRp } from './data.js';

export function initPrice({ onJump, onBook, onFilterChange } = {}) {
  const list = document.getElementById('price-list');
  const count = document.getElementById('price-count');
  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const partName = document.getElementById('part-name');
  const transToggle = document.getElementById('trans-toggle');
  const engineToggle = document.getElementById('engine-toggle');

  let trans = 'manual';
  let engine = 'bensin';
  let current = 0;
  let staticMode = document.documentElement.classList.contains('static');
  let items = [];

  function renderList() {
    list.innerHTML = SERVICES.map((base, i) => {
      const s = resolveService(base, trans, engine);
      const open = staticMode || i === current;
      const breakdownHtml = s.breakdown?.length
        ? `<ul class="price-breakdown">${s.breakdown.map((b) => `<li><span>${b.item}</span><b>${fmtRp(b.cost)}</b></li>`).join('')}</ul>`
        : '';
      return `<li data-i="${i}" ${open ? 'class="open"' : ''}>
        <h3><button class="price-row" type="button" id="row-${s.id}" aria-expanded="${open}" aria-controls="det-${s.id}"><span class="nm">${s.name}</span><span class="pr">mulai ${fmtRp(s.price)}</span></button></h3>
        <div class="detail" id="det-${s.id}" role="region" aria-labelledby="row-${s.id}" ${open ? '' : 'inert'}>
          <div>
            <p>${s.text}</p>
            ${breakdownHtml}
            <p class="parts"><b>Komponen:</b> ${s.parts}.</p>
            <a class="link" href="#booking" data-service="${s.id}">Booking layanan ini</a>
          </div>
        </div>
      </li>`;
    }).join('');
    items = [...list.children];
    updateMeta();
  }

  function updateMeta() {
    const s = resolveService(SERVICES[current], trans, engine);
    count.textContent = `${current + 1} dari ${SERVICES.length}`;
    partName.innerHTML = `${s.name}<small>Komponen: ${s.parts}</small>`;
  }

  function show(i, force = false) {
    if (i === current && !staticMode && !force) return;
    current = i;
    items.forEach((li, k) => {
      const open = staticMode || k === i;
      li.classList.toggle('open', open);
      li.querySelector('button').setAttribute('aria-expanded', String(open));
      const det = li.querySelector('.detail');
      if (open) det.removeAttribute('inert');
      else det.setAttribute('inert', '');
    });
    updateMeta();
    if (list.scrollHeight > list.clientHeight + 4) {
      const li = items[i];
      list.scrollTo({ top: Math.max(0, li.offsetTop - list.clientHeight / 2 + li.offsetHeight / 2), behavior: 'auto' });
    }
  }

  function setFilter(nextTrans = trans, nextEngine = engine) {
    if (nextTrans === trans && nextEngine === engine) return;
    trans = nextTrans;
    engine = nextEngine;
    if (transToggle) {
      [...transToggle.querySelectorAll('button[data-trans]')].forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.trans === trans));
      });
    }
    if (engineToggle) {
      [...engineToggle.querySelectorAll('button[data-engine]')].forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.engine === engine));
      });
    }
    renderList();
    onFilterChange?.({ trans, engine });
  }

  if (transToggle) {
    transToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-trans]');
      if (btn) setFilter(btn.dataset.trans, engine);
    });
  }
  if (engineToggle) {
    engineToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-engine]');
      if (btn) setFilter(trans, btn.dataset.engine);
    });
  }

  list.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-service]');
    if (link) {
      onBook?.(link.dataset.service, trans, engine);
      return;
    }
    const row = e.target.closest('.price-row');
    if (row && !staticMode) onJump?.(Number(row.closest('li').dataset.i));
  });
  prev.addEventListener('click', () => onJump?.(Math.max(0, current - 1)));
  next.addEventListener('click', () => onJump?.(Math.min(SERVICES.length - 1, current + 1)));

  renderList();

  return {
    show,
    setFilter,
    setTrans(t) {
      setFilter(t, engine);
    },
    getTrans() {
      return trans;
    },
    getEngine() {
      return engine;
    },
    setStatic(v) {
      staticMode = v;
      show(Math.max(0, current), true);
    },
  };
}
