// ═══════════════════════════════════════════════════════════════
// HENNEPIN COUNTY CONSTRUCTION TRACKER — Main App
// GitHub Pages version (static, no backend)
// ═══════════════════════════════════════════════════════════════

// ── Map init ──
const map = L.map('map', { zoomControl: true }).setView([44.9600, -93.3400], 11);

// Tile layers — free, no API key needed
const osmStandard = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
});

const osmDark = L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; OpenStreetMap &copy; Stadia Maps',
  maxZoom: 19,
});

const osmTopo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap &copy; OpenTopoMap',
  maxZoom: 17,
});

// Default to OSM Streets (most reliable, no key needed)
osmStandard.addTo(map);

L.control.layers({
  'Streets (OSM)': osmStandard,
  'Dark (Stadia)': osmDark,
  'Topo': osmTopo,
}, null, { position: 'topright' }).addTo(map);

// ── Drawing tools ──
const drawnItems = new L.FeatureGroup();
map.addLayer(drawnItems);

const drawControl = new L.Control.Draw({
  position: 'topright',
  draw: {
    polygon: { shapeOptions: { color: '#e87a1e', weight: 2, fillOpacity: 0.15 } },
    rectangle: { shapeOptions: { color: '#e87a1e', weight: 2, fillOpacity: 0.15 } },
    polyline: { shapeOptions: { color: '#f59b4d', weight: 4 } },
    circle: false, circlemarker: false, marker: false,
  },
  edit: { featureGroup: drawnItems },
});
map.addControl(drawControl);

// Status legend
const legend = L.control({ position: 'bottomright' });
legend.onAdd = function () {
  const div = L.DomUtil.create('div', 'legend-box');
  div.innerHTML = `
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;font-size:.78rem;line-height:1.8;min-width:120px;">
      <div style="font-weight:600;margin-bottom:4px;color:var(--text);">Project Status</div>
      <div><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#2ecc71;margin-right:6px;"></span>Active</div>
      <div><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#3498db;margin-right:6px;"></span>Planned</div>
      <div><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#f1c40f;margin-right:6px;"></span>On Hold</div>
      <div><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#9ba1b5;margin-right:6px;opacity:.6"></span>Completed</div>
      <div><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#e74c3c;margin-right:6px;opacity:.6"></span>Stalled</div>
      <div><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#8e44ad;margin-right:6px;opacity:.6"></span>Demolished</div>
    </div>`;
  return div;
};
legend.addTo(map);

// Drawing events
map.on(L.Draw.Event.CREATED, (e) => {
  const layer = e.layer;
  const name = prompt('Label for this area (e.g. "Job site perimeter", "Access road"):');
  if (name) layer.bindTooltip(name, { permanent: true, className: 'draw-label' });
  drawnItems.addLayer(layer);
  saveDrawnShapes();
});

function saveDrawnShapes() {
  try { localStorage.setItem('construction_drawn_shapes', JSON.stringify(drawnItems.toGeoJSON())); } catch(e) {}
}

// Restore drawn shapes
try {
  const saved = JSON.parse(localStorage.getItem('construction_drawn_shapes'));
  if (saved && saved.features) {
    L.geoJSON(saved, {
      style: { color: '#e87a1e', weight: 2, fillOpacity: 0.15 },
      onEachFeature: (f, layer) => {
        if (f.properties?.name) layer.bindTooltip(f.properties.name, { permanent: true });
      }
    }).eachLayer(l => drawnItems.addLayer(l));
  }
} catch(e) {}

// ── State ──
let allSites = [];
let markers = [];
let heatLayer = null;

// ── Load data ──
function loadData() {
  // SEED_SITES is loaded from js/sites.js
  allSites = SEED_SITES.map((s, i) => ({ id: `site-${i}`, fields: s }));

  // Also load any locally-added sites
  try {
    const local = JSON.parse(localStorage.getItem('construction_local_sites') || '[]');
    local.forEach((s, i) => allSites.push({ id: `local-${i}`, fields: s }));
  } catch(e) {}

  populateFilters();
  renderMap();
  updateStats();
  document.getElementById('site-count-badge').textContent = `${allSites.length} projects tracked`;
}

