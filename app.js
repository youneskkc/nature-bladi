/* === طبيعة بلادي — iNaturalist Explorer === */

const API = 'https://api.inaturalist.org/v1';

const COUNTRIES = [
  { id: 7300, name: 'الجزائر' },
  { id: 7306, name: 'المغرب' },
  { id: 7312, name: 'تونس' }
];

const TAXA = [
  { id: 'Aves',     name: 'طيور' },
  { id: 'Plantae',  name: 'نباتات' },
  { id: 'Mammalia', name: 'ثدييات' },
  { id: 'Reptilia', name: 'زواحف' },
  { id: 'Insecta',  name: 'حشرات' },
  { id: 'Fungi',    name: 'فطريات' },
  { id: 'Amphibia', name: 'برمائيات' },
  { id: 'Arachnida', name: 'عنكبوتيات' }
];

const TAXA_LABELS = {
  Aves:'طيور', Plantae:'نباتات', Mammalia:'ثدييات', Reptilia:'زواحف',
  Insecta:'حشرات', Fungi:'فطريات', Amphibia:'برمائيات', Arachnida:'عنكبوتيات',
  Actinopterygii:'أسماك', Mollusca:'رخويات', Animalia:'حيوانات', Chromista:'طحالب'
};

let currentCountry = COUNTRIES[0].id;
let currentTaxa = null; // null = all

/* === UI SETUP === */
function setupControls() {
  const countryBox = document.getElementById('countryBtns');
  const taxaBox = document.getElementById('taxaBtns');

  // Country buttons
  countryBox.innerHTML = COUNTRIES.map(c =>
    `<button class="btn${c.id === currentCountry ? ' active' : ''}" data-country="${c.id}">${c.name}</button>`
  ).join('');

  countryBox.addEventListener('click', e => {
    const btn = e.target.closest('[data-country]');
    if (!btn) return;
    currentCountry = parseInt(btn.dataset.country);
    countryBox.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadSpecies();
  });

  // Taxa buttons — "الكل" + each taxon
  taxaBox.innerHTML = `<button class="btn btn-taxa active" data-taxa="all">الكل</button>` +
    TAXA.map(t =>
      `<button class="btn btn-taxa" data-taxa="${t.id}">${t.name}</button>`
    ).join('');

  taxaBox.addEventListener('click', e => {
    const btn = e.target.closest('[data-taxa]');
    if (!btn) return;
    currentTaxa = btn.dataset.taxa === 'all' ? null : btn.dataset.taxa;
    taxaBox.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadSpecies();
  });
}

/* === FETCH === */
async function fetchSpecies(placeId, taxa, perPage, order) {
  let url = `${API}/observations/species_counts?place_id=${placeId}&per_page=${perPage}&locale=ar`;
  if (taxa) url += `&iconic_taxa=${taxa}`;
  if (order === 'asc') url += `&order=asc`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('API error');
  return res.json();
}

/* === RENDER === */
function renderCard(item) {
  const t = item.taxon || {};
  const photo = t.default_photo;
  const imgUrl = photo ? photo.medium_url || photo.square_url : null;
  const commonName = t.preferred_common_name || '';
  const sciName = t.name || '';
  const displayName = commonName || sciName;
  const iconicTaxa = t.iconic_taxon_name || '';
  const taxaLabel = TAXA_LABELS[iconicTaxa] || iconicTaxa;
  const wikiUrl = t.wikipedia_url || '';
  const inatUrl = `https://www.inaturalist.org/taxa/${t.id}`;
  const linkUrl = wikiUrl || inatUrl;

  return `<div class="card">
    ${imgUrl
      ? `<img class="card-img" src="${imgUrl}" alt="${displayName}" loading="lazy" onerror="this.style.display='none'">`
      : `<div class="card-img placeholder">?</div>`}
    <div class="card-body">
      <div class="card-name"><a href="${linkUrl}" target="_blank" rel="noopener">${displayName}</a></div>
      ${commonName && sciName ? `<div class="card-sci">${sciName}</div>` : ''}
      <div class="card-meta">
        <span class="card-count">${item.count.toLocaleString('en-US')} رصد</span>
        <span class="card-taxa taxa-${iconicTaxa}">${taxaLabel}</span>
      </div>
    </div>
  </div>`;
}

/* === LOAD === */
async function loadSpecies() {
  const grid = document.getElementById('grid');
  const summary = document.getElementById('summary');
  const rareSection = document.getElementById('rareSection');
  const rareGrid = document.getElementById('rareGrid');

  grid.innerHTML = '<div class="loading"><div class="spinner"></div>جاري تحميل الأنواع...</div>';
  summary.innerHTML = '';
  rareSection.style.display = 'none';

  try {
    // Fetch top 20 most observed + 6 least observed in parallel
    const [topData, rareData] = await Promise.all([
      fetchSpecies(currentCountry, currentTaxa, 20, 'desc'),
      fetchSpecies(currentCountry, currentTaxa, 6, 'asc')
    ]);

    const totalSpecies = topData.total_results || 0;
    const countryName = COUNTRIES.find(c => c.id === currentCountry)?.name || '';
    const taxaName = currentTaxa ? TAXA.find(t => t.id === currentTaxa)?.name : 'جميع الأنواع';

    // Stats chips
    document.getElementById('totalSpecies').textContent = totalSpecies.toLocaleString('en-US') + ' نوع';

    // Summary line
    summary.innerHTML = `<span>أكثر الأنواع رصدًا — ${taxaName} في ${countryName}</span><span style="font-size:11px;color:var(--text3)">${totalSpecies.toLocaleString('en-US')} نوع مسجّل</span>`;

    // Main grid
    const topResults = topData.results || [];
    if (topResults.length === 0) {
      grid.innerHTML = '<div class="empty">لا توجد أرصاد لهذا التصنيف في هذا البلد</div>';
    } else {
      grid.innerHTML = topResults.map(renderCard).join('');
    }

    // Rare section
    const rareResults = (rareData.results || []).filter(r => {
      // Exclude items that also appear in top results
      const topIds = new Set(topResults.map(t => t.taxon?.id));
      return !topIds.has(r.taxon?.id);
    });

    if (rareResults.length > 0) {
      rareSection.style.display = 'block';
      rareGrid.innerHTML = rareResults.map(renderCard).join('');
    }

    // Fetch total observation count for this country (quick separate call)
    fetchTotalObs(currentCountry);

  } catch (err) {
    grid.innerHTML = `<div class="error">حدث خطأ في تحميل البيانات — ${err.message}</div>`;
  }
}

async function fetchTotalObs(placeId) {
  try {
    const res = await fetch(`${API}/observations?place_id=${placeId}&per_page=0`);
    const data = await res.json();
    document.getElementById('totalObs').textContent = (data.total_results || 0).toLocaleString('en-US') + ' رصد';
  } catch {}
}

/* === INIT === */
setupControls();
loadSpecies();
