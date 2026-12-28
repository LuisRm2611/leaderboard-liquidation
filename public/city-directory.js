const $ = selector => document.querySelector(selector);
const city = document.body.dataset.city;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const fieldValue = field => {
  if (typeof field === 'string' || typeof field === 'number') return String(field).trim();
  if (field && typeof field === 'object' && !Array.isArray(field)) return fieldValue(field.value);
  return '';
};
const inventoryValues = inventory => {
  const items = Array.isArray(inventory)
    ? inventory
    : inventory && typeof inventory === 'object' && Array.isArray(inventory.value)
      ? inventory.value
      : inventory == null ? [] : [inventory];
  return items.map(fieldValue).filter(Boolean);
};
const verificationFields = [
  { key: 'min_format', label: 'Format' },
  { key: 'manifest_status', label: 'Manifest' },
  { key: 'tax_resale_req', label: 'Tax / resale' },
  { key: 'warehouse_proof', label: 'Warehouse' },
  { key: 'shipping_mode', label: 'Shipping' }
];
const renderVerificationBadges = source => verificationFields.map(({ key, label }) =>
  `<span class="verification-badge"><strong>${label}:</strong> ${escapeHtml(fieldValue(source[key]) || 'Unconfirmed')}</span>`
).join('');
const safeUrl = value => {
  if (typeof value !== 'string' || !value.trim()) return '#';
  try {
    const url = new URL(value, location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '#';
  } catch {
    return '#';
  }
};
const cityPatterns = {
  Dallas: /\bdallas\b/,
  'Fort Worth': /\bfort\s+worth\b/,
  Arlington: /\barlington\b/
};
const dfwAreaPattern = /\b(?:dfw|metroplex)\b|\bdallas\s*[-–—]\s*fort\s+worth\b|\bdallas\s+fort\s+worth\b/;
let citySources = [];
let displayError = false;

function locationMatchesCity(location) {
  const text = fieldValue(location).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
  return Boolean(dfwAreaPattern.test(text) || cityPatterns[city]?.test(text));
}

function render() {
  const term = $('#query').value.trim().toLocaleLowerCase();
  const filtered = citySources.filter(source => {
    const searchText = [
      fieldValue(source.businessName),
      fieldValue(source.location),
      fieldValue(source.sourceType),
      ...inventoryValues(source.inventoryFocus)
    ].join(' ').toLocaleLowerCase();
    return searchText.includes(term);
  });
  const featured = filtered.filter(source => source.featured === true);
  const organic = filtered.filter(source => source.featured !== true);

  $('#count').innerHTML = `<strong>${filtered.length}</strong> Verified Source${filtered.length === 1 ? '' : 's'}`;
  $('#featured').hidden = featured.length === 0;
  $('#featured-list').innerHTML = featured.map(source => {
    const websiteUrl = safeUrl(fieldValue(source.website));
    return `
      <article class="featured-item">
        <a href="${websiteUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(fieldValue(source.businessName))}</a>
        <p><span class="featured-badge">Featured</span> ${escapeHtml(fieldValue(source.location))}</p>
        <div class="verification-badges featured-verification" aria-label="Verification details">${renderVerificationBadges(source)}</div>
        ${websiteUrl !== '#' ? `<a class="visit-link" href="${websiteUrl}" target="_blank" rel="noopener noreferrer">Visit site ↗</a>` : ''}
      </article>`;
  }).join('');

  $('#list').innerHTML = organic.length ? organic.map(source => {
    const chips = inventoryValues(source.inventoryFocus).slice(0, 2);
    const claimUrl = `claim.html?id=${encodeURIComponent(fieldValue(source.id))}`;
    const websiteUrl = safeUrl(fieldValue(source.website));
    const checkedAt = fieldValue(source.checkedAt);
    return `<tr>
      <td data-label="Business"><a class="business-link" href="${websiteUrl}" target="_blank" rel="noopener noreferrer">${escapeHtml(fieldValue(source.businessName) || 'Unnamed source')}</a>${websiteUrl !== '#' ? `<a class="visit-link" href="${websiteUrl}" target="_blank" rel="noopener noreferrer">Visit site ↗</a>` : ''}</td>
      <td class="status-cell" data-label="Status"><span class="status-badge"><span class="status-dot" aria-hidden="true"></span>Source Checked</span>${checkedAt ? `<time class="checked-date" datetime="${escapeHtml(checkedAt)}">${escapeHtml(checkedAt)}</time>` : ''}</td>
      <td class="subtle" data-label="Type">${escapeHtml(fieldValue(source.sourceType) || 'Not specified')}</td>
      <td class="subtle" data-label="Location">${escapeHtml(fieldValue(source.location) || 'Not specified')}</td>
      <td data-label="Inventory Focus"><div class="chips">${chips.map(item => `<span class="chip">${escapeHtml(item)}</span>`).join('')}</div></td>
      <td data-label="Verification"><div class="verification-badges">${renderVerificationBadges(source)}</div></td>
      <td data-label="Action"><div class="actions"><a class="claim-link" href="${claimUrl}">Claim / Update</a><button class="audit-button" type="button" data-audit-id="${escapeHtml(fieldValue(source.id))}">Audit note</button></div></td>
    </tr>`;
  }).join('') : `<tr><td colspan="7" class="empty"><strong>No matching sources</strong>Try another search, or check the full DFW directory.</td></tr>`;
}

function openAuditNote(source) {
  $('#dialog-business').textContent = fieldValue(source.businessName);
  $('#dialog-note').textContent = fieldValue(source.auditNote) || 'No audit note is available.';
  const evidence = $('#dialog-evidence');
  const auditEvidence = source.auditNote && typeof source.auditNote === 'object' ? source.auditNote.evidenceUrl : '';
  const firstEvidence = Array.isArray(source.evidence) ? source.evidence[0]?.url : '';
  const evidenceUrl = safeUrl(auditEvidence || firstEvidence || '');
  evidence.href = evidenceUrl;
  evidence.hidden = evidenceUrl === '#';
  $('#audit-dialog').showModal();
}

function showError(error) {
  displayError = true;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  $('#count').textContent = 'Directory error';
  $('#featured').hidden = true;
  $('#featured-list').replaceChildren();
  $('#list').innerHTML = '<tr><td colspan="7" class="empty"><strong>Could not display directory data</strong><code id="directory-error"></code></td></tr>';
  $('#directory-error').textContent = message;
}

function renderSafely() {
  if (displayError) return;
  try {
    render();
  } catch (error) {
    showError(error);
  }
}

$('#list').addEventListener('click', event => {
  const button = event.target.closest('[data-audit-id]');
  if (!button) return;
  const source = citySources.find(item => fieldValue(item.id) === button.dataset.auditId);
  if (source) openAuditNote(source);
});
$('#close-dialog').addEventListener('click', () => $('#audit-dialog').close());
$('#audit-dialog').addEventListener('click', event => {
  if (event.target === $('#audit-dialog')) $('#audit-dialog').close();
});
$('#query').addEventListener('input', renderSafely);

async function loadSources() {
  const response = await fetch('data/sources.json');
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText} while loading data/sources.json`);

  let data;
  try {
    data = await response.json();
  } catch (error) {
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    throw new Error(`Invalid JSON in data/sources.json (${detail})`);
  }
  if (!Array.isArray(data)) throw new TypeError('Expected data/sources.json to contain an array of records.');

  citySources = data.filter(source =>
    source && typeof source === 'object' && !Array.isArray(source) &&
    source.status === 'source-checked' && locationMatchesCity(source.location)
  );
  renderSafely();
}

loadSources().catch(showError);