// ── Populate filter dropdowns ──
function populateFilters() {
  const neighborhoods = new Set();
  const companies = new Set();
  const owners = new Set();
  const types = new Set();

  allSites.forEach(s => {
    const f = s.fields || s;
    if (f.neighborhood) neighborhoods.add(f.neighborhood);
    if (f.company) companies.add(f.company);
    if (f.siteOwner) owners.add(f.siteOwner);
    if (f.type) types.add(f.type);
  });

  fillSelect('filter-neighborhood', neighborhoods, 'All Neighborhoods');
  fillSelect('filter-company', companies, 'All Companies');
  fillSelect('filter-owner', owners, 'All Property Owners');
  fillSelect('filter-type', types, 'All Types');
}

function fillSelect(id, items, placeholder) {
  const sel = document.getElementById(id);
  sel.innerHTML = `<option value="">${placeholder}</option>`;
  [...items].sort().forEach(v => {
    sel.innerHTML += `<option value="${v}">${v}</option>`;
  });
}

// ── Filter logic ──
function getFilteredSites() {
  const nh = document.getElementById('filter-neighborhood').value;
  const co = document.getElementById('filter-company').value;
  const ow = document.getElementById('filter-owner').value;
  const st = document.getElementById('filter-status').value;
  const ty = document.getElementById('filter-type').value;
  const q = document.getElementById('filter-search').value.toLowerCase();

  return allSites.filter(s => {
    const f = s.fields || s;
    if (nh && f.neighborhood !== nh) return false;
    if (co && f.company !== co) return false;
    if (ow && f.siteOwner !== ow) return false;
    if (st && f.status !== st) return false;
    if (ty && f.type !== ty) return false;
    if (q) {
      const text = JSON.stringify(f).toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}

// ── Render map markers + heatmap ──
function renderMap() {
  markers.forEach(m => map.removeLayer(m));
  markers = [];
  if (heatLayer) map.removeLayer(heatLayer);

  const filtered = getFilteredSites();
  const heatPoints = [];

  filtered.forEach(s => {
    const f = s.fields || s;
    if (!f.lat || !f.lng) return;

    heatPoints.push([f.lat, f.lng, f.value ? Math.min(f.value / 5000000, 1) : 0.3]);

    const color = f.status === 'Active' ? '#2ecc71' :
                  f.status === 'Planned' ? '#3498db' :
                  f.status === 'On Hold' ? '#f1c40f' :
                  f.status === 'Stalled' ? '#e74c3c' :
                  f.status === 'Demolished' ? '#8e44ad' : '#9ba1b5';
    const opacity = ['Completed','Demolished','Stalled'].includes(f.status) ? 0.45 : 0.8;

    const marker = L.circleMarker([f.lat, f.lng], {
      radius: Math.max(6, Math.min(14, (f.value || 1000000) / 5000000 * 14)),
      fillColor: color, color: '#fff', weight: 1.5, fillOpacity: opacity,
    }).addTo(map);

    marker.bindPopup(`
      <b>${f.name || 'Unnamed Site'}</b><br>
      ${f.address || ''}<br>
      <span style="color:${color}">● ${f.status || 'Unknown'}</span>
      ${f.value ? ' · $' + (f.value / 1000000).toFixed(1) + 'M' : ''}<br>
      <a href="#" onclick="openDetail('${s.id}'); return false;" style="color:#e87a1e">View Details →</a>
    `);

    markers.push(marker);
  });

  if (heatPoints.length > 0) {
    heatLayer = L.heatLayer(heatPoints, {
      radius: 30, blur: 20, maxZoom: 15,
      gradient: { 0.2: '#1a1a8a', 0.4: '#e87a1e', 0.6: '#f59b4d', 0.8: '#f1c40f', 1.0: '#e74c3c' },
    }).addTo(map);
  }
}

// ── Stats ──
function updateStats() {
  const sites = getFilteredSites();
  document.getElementById('stat-sites').textContent = sites.length;

  const companies = new Set(sites.map(s => (s.fields || s).company).filter(Boolean));
  document.getElementById('stat-companies').textContent = companies.size;

  const totalValue = sites.reduce((sum, s) => sum + ((s.fields || s).value || 0), 0);
  document.getElementById('stat-value').textContent = totalValue >= 1e9
    ? '$' + (totalValue / 1e9).toFixed(1) + 'B'
    : '$' + (totalValue / 1e6).toFixed(0) + 'M';

  const active = sites.filter(s => (s.fields || s).status === 'Active').length;
  document.getElementById('stat-active').textContent = active;

  const planned = sites.filter(s => (s.fields || s).status === 'Planned').length;
  document.getElementById('stat-planned').textContent = planned;
}

// ── Detail panel ──
function openDetail(siteId) {
  const site = allSites.find(s => s.id === siteId);
  if (!site) return;
  const f = site.fields || site;

  const statusClass = f.status === 'Active' ? 'badge-active' :
                      f.status === 'Planned' ? 'badge-planned' :
                      f.status === 'On Hold' ? 'badge-onhold' :
                      f.status === 'Stalled' ? 'badge-stalled' :
                      f.status === 'Demolished' ? 'badge-demolished' : 'badge-completed';

  document.getElementById('detail-title').textContent = f.name || 'Site Details';

  let html = `
    <div class="detail-section">
      <h3>Project Info</h3>
      <div class="detail-row"><span class="lbl">Status</span><span class="val"><span class="badge ${statusClass}">${f.status || '—'}</span></span></div>
      <div class="detail-row"><span class="lbl">Address</span><span class="val">${f.address || '—'}</span></div>
      <div class="detail-row"><span class="lbl">Neighborhood</span><span class="val">${f.neighborhood || '—'}</span></div>
      <div class="detail-row"><span class="lbl">Type</span><span class="val">${f.type || '—'}</span></div>
      <div class="detail-row"><span class="lbl">Estimated Value</span><span class="val">${f.value ? '$' + f.value.toLocaleString() : '—'}</span></div>
    </div>
    <div class="detail-section">
      <h3>Ownership & Contractors</h3>
      <div class="detail-row"><span class="lbl">Site Owner / Client</span><span class="val">${f.siteOwner || '—'}</span></div>
      <div class="detail-row"><span class="lbl">Construction Company</span><span class="val">${f.company || '—'}</span></div>
    </div>`;

  if (f.notes) {
    html += `
    <div class="detail-section">
      <h3>Notes</h3>
      <p style="font-size:.85rem;line-height:1.5;color:var(--text2)">${f.notes}</p>
    </div>`;
  }

  document.getElementById('detail-body').innerHTML = html;
  document.getElementById('detail-panel').classList.add('open');
  document.getElementById('backdrop').classList.add('open');
  map.closePopup();
}

function closeDetail() {
  document.getElementById('detail-panel').classList.remove('open');
  document.getElementById('backdrop').classList.remove('open');
}

// ── Add Site modal ──
function openAddSiteModal() { document.getElementById('add-site-modal').classList.add('open'); }
function closeAddSiteModal() { document.getElementById('add-site-modal').classList.remove('open'); }

function submitNewSite() {
  const fields = {
    name: document.getElementById('new-name').value,
    address: document.getElementById('new-address').value,
    lat: parseFloat(document.getElementById('new-lat').value),
    lng: parseFloat(document.getElementById('new-lng').value),
    neighborhood: document.getElementById('new-neighborhood').value,
    type: document.getElementById('new-type').value,
    status: document.getElementById('new-status').value,
    company: document.getElementById('new-company').value,
    siteOwner: document.getElementById('new-site-owner').value,
    value: parseInt(document.getElementById('new-value').value) || 0,
    notes: document.getElementById('new-notes').value,
  };

  if (!fields.name || !fields.address || !fields.lat || !fields.lng) {
    alert('Please fill in at least Site Name, Address, Latitude and Longitude.');
    return;
  }

  // Save to localStorage (persists across visits)
  try {
    const local = JSON.parse(localStorage.getItem('construction_local_sites') || '[]');
    local.push(fields);
    localStorage.setItem('construction_local_sites', JSON.stringify(local));
  } catch(e) {}

  allSites.push({ id: `local-${Date.now()}`, fields });
  closeAddSiteModal();
  populateFilters();
  renderMap();
  updateStats();
  document.getElementById('site-count-badge').textContent = `${allSites.length} projects tracked`;
}

// ── CSV export ──
function exportCSV() {
  const filtered = getFilteredSites();
  const headers = ['Name','Address','Neighborhood','Type','Status','Company','Site Owner','Value','Lat','Lng','Notes'];
  let csv = headers.join(',') + '\n';

  filtered.forEach(s => {
    const f = s.fields || s;
    const row = [
      f.name, f.address, f.neighborhood, f.type, f.status,
      f.company, f.siteOwner, f.value || '', f.lat || '', f.lng || '', f.notes || ''
    ].map(v => `"${(v || '').toString().replace(/"/g, '""')}"`);
    csv += row.join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hennepin-construction-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Filter event listeners ──
['filter-neighborhood','filter-company','filter-owner','filter-status','filter-type'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => { renderMap(); updateStats(); });
});
document.getElementById('filter-search').addEventListener('input', () => { renderMap(); updateStats(); });

// ── Init ──
loadData();
