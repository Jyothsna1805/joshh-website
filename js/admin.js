/* ==========================================================================
   JOSHH® Saree Studio — Full Visual Store Admin, 4-Side Image Uploader & Editor
   ========================================================================== */

(function () {
  'use strict';

  const modal = document.getElementById('studio-modal');
  const body = document.getElementById('studio-body');
  const titleEl = document.getElementById('studio-panel-title');
  const modePill = document.getElementById('studio-mode-pill');
  const navBtns = document.querySelectorAll('[data-studio-tab]');
  const visualToggleBtn = document.getElementById('toggle-visual-edit');

  const TAB_TITLES = {
    products: 'Women’s Sarees, All-Sides Photos & Prices',
    hero: 'Hero Banner, Marquee & Campaign',
    worlds: 'Heritage Weaves Showcase Cards',
    brand: 'Logo, Theme Colors & Story',
    settings: 'Promo Codes, Shipping & Contact Info',
    orders: 'Customer Orders & Store Backup'
  };

  const SUBCATEGORY_OPTIONS = [
    { value: 'traditional', label: 'Women · Sarees — Traditional Sarees' },
    { value: 'party-wear', label: 'Women · Sarees — Party Wear Sarees' },
    { value: 'daily-wear', label: 'Women · Sarees — Daily Wear Sarees' },
    { value: 'shirts', label: 'Men — Shirts & Tops' },
    { value: 'ethnic', label: 'Men — Ethnic & Festive' },
    { value: 'casual', label: 'Men — Casual & Everyday' },
    { value: 'boys', label: 'Kids — Boys Wear' },
    { value: 'girls', label: 'Kids — Girls Wear' }
  ];

  const THEME_PRESETS = [
    {
      name: 'Signature Midnight & Gold',
      theme: { navy950: '#061122', navy900: '#0B1E3D', navy800: '#132D54', gold500: '#C6A15B', gold400: '#DFC080', ivory50: '#FAF8F4', ivory100: '#F3EFE7' }
    },
    {
      name: 'Obsidian & Champagne',
      theme: { navy950: '#0C0D10', navy900: '#16181F', navy800: '#252834', gold500: '#D1A954', gold400: '#E8CA82', ivory50: '#FAF9F6', ivory100: '#F1EFEA' }
    },
    {
      name: 'Royal Emerald & Gold',
      theme: { navy950: '#061C17', navy900: '#0B2E26', navy800: '#14453A', gold500: '#C9A45C', gold400: '#E4C687', ivory50: '#FAF8F3', ivory100: '#F2EFE6' }
    },
    {
      name: 'Regal Burgundy & Ivory',
      theme: { navy950: '#230812', navy900: '#3D0E20', navy800: '#591731', gold500: '#C9A15A', gold400: '#E6C687', ivory50: '#FCF9F6', ivory100: '#F5EEE8' }
    }
  ];

  let draft = null;
  let activeTab = 'products';
  let editingProductId = null;
  let ordersCache = [];

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateModeIndicator() {
    if (!modePill) return;
    if (window.JOSHHStore.isServerMode()) {
      modePill.innerHTML = '🟢 <strong>Disk Save Active</strong><br/>Uploads save to <code>assets/uploads/</code> &amp; edits to <code>data/store.json</code>';
    } else {
      modePill.innerHTML = '🟡 <strong>Browser Save Mode</strong><br/>Run <code>node server.js</code> for disk file uploads.';
    }
  }

  async function persistDraft(toastMsg = 'All changes saved live!') {
    const res = await window.JOSHHStore.save(draft);
    window.JOSHHApp.refresh(window.JOSHHStore.getData());
    updateModeIndicator();
    if (toastMsg) window.JOSHHApp.showToast(toastMsg);
    return res;
  }

  function openStudio(tab = 'products', productId = null) {
    if (window.JOSHHApp && window.JOSHHApp.closeAllOverlays) {
      window.JOSHHApp.closeAllOverlays();
    }
    draft = clone(window.JOSHHStore.getData());
    activeTab = tab;
    editingProductId = productId;
    modal.classList.add('open');
    document.body.classList.add('no-scroll');
    updateModeIndicator();
    renderStudio();
  }

  function closeStudio() {
    modal.classList.remove('open');
    document.body.classList.remove('no-scroll');
  }

  function videoUploaderHtml({ id, label, value, hint = 'MP4, WEBM, or MOV (keep under 25 MB for fast phone loading)' }) {
    const hasVal = Boolean(value && String(value).trim());
    return `
      <div class="studio-field">
        <label>${esc(label)}</label>
        <div class="uploader-box" data-dropzone="${esc(id)}" data-accept-video="1">
          <div style="width: 112px; height: 112px; border-radius: 8px; overflow: hidden; background: #061122; display: flex; align-items: center; justify-content: center; border: 1px solid rgba(11,30,61,0.16);">
            <video id="prev-${esc(id)}" src="${esc(value || '')}" muted playsinline controls style="width: 100%; height: 100%; object-fit: cover; display: ${hasVal ? 'block' : 'none'};"></video>
            <span id="empty-${esc(id)}" style="color: var(--gold-400); font-size: 0.72rem; text-align: center; padding: 8px; display: ${hasVal ? 'none' : 'block'};">🎬<br/>No Video</span>
          </div>
          <div class="uploader-box__controls">
            <div class="uploader-box__btns">
              <label class="file-upload-label">
                🎬 Upload Video
                <input type="file" accept="video/mp4,video/webm,video/quicktime,video/*" data-upload-target="${esc(id)}" data-upload-kind="video" />
              </label>
              <button type="button" class="mini-btn mini-btn--danger" data-clear-video="${esc(id)}" style="display: ${hasVal ? 'inline-flex' : 'none'};" id="clear-${esc(id)}">Remove Video</button>
              <span style="font-size: 0.7rem; color: var(--ink-400);">${esc(hint)}</span>
            </div>
            <input type="text" value="${esc(value || '')}" data-img-url="${esc(id)}" placeholder="Uploaded video path (or paste .mp4 URL)..." />
          </div>
        </div>
      </div>
    `;
  }

  function uploaderHtml({ id, label, value, previewClass = '', hint = 'Drag & drop or upload JPG/PNG/WEBP' }) {
    return `
      <div class="studio-field">
        <label>${esc(label)}</label>
        <div class="uploader-box" data-dropzone="${esc(id)}">
          <img src="${esc(value)}" alt="${esc(label)}" class="uploader-box__preview ${previewClass}" id="prev-${esc(id)}" />
          <div class="uploader-box__controls">
            <div class="uploader-box__btns">
              <label class="file-upload-label">
                ⬆ Upload Photo
                <input type="file" accept="image/*" data-upload-target="${esc(id)}" />
              </label>
              <span style="font-size: 0.7rem; color: var(--ink-400);">${esc(hint)}</span>
            </div>
            <input type="text" value="${esc(value)}" data-img-url="${esc(id)}" placeholder="Or paste image path / URL..." />
          </div>
        </div>
      </div>
    `;
  }

  function renderStudio() {
    titleEl.textContent = TAB_TITLES[activeTab] || 'JOSHH Saree Studio';
    navBtns.forEach((b) => b.classList.toggle('active', b.dataset.studioTab === activeTab));

    if (activeTab === 'products') {
      if (editingProductId) renderProductEditor();
      else renderProductsList();
    } else if (activeTab === 'hero') {
      renderHeroTab();
    } else if (activeTab === 'worlds') {
      renderWorldsTab();
    } else if (activeTab === 'brand') {
      renderBrandTab();
    } else if (activeTab === 'settings') {
      renderSettingsTab();
    } else if (activeTab === 'orders') {
      renderOrdersTab();
    }
  }

  /* ---------- TAB 1: SAREES LIST & 4-SIDE EDITOR ---------- */
  function renderProductsList() {
    const products = draft.products || [];
    body.innerHTML = `
      <div class="studio-card">
        <div class="studio-card__title">
          <span>Women’s Sarees (${products.length}) — Edit prices inline or click Edit to upload all 4 sides</span>
          <button type="button" class="btn btn--gold btn--sm" id="add-new-product-btn">+ Add New Saree</button>
        </div>

        <div class="admin-product-list">
          ${products
            .map(
              (p, idx) => `
              <div class="admin-product-row" data-p-idx="${idx}">
                <img src="${esc(p.image)}" alt="${esc(p.name)}" class="admin-product-row__img" />
                <div class="admin-product-row__meta">
                  <h4>${esc(p.name)}</h4>
                  <span>${esc((p.department || 'women').toUpperCase())} · ${esc(p.collection || p.subcategory || '')}${p.weaveType ? ' · ' + esc(p.weaveType) : ''} · ${(p.views || []).length || 4} Animated Sides</span>
                </div>
                <div class="inline-price-box">
                  <label>Price (₹)</label>
                  <input type="number" min="0" value="${Number(p.priceINR || 0)}" data-quick-price="${idx}" />
                </div>
                <div class="inline-price-box">
                  <label>MRP (₹)</label>
                  <input type="number" min="0" value="${Number(p.mrpINR || 0)}" data-quick-mrp="${idx}" />
                </div>
                <div class="row-actions">
                  <button type="button" class="mini-btn" data-edit-prod-id="${esc(p.id)}">✎ Edit &amp; Sides</button>
                  <button type="button" class="mini-btn" data-dup-prod="${idx}" title="Duplicate">⧉</button>
                  <button type="button" class="mini-btn mini-btn--danger" data-del-prod="${idx}" title="Delete">🗑</button>
                </div>
              </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderProductEditor() {
    const isNew = editingProductId === '__NEW__';
    const existing = isNew ? null : draft.products.find((p) => p.id === editingProductId);
    const defaultImg = 'assets/images/sarees/kanchipuram-front.jpg';

    const p = existing
      ? clone(existing)
      : {
          id: 'jsh-item-' + Date.now().toString(36),
          name: '',
          department: 'women',
          category: 'sarees',
          subcategory: 'traditional',
          weaveType: 'Kanchipuram Silk',
          collection: 'Traditional Sarees',
          tags: ['new'],
          badge: 'Traditional · Silk',
          badgeType: 'gold',
          priceINR: 8999,
          mrpINR: 11499,
          rating: 4.9,
          reviews: 24,
          fabric: '100% Pure Handloom Silk with Zari Border',
          image: defaultImg,
          views: [
            { label: 'Front Full Drape', caption: 'Full-length front silhouette & border fall', image: defaultImg, motion: 'motion-front' },
            { label: 'Side Pleats & Border', caption: 'Pleats & woven zari border sweep', image: defaultImg, motion: 'motion-side' },
            { label: 'Back & Grand Pallu', caption: 'Flowing zari pallu & back fall', image: defaultImg, motion: 'motion-back' },
            { label: 'Weave & Blouse Detail', caption: 'Close-up silk weave & blouse piece', image: defaultImg, motion: 'motion-detail' }
          ],
          sizes: ['Free Size (5.5m + 0.8m Blouse)', 'With Fall & Pico', 'Ready-to-Wear Pre-Pleated'],
          description: '',
          details: ['Length: 5.5 meters saree + 0.8 meter matching blouse piece', 'Authentic South Indian handloom weave']
        };

    const views = Array.isArray(p.views) && p.views.length === 4
      ? p.views
      : [
          { label: 'Front Full Drape', caption: 'Full-length front silhouette', image: p.image || defaultImg, motion: 'motion-front' },
          { label: 'Side Pleats & Border', caption: 'Side drape & border fall', image: p.image || defaultImg, motion: 'motion-side' },
          { label: 'Back & Grand Pallu', caption: 'Back drape & grand pallu', image: p.image || defaultImg, motion: 'motion-back' },
          { label: 'Weave & Blouse Detail', caption: 'Close-up zari weave & blouse', image: p.image || defaultImg, motion: 'motion-detail' }
        ];

    body.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
        <button type="button" class="mini-btn" id="back-to-products">← Back to All Sarees</button>
        <strong style="color: var(--navy-900); font-family: var(--font-display);">${isNew ? 'Add New South Indian Saree' : 'Editing: ' + esc(p.name)}</strong>
      </div>

      <form id="product-editor-form" class="studio-card">
        <input type="hidden" id="pe-id" value="${esc(p.id)}" />

        <div class="studio-card__title" style="margin-bottom: 10px;">
          <span>🎬 Product / Saree Showcase Video (Optional)</span>
        </div>
        <div style="margin-bottom: 20px;">
          ${videoUploaderHtml({
            id: 'pe-video',
            label: 'Saree / Outfit Video (MP4, WEBM, MOV — plays automatically when opened!)',
            value: p.video || ''
          })}
        </div>

        <div class="studio-card__title" style="margin-bottom: 10px;">
          <span>360° Complete-Sides Saree Photos (Animated when opened)</span>
        </div>
        <p style="font-size: 0.8rem; color: var(--ink-500); margin-bottom: 14px;">
          Upload all 4 sides of your saree below (Front, Side/Border, Back/Pallu, and Weave Close-up). Side 1 is also used as the main catalog cover photo.
        </p>

        <div class="studio-grid-2" style="margin-bottom: 20px;">
          ${views
            .map(
              (v, i) => `
              <div style="border: 1px solid var(--ivory-200); border-radius: 10px; padding: 12px; background: var(--ivory-50);">
                ${uploaderHtml({
                  id: `pe-view-${i}`,
                  label: `Side ${i + 1}: ${v.label}`,
                  value: v.image,
                  hint: 'Upload side photo'
                })}
                <div class="studio-grid-2" style="margin-top: 8px; gap: 8px;">
                  <input type="text" id="pe-vlabel-${i}" value="${esc(v.label)}" placeholder="Side Title" style="padding: 7px 9px; border: 1px solid rgba(11,30,61,0.2); border-radius: 4px; font-size: 0.78rem;" />
                  <input type="text" id="pe-vcap-${i}" value="${esc(v.caption)}" placeholder="Short caption" style="padding: 7px 9px; border: 1px solid rgba(11,30,61,0.2); border-radius: 4px; font-size: 0.78rem;" />
                </div>
              </div>`
            )
            .join('')}
        </div>

        <div class="studio-grid-2">
          <div class="studio-field">
            <label>Product / Saree Name *</label>
            <input type="text" id="pe-name" value="${esc(p.name)}" required placeholder="e.g. Kanchipuram Royal Silk Saree" />
          </div>
          <div class="studio-field">
            <label>Section (Men / Women / Kids) *</label>
            <select id="pe-department">
              <option value="women" ${(p.department || 'women') === 'women' ? 'selected' : ''}>Women</option>
              <option value="men" ${p.department === 'men' ? 'selected' : ''}>Men</option>
              <option value="kids" ${p.department === 'kids' ? 'selected' : ''}>Kids</option>
            </select>
          </div>
          <div class="studio-field">
            <label>Category / Saree Type *</label>
            <select id="pe-subcategory">
              ${SUBCATEGORY_OPTIONS.map((t) => `<option value="${t.value}" ${(p.subcategory || 'traditional') === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
            </select>
          </div>
          <div class="studio-field">
            <label>Weave / Style Tag</label>
            <input type="text" id="pe-weave" value="${esc(p.weaveType || '')}" placeholder="e.g. Kanchipuram Silk, Mysore Silk, Gadwal" />
          </div>
          <div class="studio-field">
            <label>Selling Price (₹ INR) *</label>
            <input type="number" id="pe-price" min="0" value="${Number(p.priceINR || 0)}" required />
          </div>
          <div class="studio-field">
            <label>Original MRP (₹ INR)</label>
            <input type="number" id="pe-mrp" min="0" value="${Number(p.mrpINR || 0)}" />
          </div>
          <div class="studio-field">
            <label>Origin / Collection Label</label>
            <input type="text" id="pe-collection" value="${esc(p.collection)}" placeholder="e.g. Tamil Nadu Heritage" />
          </div>
          <div class="studio-field">
            <label>Fabric &amp; Weave Details</label>
            <input type="text" id="pe-fabric" value="${esc(p.fabric)}" placeholder="e.g. 100% Pure Mulberry Silk with Zari" />
          </div>
          <div class="studio-field">
            <label>Badge Text</label>
            <input type="text" id="pe-badge" value="${esc(p.badge)}" placeholder="Pure Zari Silk / Handloom" />
          </div>
          <div class="studio-field">
            <label>Badge Style</label>
            <select id="pe-badgeType">
              <option value="gold" ${p.badgeType === 'gold' ? 'selected' : ''}>Crown Gold</option>
              <option value="navy" ${p.badgeType === 'navy' ? 'selected' : ''}>Midnight Navy</option>
              <option value="ivory" ${p.badgeType === 'ivory' ? 'selected' : ''}>Alabaster Ivory</option>
            </select>
          </div>
          <div class="studio-field studio-field--full">
            <label>Drape &amp; Finishing Options (comma-separated)</label>
            <input type="text" id="pe-sizes" value="${esc((p.sizes || []).join(', '))}" />
          </div>
          <div class="studio-field">
            <label>Rating (1.0 – 5.0)</label>
            <input type="number" id="pe-rating" min="1" max="5" step="0.1" value="${Number(p.rating || 4.9)}" />
          </div>
          <div class="studio-field">
            <label>Review Count</label>
            <input type="number" id="pe-reviews" min="0" value="${Number(p.reviews || 25)}" />
          </div>
          <div class="studio-field studio-field--full">
            <label>Saree Description</label>
            <textarea id="pe-description" rows="3">${esc(p.description)}</textarea>
          </div>
          <div class="studio-field studio-field--full">
            <label>Key Highlights (one bullet per line)</label>
            <textarea id="pe-details" rows="4">${esc((p.details || []).join('\n'))}</textarea>
          </div>
        </div>

        <div style="display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px;">
          <button type="button" class="btn btn--outline-navy btn--sm" id="cancel-product-edit">Cancel</button>
          <button type="submit" class="btn btn--gold btn--sm">${isNew ? 'Add Saree to Store' : 'Save Saree Changes'}</button>
        </div>
      </form>
    `;
  }

  /* ---------- TAB 2: HERO, MARQUEE & CAMPAIGN ---------- */
  function renderHeroTab() {
    const h = draft.hero;
    const c = draft.campaign;
    body.innerHTML = `
      <div class="studio-card">
        <div class="studio-card__title"><span>Hero Campaign Banner</span></div>
        ${uploaderHtml({ id: 'hero-image', label: 'Hero Background Photo (16:9 recommended)', value: h.image })}
        <div style="margin-top: 14px;">
          ${videoUploaderHtml({ id: 'hero-video', label: 'Hero Background Video (Optional MP4/WEBM — loops behind Hero headline)', value: h.video || '' })}
        </div>
        <div class="studio-grid-2" style="margin-top: 14px;">
          <div class="studio-field">
            <label>Crest Badge Text</label>
            <input type="text" data-bind="hero.crestLabel" value="${esc(h.crestLabel)}" />
          </div>
          <div class="studio-field">
            <label>Right Plaque Caption</label>
            <input type="text" data-bind="hero.plaqueCaption" value="${esc(h.plaqueCaption)}" />
          </div>
          <div class="studio-field">
            <label>Headline Line 1</label>
            <input type="text" data-bind="hero.titleLine1" value="${esc(h.titleLine1)}" />
          </div>
          <div class="studio-field">
            <label>Headline Line 2 (Gold Italic)</label>
            <input type="text" data-bind="hero.titleLine2" value="${esc(h.titleLine2)}" />
          </div>
          <div class="studio-field studio-field--full">
            <label>Hero Lead Description</label>
            <textarea data-bind="hero.lead">${esc(h.lead)}</textarea>
          </div>
          <div class="studio-field">
            <label>Primary Button Label</label>
            <input type="text" data-bind="hero.primaryCta" value="${esc(h.primaryCta)}" />
          </div>
          <div class="studio-field">
            <label>Secondary Button Label</label>
            <input type="text" data-bind="hero.secondaryCta" value="${esc(h.secondaryCta)}" />
          </div>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card__title"><span>Scrolling Marquee Strip</span></div>
        <div class="studio-field">
          <label>Ticker Items (one per line)</label>
          <textarea id="marquee-lines" rows="4">${esc((draft.marquee || []).join('\n'))}</textarea>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card__title"><span>Women’s Sarees Launch Banner</span></div>
        <div class="studio-grid-2">
          <div class="studio-field">
            <label>Eyebrow Label</label>
            <input type="text" data-bind="campaign.eyebrow" value="${esc(c.eyebrow)}" />
          </div>
          <div class="studio-field">
            <label>Featured Promo Code</label>
            <input type="text" data-bind="campaign.promoCode" value="${esc(c.promoCode)}" />
          </div>
          <div class="studio-field">
            <label>Campaign Heading</label>
            <input type="text" data-bind="campaign.title" value="${esc(c.title)}" />
          </div>
          <div class="studio-field">
            <label>Button Text</label>
            <input type="text" data-bind="campaign.cta" value="${esc(c.cta)}" />
          </div>
          <div class="studio-field studio-field--full">
            <label>Campaign Description</label>
            <textarea data-bind="campaign.desc">${esc(c.desc)}</textarea>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- TAB 3: HERITAGE WEAVES CARDS ---------- */
  function renderWorldsTab() {
    body.innerHTML = `
      <div class="studio-card">
        <div class="studio-card__title"><span>Section Heading</span></div>
        <div class="studio-grid-2">
          <div class="studio-field">
            <label>Eyebrow</label>
            <input type="text" data-bind="worldsHeader.eyebrow" value="${esc(draft.worldsHeader.eyebrow)}" />
          </div>
          <div class="studio-field">
            <label>Section Title</label>
            <input type="text" data-bind="worldsHeader.heading" value="${esc(draft.worldsHeader.heading)}" />
          </div>
          <div class="studio-field studio-field--full">
            <label>Subtitle</label>
            <textarea data-bind="worldsHeader.subtitle" rows="2">${esc(draft.worldsHeader.subtitle)}</textarea>
          </div>
        </div>
      </div>

      ${(draft.worlds || [])
        .map(
          (w, i) => `
          <div class="studio-card">
            <div class="studio-card__title"><span>Highlight Card ${i + 1}: ${esc(w.title)}</span></div>
            ${uploaderHtml({ id: `world-img-${i}`, label: `${w.title} Cover Photo`, value: w.image })}
            <div class="studio-grid-2" style="margin-top: 14px;">
              <div class="studio-field">
                <label>Small Tag</label>
                <input type="text" data-world-field="${i}.tag" value="${esc(w.tag)}" />
              </div>
              <div class="studio-field">
                <label>Card Title</label>
                <input type="text" data-world-field="${i}.title" value="${esc(w.title)}" />
              </div>
              <div class="studio-field">
                <label>CTA Text</label>
                <input type="text" data-world-field="${i}.cta" value="${esc(w.cta)}" />
              </div>
              <div class="studio-field">
                <label>Short Description</label>
                <input type="text" data-world-field="${i}.desc" value="${esc(w.desc)}" />
              </div>
            </div>
          </div>`
        )
        .join('')}
    `;
  }

  /* ---------- TAB 4: BRAND LOGO, THEME COLORS & STORY ---------- */
  function renderBrandTab() {
    const b = draft.brand;
    const t = draft.theme;
    const st = draft.story;

    body.innerHTML = `
      <div class="studio-card">
        <div class="studio-card__title"><span>Brand Name &amp; Logo Assets</span></div>
        <div class="studio-grid-2" style="margin-bottom: 16px;">
          <div class="studio-field">
            <label>Brand Name</label>
            <input type="text" data-bind="brand.name" value="${esc(b.name)}" />
          </div>
          <div class="studio-field">
            <label>Tagline</label>
            <input type="text" data-bind="brand.tagline" value="${esc(b.tagline)}" />
          </div>
        </div>
        <div class="studio-grid-2">
          ${uploaderHtml({ id: 'brand-logoCompact', label: 'Navbar Logo (Compact)', value: b.logoCompact, previewClass: 'uploader-box__preview--contain' })}
          ${uploaderHtml({ id: 'brand-logoFull', label: 'Full Crest Logo (Plaque & Story)', value: b.logoFull, previewClass: 'uploader-box__preview--contain' })}
          ${uploaderHtml({ id: 'brand-logoLight', label: 'Light Logo (Dark Footer & Banner)', value: b.logoLight, previewClass: 'uploader-box__preview--dark' })}
          ${uploaderHtml({ id: 'brand-logoEmblem', label: 'Emblem / Favicon Mark', value: b.logoEmblem, previewClass: 'uploader-box__preview--contain' })}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card__title"><span>Website Theme Color Customizer</span></div>
        <div class="theme-presets">
          ${THEME_PRESETS.map(
            (pr, i) => `
            <button type="button" class="theme-preset-btn" data-theme-preset="${i}">
              <div class="theme-preset-dots">
                <span style="background: ${pr.theme.navy900};"></span>
                <span style="background: ${pr.theme.gold500};"></span>
                <span style="background: ${pr.theme.ivory50};"></span>
              </div>
              <strong>${esc(pr.name)}</strong>
            </button>`
          ).join('')}
        </div>

        <div class="studio-grid-3">
          <div class="studio-field">
            <label>Primary Brand Navy</label>
            <input type="color" data-theme-key="navy900" value="${esc(t.navy900)}" style="height: 44px; padding: 4px;" />
          </div>
          <div class="studio-field">
            <label>Deep Dark Ink (Bar/Footer)</label>
            <input type="color" data-theme-key="navy950" value="${esc(t.navy950)}" style="height: 44px; padding: 4px;" />
          </div>
          <div class="studio-field">
            <label>Gold Luxury Accent</label>
            <input type="color" data-theme-key="gold500" value="${esc(t.gold500)}" style="height: 44px; padding: 4px;" />
          </div>
          <div class="studio-field">
            <label>Light Gold Highlight</label>
            <input type="color" data-theme-key="gold400" value="${esc(t.gold400)}" style="height: 44px; padding: 4px;" />
          </div>
          <div class="studio-field">
            <label>Page Canvas Background</label>
            <input type="color" data-theme-key="ivory50" value="${esc(t.ivory50)}" style="height: 44px; padding: 4px;" />
          </div>
          <div class="studio-field">
            <label>Soft Section Tint</label>
            <input type="color" data-theme-key="ivory100" value="${esc(t.ivory100)}" style="height: 44px; padding: 4px;" />
          </div>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card__title"><span>Brand Heritage Story &amp; Handloom Photo</span></div>
        ${uploaderHtml({ id: 'story-atelierImage', label: 'Handloom Craft Photo', value: st.atelierImage })}
        <div class="studio-grid-2" style="margin-top: 14px;">
          <div class="studio-field">
            <label>Story Eyebrow</label>
            <input type="text" data-bind="story.eyebrow" value="${esc(st.eyebrow)}" />
          </div>
          <div class="studio-field">
            <label>Story Heading</label>
            <input type="text" data-bind="story.heading" value="${esc(st.heading)}" />
          </div>
          <div class="studio-field studio-field--full">
            <label>Story Paragraph</label>
            <textarea data-bind="story.body" rows="3">${esc(st.body)}</textarea>
          </div>
          <div class="studio-field">
            <label>Photo Caption Title</label>
            <input type="text" data-bind="story.atelierTitle" value="${esc(st.atelierTitle)}" />
          </div>
          <div class="studio-field">
            <label>Photo Caption Subtitle</label>
            <input type="text" data-bind="story.atelierSubtitle" value="${esc(st.atelierSubtitle)}" />
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- TAB 5: PROMOS, SHIPPING & CONTACT ---------- */
  function renderSettingsTab() {
    const cm = draft.commerce;
    const ann = draft.announcement;
    const f = draft.footer;

    body.innerHTML = `
      <div class="studio-card">
        <div class="studio-card__title"><span>Shipping, Currency &amp; Announcement Bar</span></div>
        <div class="studio-grid-3">
          <div class="studio-field">
            <label>Free Shipping Above (₹)</label>
            <input type="number" min="0" data-bind-num="commerce.freeShippingINR" value="${Number(cm.freeShippingINR || 2999)}" />
          </div>
          <div class="studio-field">
            <label>Standard Shipping Fee (₹)</label>
            <input type="number" min="0" data-bind-num="commerce.shippingFeeINR" value="${Number(cm.shippingFeeINR || 199)}" />
          </div>
          <div class="studio-field">
            <label>INR → USD Rate</label>
            <input type="number" step="0.001" data-bind-num="commerce.inrToUsd" value="${Number(cm.inrToUsd || 0.012)}" />
          </div>
          <div class="studio-field">
            <label>Top Bar Shipping Text</label>
            <input type="text" data-bind="announcement.text" value="${esc(ann.text)}" />
          </div>
          <div class="studio-field">
            <label>Top Bar Offer Text</label>
            <input type="text" data-bind="announcement.promoIntro" value="${esc(ann.promoIntro)}" />
          </div>
          <div class="studio-field">
            <label>Featured Promo Code</label>
            <input type="text" data-bind="announcement.featuredPromo" value="${esc(ann.featuredPromo)}" />
          </div>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card__title">
          <span>Active Discount Promo Codes</span>
          <button type="button" class="mini-btn" id="add-promo-row">+ Add Promo Code</button>
        </div>
        <div id="promo-codes-editor" style="display: grid; gap: 10px;">
          ${(cm.promoCodes || [])
            .map(
              (pc, idx) => `
              <div style="display: grid; grid-template-columns: 1fr 120px 1.4fr auto; gap: 10px; align-items: center;">
                <input type="text" value="${esc(pc.code)}" data-promo-field="${idx}.code" placeholder="CODE" style="padding: 9px; border: 1px solid rgba(11,30,61,0.22); border-radius: 4px; text-transform: uppercase;" />
                <input type="number" min="1" max="90" value="${Number(pc.percent || 10)}" data-promo-field="${idx}.percent" placeholder="% Off" style="padding: 9px; border: 1px solid rgba(11,30,61,0.22); border-radius: 4px;" />
                <input type="text" value="${esc(pc.label)}" data-promo-field="${idx}.label" placeholder="Display Label" style="padding: 9px; border: 1px solid rgba(11,30,61,0.22); border-radius: 4px;" />
                <button type="button" class="mini-btn mini-btn--danger" data-del-promo="${idx}">✕</button>
              </div>`
            )
            .join('')}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card__title"><span>Contact, Social &amp; Footer Information</span></div>
        <div class="studio-grid-2">
          <div class="studio-field">
            <label>Support Email</label>
            <input type="text" data-bind="footer.email" value="${esc(f.email)}" />
          </div>
          <div class="studio-field">
            <label>Phone / WhatsApp Number</label>
            <input type="text" data-bind="footer.phone" value="${esc(f.phone)}" />
          </div>
          <div class="studio-field">
            <label>Business Hours</label>
            <input type="text" data-bind="footer.hours" value="${esc(f.hours)}" />
          </div>
          <div class="studio-field">
            <label>Shipping Coverage Text</label>
            <input type="text" data-bind="footer.shippingNote" value="${esc(f.shippingNote)}" />
          </div>
          <div class="studio-field">
            <label>Instagram URL</label>
            <input type="text" data-bind="footer.instagram" value="${esc(f.instagram)}" />
          </div>
          <div class="studio-field">
            <label>Facebook URL</label>
            <input type="text" data-bind="footer.facebook" value="${esc(f.facebook)}" />
          </div>
          <div class="studio-field studio-field--full">
            <label>Footer Brand About Text</label>
            <textarea data-bind="footer.about" rows="2">${esc(f.about)}</textarea>
          </div>
          <div class="studio-field studio-field--full">
            <label>Copyright Notice</label>
            <input type="text" data-bind="footer.copyright" value="${esc(f.copyright)}" />
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- TAB 6: ORDERS & BACKUP ---------- */
  async function renderOrdersTab() {
    body.innerHTML = `<div class="studio-card"><p style="color: var(--ink-500);">Loading orders...</p></div>`;
    ordersCache = await window.JOSHHStore.getOrders();

    body.innerHTML = `
      <div class="studio-card">
        <div class="studio-card__title">
          <span>Customer Orders (${ordersCache.length})</span>
          <button type="button" class="mini-btn" id="refresh-orders">↻ Refresh</button>
        </div>
        ${
          ordersCache.length === 0
            ? `<p style="color: var(--ink-500); font-size: 0.9rem;">No customer orders yet. Orders placed via Checkout will automatically appear here.</p>`
            : ordersCache
                .map(
                  (o) => `
                  <div class="order-card">
                    <div class="order-card__top">
                      <div>
                        <strong style="color: var(--navy-900); font-family: var(--font-display);">${esc(o.id)}</strong>
                        <span style="margin-left: 10px; font-size: 0.78rem; color: var(--ink-500);">${new Date(o.createdAt).toLocaleString()}</span>
                      </div>
                      <div style="display: flex; align-items: center; gap: 10px;">
                        <strong style="color: var(--navy-900);">₹${Math.round(o.totalINR || 0).toLocaleString('en-IN')} (${esc(o.paymentMethod)})</strong>
                        <select data-order-status="${esc(o.id)}" style="padding: 6px 10px; border: 1px solid var(--gold-500); border-radius: 4px; font-size: 0.78rem; font-weight: 700;">
                          ${['Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled']
                            .map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`)
                            .join('')}
                        </select>
                      </div>
                    </div>
                    <div style="font-size: 0.84rem; color: var(--ink-700); margin-bottom: 8px;">
                      <strong>${esc(o.customer?.name)}</strong> · ${esc(o.customer?.phone)} · ${esc(o.customer?.address)}, ${esc(o.customer?.city)} ${esc(o.customer?.pin)}
                    </div>
                    <div style="font-size: 0.8rem; color: var(--ink-500);">
                      ${(o.items || []).map((i) => `${esc(i.name)} (${esc(i.size)}) × ${i.qty}`).join(' &nbsp;|&nbsp; ')}
                    </div>
                  </div>`
                )
                .join('')
        }
      </div>

      <div class="studio-card">
        <div class="studio-card__title"><span>Backup, Export &amp; Reset</span></div>
        <p style="font-size: 0.86rem; color: var(--ink-500); margin-bottom: 14px;">
          Download a complete JSON backup of all your sarees, prices, and store settings — or restore a backup anytime.
        </p>
        <div style="display: flex; flex-wrap: wrap; gap: 10px;">
          <button type="button" class="btn btn--primary btn--sm" id="export-store-json">⬇ Export Store Backup (.json)</button>
          <label class="file-upload-label" style="padding: 10px 18px;">
            ⬆ Import Backup (.json)
            <input type="file" accept="application/json" id="import-store-json" />
          </label>
          <button type="button" class="mini-btn mini-btn--danger" id="reset-store-default" style="padding: 10px 16px;">↺ Reset to Default 5 South Indian Sarees</button>
        </div>
      </div>
    `;
  }

  function setPath(obj, dotPath, value) {
    const parts = dotPath.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]]) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function applyImageValue(targetId, url) {
    const prev = document.getElementById('prev-' + targetId);
    const emptyEl = document.getElementById('empty-' + targetId);
    const clearBtn = document.getElementById('clear-' + targetId);
    const urlInput = body.querySelector(`[data-img-url="${targetId}"]`);
    if (urlInput) urlInput.value = url;

    if (prev && prev.tagName === 'VIDEO') {
      if (url) {
        prev.src = url;
        prev.style.display = 'block';
        prev.load();
      } else {
        prev.pause();
        prev.removeAttribute('src');
        prev.style.display = 'none';
      }
      if (emptyEl) emptyEl.style.display = url ? 'none' : 'block';
      if (clearBtn) clearBtn.style.display = url ? 'inline-flex' : 'none';
    } else if (prev) {
      prev.src = url;
    }

    if (targetId === 'hero-image') {
      draft.hero.image = url;
    } else if (targetId === 'hero-video') {
      draft.hero.video = url;
    } else if (targetId.startsWith('world-img-')) {
      const idx = Number(targetId.replace('world-img-', ''));
      if (draft.worlds[idx]) draft.worlds[idx].image = url;
    } else if (targetId.startsWith('brand-')) {
      const key = targetId.replace('brand-', '');
      draft.brand[key] = url;
    } else if (targetId === 'story-atelierImage') {
      draft.story.atelierImage = url;
    }
  }

  async function handleFileUpload(file, targetId) {
    try {
      const isVid = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name);
      window.JOSHHApp.showToast(isVid ? `Uploading video (${(file.size / (1024 * 1024)).toFixed(1)} MB)...` : 'Uploading photo...');
      const res = await window.JOSHHStore.uploadMedia(file);
      applyImageValue(targetId, res.url);
      if (!targetId.startsWith('pe-view-') && targetId !== 'pe-video') {
        await persistDraft(res.mode === 'server' ? `${isVid ? 'Video' : 'Photo'} saved to ${res.url}` : `${isVid ? 'Video' : 'Photo'} uploaded!`);
      } else {
        window.JOSHHApp.showToast(`${isVid ? 'Video' : 'Side photo'} uploaded (${res.filename}) — click Save Saree Changes!`);
      }
    } catch (err) {
      window.JOSHHApp.showToast(err.message || 'Upload failed');
    }
  }

  // Hide admin editing chrome automatically on the public live site for visitors/friends
  // (Owner can edit anytime at http://localhost:8080 or by adding ?studio=1 to the URL)
  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.protocol === 'file:' ||
    new URLSearchParams(window.location.search).get('studio') === '1';

  if (!isLocalHost) {
    document.querySelectorAll('#open-studio-top, #open-studio-header, #visual-edit-pill, [data-open-studio-tab]').forEach((el) => {
      el.style.display = 'none';
    });
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  document.getElementById('open-studio-top').addEventListener('click', () => openStudio('products'));
  document.getElementById('open-studio-header').addEventListener('click', () => openStudio('products'));
  document.getElementById('close-studio-top').addEventListener('click', closeStudio);
  document.getElementById('close-studio-sidebar').addEventListener('click', closeStudio);

  const publishBtn = document.getElementById('studio-publish-live');
  if (publishBtn) {
    publishBtn.addEventListener('click', async () => {
      const productForm = document.getElementById('product-editor-form');
      if (productForm) {
        productForm.requestSubmit();
      } else {
        await persistDraft(null);
      }
      if (!window.JOSHHStore.isServerMode()) {
        window.JOSHHApp.showToast('Start local server (start-joshh.bat) to publish live to GitHub Pages');
        return;
      }
      const origText = publishBtn.textContent;
      publishBtn.disabled = true;
      publishBtn.textContent = 'Publishing...';
      try {
        const res = await fetch('/api/publish', { method: 'POST' });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || 'Publish failed');
        window.JOSHHApp.showToast('🚀 Published live! Your public link updates in ~30 seconds.');
      } catch (err) {
        window.JOSHHApp.showToast('Publish error: ' + err.message);
      } finally {
        publishBtn.disabled = false;
        publishBtn.textContent = origText;
      }
    });
  }

  visualToggleBtn.addEventListener('click', () => {
    const active = document.body.classList.toggle('visual-edit-active');
    visualToggleBtn.textContent = active ? 'Inline Edit: ON' : 'Inline Edit: OFF';
    visualToggleBtn.classList.toggle('secondary', !active);
    window.JOSHHApp.showToast(active ? 'Inline Edit Mode ON — click ✎ on any saree or section!' : 'Inline Edit Mode OFF');
  });

  navBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.studioTab;
      editingProductId = null;
      renderStudio();
    });
  });

  document.getElementById('studio-save-all').addEventListener('click', async () => {
    const productForm = document.getElementById('product-editor-form');
    if (productForm) {
      productForm.requestSubmit();
      return;
    }
    await persistDraft('All store changes saved!');
  });

  document.addEventListener('click', (e) => {
    const tabTrigger = e.target.closest('[data-open-studio-tab]');
    if (tabTrigger) {
      e.preventDefault();
      const tab = tabTrigger.dataset.openStudioTab;
      const isNew = tabTrigger.dataset.studioNewProduct === '1';
      openStudio(tab, isNew ? '__NEW__' : null);
      return;
    }

    const editProdChip = e.target.closest('[data-edit-product]');
    if (editProdChip) {
      e.preventDefault();
      e.stopPropagation();
      openStudio('products', editProdChip.dataset.editProduct);
    }
  });

  body.addEventListener('click', async (e) => {
    if (e.target.id === 'add-new-product-btn') {
      editingProductId = '__NEW__';
      renderProductEditor();
      return;
    }
    if (e.target.id === 'back-to-products' || e.target.id === 'cancel-product-edit') {
      editingProductId = null;
      renderProductsList();
      return;
    }

    const clearVid = e.target.closest('[data-clear-video]');
    if (clearVid) {
      const tid = clearVid.dataset.clearVideo;
      applyImageValue(tid, '');
      if (tid === 'hero-video') {
        await persistDraft('Hero video removed');
      } else {
        window.JOSHHApp.showToast('Video removed — click Save Saree Changes to apply');
      }
      return;
    }

    const editBtn = e.target.closest('[data-edit-prod-id]');
    if (editBtn) {
      editingProductId = editBtn.dataset.editProdId;
      renderProductEditor();
      return;
    }

    const dupBtn = e.target.closest('[data-dup-prod]');
    if (dupBtn) {
      const idx = Number(dupBtn.dataset.dupProd);
      const orig = draft.products[idx];
      if (orig) {
        const copy = clone(orig);
        copy.id = 'jsh-saree-' + Date.now().toString(36);
        copy.name = orig.name + ' (Copy)';
        draft.products.splice(idx + 1, 0, copy);
        await persistDraft('Saree duplicated!');
        renderProductsList();
      }
      return;
    }

    const delBtn = e.target.closest('[data-del-prod]');
    if (delBtn) {
      const idx = Number(delBtn.dataset.delProd);
      const item = draft.products[idx];
      if (item && confirm(`Delete "${item.name}" from your store?`)) {
        draft.products.splice(idx, 1);
        await persistDraft(`Deleted "${item.name}"`);
        renderProductsList();
      }
      return;
    }

    const presetBtn = e.target.closest('[data-theme-preset]');
    if (presetBtn) {
      const p = THEME_PRESETS[Number(presetBtn.dataset.themePreset)];
      if (p) {
        draft.theme = { ...draft.theme, ...p.theme };
        await persistDraft(`Applied "${p.name}" color palette!`);
        renderBrandTab();
      }
      return;
    }

    if (e.target.id === 'add-promo-row') {
      draft.commerce.promoCodes.push({ code: 'SAREE10', percent: 10, label: 'SAREE10 (10% OFF)' });
      renderSettingsTab();
      return;
    }

    const delPromo = e.target.closest('[data-del-promo]');
    if (delPromo) {
      draft.commerce.promoCodes.splice(Number(delPromo.dataset.delPromo), 1);
      await persistDraft('Promo code removed');
      renderSettingsTab();
      return;
    }

    if (e.target.id === 'refresh-orders') {
      renderOrdersTab();
      return;
    }

    if (e.target.id === 'export-store-json') {
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `joshh-sarees-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      window.JOSHHApp.showToast('Store backup downloaded!');
      return;
    }

    if (e.target.id === 'reset-store-default') {
      if (confirm('Reset store to the default 5 South Indian Women’s Sarees?')) {
        draft = clone(await window.JOSHHStore.resetToDefault());
        window.JOSHHApp.refresh(draft);
        window.JOSHHApp.showToast('Store reset to default South Indian Sarees');
        renderStudio();
      }
    }
  });

  body.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.bind) {
      setPath(draft, el.dataset.bind, el.value);
      return;
    }
    if (el.dataset.bindNum) {
      setPath(draft, el.dataset.bindNum, Number(el.value || 0));
      return;
    }
    if (el.dataset.imgUrl) {
      applyImageValue(el.dataset.imgUrl, el.value.trim());
      return;
    }
    if (el.dataset.themeKey) {
      draft.theme[el.dataset.themeKey] = el.value;
      window.JOSHHApp.refresh(draft);
      return;
    }
    if (el.dataset.worldField) {
      const [idx, key] = el.dataset.worldField.split('.');
      if (draft.worlds[Number(idx)]) draft.worlds[Number(idx)][key] = el.value;
      return;
    }
    if (el.dataset.promoField) {
      const [idx, key] = el.dataset.promoField.split('.');
      const target = draft.commerce.promoCodes[Number(idx)];
      if (target) target[key] = key === 'percent' ? Number(el.value || 0) : el.value;
      return;
    }
    if (el.id === 'marquee-lines') {
      draft.marquee = el.value.split('\n').map((s) => s.trim()).filter(Boolean);
    }
  });

  body.addEventListener('change', async (e) => {
    const el = e.target;

    if (el.dataset.uploadTarget && el.files && el.files[0]) {
      await handleFileUpload(el.files[0], el.dataset.uploadTarget);
      el.value = '';
      return;
    }

    if (el.dataset.quickPrice !== undefined) {
      const idx = Number(el.dataset.quickPrice);
      if (draft.products[idx]) {
        draft.products[idx].priceINR = Math.max(0, Number(el.value || 0));
        await persistDraft(`Updated price for "${draft.products[idx].name}" to ₹${draft.products[idx].priceINR.toLocaleString('en-IN')}`);
      }
      return;
    }

    if (el.dataset.quickMrp !== undefined) {
      const idx = Number(el.dataset.quickMrp);
      if (draft.products[idx]) {
        draft.products[idx].mrpINR = Math.max(0, Number(el.value || 0));
        await persistDraft(`Updated MRP for "${draft.products[idx].name}"`);
      }
      return;
    }

    if (el.dataset.orderStatus) {
      await window.JOSHHStore.updateOrderStatus(el.dataset.orderStatus, el.value);
      window.JOSHHApp.showToast(`Order ${el.dataset.orderStatus} marked as ${el.value}`);
      return;
    }

    if (el.id === 'import-store-json' && el.files && el.files[0]) {
      try {
        const text = await el.files[0].text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed.products)) throw new Error('Invalid JOSHH backup JSON');
        draft = parsed;
        await persistDraft('Backup imported & restored!');
        renderStudio();
      } catch (err) {
        window.JOSHHApp.showToast('Import failed: ' + err.message);
      }
      el.value = '';
    }
  });

  body.addEventListener('dragover', (e) => {
    const dz = e.target.closest('[data-dropzone]');
    if (dz) {
      e.preventDefault();
      dz.classList.add('dragover');
    }
  });

  body.addEventListener('dragleave', (e) => {
    const dz = e.target.closest('[data-dropzone]');
    if (dz) dz.classList.remove('dragover');
  });

  body.addEventListener('drop', async (e) => {
    const dz = e.target.closest('[data-dropzone]');
    if (!dz) return;
    e.preventDefault();
    dz.classList.remove('dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) await handleFileUpload(file, dz.dataset.dropzone);
  });

  body.addEventListener('submit', async (e) => {
    if (e.target.id !== 'product-editor-form') return;
    e.preventDefault();

    const id = document.getElementById('pe-id').value;
    const motions = ['motion-front', 'motion-side', 'motion-back', 'motion-detail'];
    const fallbackImg = 'assets/images/sarees/kanchipuram-front.jpg';

    const views = [0, 1, 2, 3].map((i) => {
      const url = body.querySelector(`[data-img-url="pe-view-${i}"]`)?.value.trim() || fallbackImg;
      const label = document.getElementById(`pe-vlabel-${i}`)?.value.trim() || `Side ${i + 1}`;
      const caption = document.getElementById(`pe-vcap-${i}`)?.value.trim() || '';
      return { label, caption, image: url, motion: motions[i] };
    });

    const sizes = document
      .getElementById('pe-sizes')
      .value.split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const details = document
      .getElementById('pe-details')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const dept = document.getElementById('pe-department').value || 'women';
    const subcat = document.getElementById('pe-subcategory').value || 'traditional';
    const weave = document.getElementById('pe-weave').value.trim();
    const videoUrl = body.querySelector('[data-img-url="pe-video"]')?.value.trim() || '';

    const updated = {
      id,
      name: document.getElementById('pe-name').value.trim(),
      department: dept,
      category: dept === 'women' ? 'sarees' : subcat,
      subcategory: subcat,
      weaveType: weave,
      collection: document.getElementById('pe-collection').value.trim() || (subcat === 'party-wear' ? 'Party Wear Sarees' : subcat === 'daily-wear' ? 'Daily Wear Sarees' : 'Traditional Sarees'),
      tags: ['new'],
      badge: document.getElementById('pe-badge').value.trim(),
      badgeType: document.getElementById('pe-badgeType').value,
      priceINR: Math.max(0, Number(document.getElementById('pe-price').value || 0)),
      mrpINR: Math.max(0, Number(document.getElementById('pe-mrp').value || 0)),
      rating: Math.min(5, Math.max(1, Number(document.getElementById('pe-rating').value || 4.9))),
      reviews: Math.max(0, Number(document.getElementById('pe-reviews').value || 0)),
      fabric: document.getElementById('pe-fabric').value.trim(),
      image: views[0].image,
      video: videoUrl,
      views,
      sizes: sizes.length ? sizes : ['Free Size (5.5m + 0.8m Blouse)'],
      description: document.getElementById('pe-description').value.trim(),
      details
    };

    const existingIdx = draft.products.findIndex((p) => p.id === id);
    if (existingIdx > -1) {
      draft.products[existingIdx] = updated;
    } else {
      draft.products.unshift(updated);
    }

    await persistDraft(`Saved "${updated.name}" with 4-side 360° view!`);
    editingProductId = null;
    renderProductsList();
  });

  window.JOSHHAdmin = { open: openStudio, close: closeStudio };
})();
