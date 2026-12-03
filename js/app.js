/* ==========================================================================
   JOSHH® Women's South Indian Sarees Storefront & 360° Complete-Sides Engine
   ========================================================================== */

(function () {
  'use strict';

  const SIZE_GUIDE = window.JOSHH_SIZE_GUIDE || { saree: [] };
  const SAREE_SLIDE_MS = 4200;

  const SUBCATEGORY_LABELS = {
    traditional: 'Traditional Sarees',
    'party-wear': 'Party Wear Sarees',
    'daily-wear': 'Daily Wear Sarees',
    shirts: 'Men’s Shirts',
    ethnic: 'Men’s Ethnic',
    casual: 'Everyday Essentials',
    boys: 'Boys Wear',
    girls: 'Girls Wear'
  };

  const state = {
    store: null,
    department: 'women',
    filter: 'all',
    sort: 'featured',
    currency: localStorage.getItem('joshh_currency') || 'INR',
    cart: JSON.parse(localStorage.getItem('joshh_cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('joshh_wishlist') || '[]'),
    promoCode: localStorage.getItem('joshh_promo') || '',
    activeQuickView: null
  };

  let sareeTimer = null;
  let dragStartX = null;

  const dom = {
    header: document.getElementById('site-header'),
    grid: document.getElementById('products-grid'),
    categoriesGrid: document.getElementById('categories-grid'),
    count: document.getElementById('catalog-count'),
    sortSelect: document.getElementById('sort-select'),
    filterPills: document.querySelectorAll('.filter-pill'),
    announcementThreshold: document.getElementById('announcement-threshold'),
    currencyBtns: document.querySelectorAll('[data-currency]'),

    backdrop: document.getElementById('backdrop'),
    cartDrawer: document.getElementById('cart-drawer'),
    wishlistDrawer: document.getElementById('wishlist-drawer'),
    mobileNavDrawer: document.getElementById('mobile-nav-drawer'),
    searchOverlay: document.getElementById('search-overlay'),
    quickviewModal: document.getElementById('quickview-modal'),
    checkoutModal: document.getElementById('checkout-modal'),

    cartCount: document.getElementById('cart-count'),
    wishlistCount: document.getElementById('wishlist-count'),
    cartItemsContainer: document.getElementById('cart-items-container'),
    cartFooter: document.getElementById('cart-footer'),
    cartSubtotal: document.getElementById('cart-subtotal'),
    cartDiscountRow: document.getElementById('cart-discount-row'),
    appliedCodeLabel: document.getElementById('applied-code-label'),
    cartDiscount: document.getElementById('cart-discount'),
    cartShipping: document.getElementById('cart-shipping'),
    cartTotal: document.getElementById('cart-total'),
    shippingMeterText: document.getElementById('shipping-meter-text'),
    shippingMeterFill: document.getElementById('shipping-meter-fill'),
    promoInput: document.getElementById('promo-input'),

    wishlistItemsContainer: document.getElementById('wishlist-items-container'),
    quickviewContent: document.getElementById('quickview-content'),
    checkoutBody: document.getElementById('checkout-body'),
    searchInput: document.getElementById('search-input'),
    searchResults: document.getElementById('search-results'),

    newsletterForm: document.getElementById('newsletter-form'),
    newsletterEmail: document.getElementById('newsletter-email'),
    newsletterStatus: document.getElementById('newsletter-status'),
    toast: document.getElementById('toast')
  };

  function getStore() {
    return state.store || window.JOSHHStore.getData();
  }

  function getProducts() {
    return getStore().products || [];
  }

  function getCommerce() {
    return getStore().commerce || { freeShippingINR: 2999, shippingFeeINR: 199, inrToUsd: 0.012, promoCodes: [] };
  }

  function getPromoMap() {
    const map = {};
    (getCommerce().promoCodes || []).forEach((p) => {
      if (p.code) map[p.code.toUpperCase()] = p;
    });
    return map;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMoney(amountINR) {
    const rate = Number(getCommerce().inrToUsd) || 0.012;
    if (state.currency === 'USD') {
      const usd = Math.round(Number(amountINR || 0) * rate);
      return '$' + usd.toLocaleString('en-US');
    }
    return '₹' + Math.round(Number(amountINR || 0)).toLocaleString('en-IN');
  }

  function saveLocalUserState() {
    localStorage.setItem('joshh_cart', JSON.stringify(state.cart));
    localStorage.setItem('joshh_wishlist', JSON.stringify(state.wishlist));
    localStorage.setItem('joshh_currency', state.currency);
    localStorage.setItem('joshh_promo', state.promoCode);
  }

  let toastTimer = null;
  function showToast(message) {
    dom.toast.innerHTML = `<span style="color: var(--gold-400);">✦</span> ${message}`;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2900);
  }

  function getProductById(id) {
    return getProducts().find((p) => p.id === id);
  }

  function isVideoUrl(url) {
    if (!url) return false;
    return /^data:video\//i.test(url) || /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url);
  }

  // Ensure every saree always has animated sides — and prepend uploaded Video first if present!
  function getSareeViews(product) {
    let photoViews;
    if (Array.isArray(product.views) && product.views.length >= 2) {
      photoViews = product.views.map((v, idx) => ({
        label: v.label || ['Front Full Drape', 'Side Pleats & Border', 'Back & Grand Pallu', 'Weave & Blouse Detail'][idx % 4],
        caption: v.caption || 'Complete handloom saree showcase',
        image: v.image || product.image,
        isVideo: isVideoUrl(v.image),
        motion: v.motion || ['motion-front', 'motion-side', 'motion-back', 'motion-detail'][idx % 4]
      }));
    } else {
      const baseImg = product.image;
      photoViews = [
        { label: 'Front Full Drape', caption: 'Full-length front silhouette & drape fall', image: baseImg, isVideo: isVideoUrl(baseImg), motion: 'motion-front' },
        { label: 'Side Pleats & Border', caption: 'Pleats fall & woven zari border sweep', image: baseImg, isVideo: isVideoUrl(baseImg), motion: 'motion-side' },
        { label: 'Back & Grand Pallu', caption: 'Flowing pallu & back drape presentation', image: baseImg, isVideo: isVideoUrl(baseImg), motion: 'motion-back' },
        { label: 'Weave & Detail', caption: 'Close-up handloom texture & threadwork', image: baseImg, isVideo: isVideoUrl(baseImg), motion: 'motion-detail' }
      ];
    }

    if (product.video && String(product.video).trim()) {
      return [
        {
          label: 'Saree Video',
          caption: 'Real motion showcase — drape, zari shine & fall',
          image: product.video.trim(),
          poster: product.image,
          isVideo: true,
          motion: ''
        },
        ...photoViews
      ];
    }
    return photoViews;
  }

  function stopSareeAnimation() {
    if (sareeTimer) {
      clearTimeout(sareeTimer);
      clearInterval(sareeTimer);
      sareeTimer = null;
    }
    const viewer = document.getElementById('saree-viewer');
    if (viewer) {
      viewer.querySelectorAll('video').forEach((v) => v.pause());
    }
  }

  function closeAllOverlays() {
    stopSareeAnimation();
    [
      dom.cartDrawer,
      dom.wishlistDrawer,
      dom.mobileNavDrawer,
      dom.searchOverlay,
      dom.quickviewModal,
      dom.checkoutModal
    ].forEach((el) => el && el.classList.remove('open'));
    dom.backdrop.classList.remove('open');
    document.body.classList.remove('no-scroll');
  }

  function openOverlay(el) {
    closeAllOverlays();
    if (!el) return;
    el.classList.add('open');
    dom.backdrop.classList.add('open');
    document.body.classList.add('no-scroll');
  }

  /* ------------------------------------------------------------------------
     Apply Full Dynamic Store Configuration to DOM
     ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    if (!theme) return;
    const r = document.documentElement.style;
    if (theme.navy950) r.setProperty('--navy-950', theme.navy950);
    if (theme.navy900) r.setProperty('--navy-900', theme.navy900);
    if (theme.navy800) r.setProperty('--navy-800', theme.navy800);
    if (theme.gold500) r.setProperty('--gold-500', theme.gold500);
    if (theme.gold400) r.setProperty('--gold-400', theme.gold400);
    if (theme.ivory50) r.setProperty('--ivory-50', theme.ivory50);
    if (theme.ivory100) r.setProperty('--ivory-100', theme.ivory100);
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && value !== undefined) el.textContent = value;
  }

  function setSrc(id, value) {
    const el = document.getElementById(id);
    if (el && value) el.src = value;
  }

  function renderFullStorefront() {
    const s = getStore();
    applyTheme(s.theme);

    document.title = `${s.brand.name} — Women’s South Indian Sarees | ${s.brand.tagline}`;
    const fav = document.getElementById('site-favicon');
    if (fav && s.brand.logoEmblem) fav.href = s.brand.logoEmblem;

    setSrc('header-logo-img', s.brand.logoCompact);
    setSrc('mobile-logo-img', s.brand.logoCompact);
    setSrc('hero-emblem-img', s.brand.logoEmblem);
    setSrc('hero-plaque-logo', s.brand.logoFull);
    setSrc('story-logo-img', s.brand.logoFull);
    setSrc('campaign-logo-img', s.brand.logoLight);
    setSrc('footer-logo-img', s.brand.logoLight);
    setSrc('studio-sidebar-logo', s.brand.logoLight);

    // Announcement bar
    setText('ann-text', s.announcement.text);
    setText('ann-promo-intro', s.announcement.promoIntro);
    setText('ann-promo-code', s.announcement.featuredPromo);
    setText('ann-categories', s.announcement.categoriesLabel);
    const annPromoBtn = document.getElementById('ann-promo-btn');
    if (annPromoBtn) annPromoBtn.dataset.copyPromo = s.announcement.featuredPromo || 'JOSHH15';

    // Hero (supports optional uploaded background video!)
    setSrc('hero-bg-img', s.hero.image);
    const heroVid = document.getElementById('hero-bg-video');
    if (heroVid) {
      if (s.hero.video && String(s.hero.video).trim()) {
        if (heroVid.getAttribute('src') !== s.hero.video) {
          heroVid.src = s.hero.video;
          heroVid.poster = s.hero.image || '';
          heroVid.load();
        }
        heroVid.style.display = 'block';
        heroVid.play().catch(() => {});
      } else {
        heroVid.pause();
        heroVid.removeAttribute('src');
        heroVid.style.display = 'none';
      }
    }
    setText('hero-crest-label', s.hero.crestLabel);
    setText('hero-title-1', s.hero.titleLine1);
    setText('hero-title-2', s.hero.titleLine2);
    setText('hero-lead', s.hero.lead);
    setText('hero-cta-primary', s.hero.primaryCta);
    setText('hero-cta-secondary', s.hero.secondaryCta);
    setText('hero-plaque-caption', s.hero.plaqueCaption);

    const heroPillarsEl = document.getElementById('hero-pillars');
    if (heroPillarsEl) {
      heroPillarsEl.innerHTML = (s.hero.pillars || [])
        .map(
          (p) => `
          <div class="hero__pillar">
            <strong>${escapeHtml(p.value)}</strong>
            <span>${escapeHtml(p.label)}</span>
          </div>`
        )
        .join('');
    }

    // Marquee
    const marqueeTrack = document.getElementById('marquee-track');
    if (marqueeTrack) {
      const items = (s.marquee || []).filter(Boolean);
      const htmlItems = items
        .map((m) => `<span class="marquee-item">${escapeHtml(m)} <span class="marquee-dot">✦</span></span>`)
        .join('');
      marqueeTrack.innerHTML = htmlItems + htmlItems;
    }

    // Heritage Weaves Cards
    setText('worlds-eyebrow', s.worldsHeader.eyebrow);
    setText('worlds-heading', s.worldsHeader.heading);
    setText('worlds-subtitle', s.worldsHeader.subtitle);

    if (dom.categoriesGrid) {
      dom.categoriesGrid.innerHTML = (s.worlds || [])
        .map(
          (w, idx) => `
          <article class="category-card" data-dept-jump="${escapeHtml(w.id)}" data-sub-jump="all" tabindex="0" role="button" aria-label="Explore ${escapeHtml(w.title)}">
            <button type="button" class="inline-edit-chip" data-open-studio-tab="worlds" data-world-index="${idx}" onclick="event.stopPropagation()">✎ Edit ${escapeHtml(w.title)}</button>
            <img src="${escapeHtml(w.image)}" alt="${escapeHtml(w.title)}" loading="lazy" decoding="async" />
            <div class="category-card__overlay">
              <span class="category-card__tag">${escapeHtml(w.tag)}</span>
              <h3 class="category-card__title">${escapeHtml(w.title)}</h3>
              <p class="category-card__desc">${escapeHtml(w.desc)}</p>
              <span class="category-card__cta">
                ${escapeHtml(w.cta)}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              </span>
            </div>
          </article>`
        )
        .join('');
    }

    // Collection header
    setText('collection-eyebrow', s.collectionHeader.eyebrow);
    setText('collection-heading', s.collectionHeader.heading);
    setText('collection-subtitle', s.collectionHeader.subtitle);

    // Brand Story
    setText('story-eyebrow', s.story.eyebrow);
    setText('story-heading', s.story.heading);
    setText('story-body', s.story.body);
    setSrc('story-atelier-img', s.story.atelierImage);
    setText('story-atelier-title', s.story.atelierTitle);
    setText('story-atelier-sub', s.story.atelierSubtitle);
    setText('story-cta', s.story.cta);

    const storyPillarsEl = document.getElementById('story-pillars');
    if (storyPillarsEl) {
      storyPillarsEl.innerHTML = (s.story.pillars || [])
        .map(
          (p) => `
          <div class="story-pillar">
            <span class="story-pillar__num">${escapeHtml(p.num)}</span>
            <div>
              <h3>${escapeHtml(p.title)}</h3>
              <p>${escapeHtml(p.desc)}</p>
            </div>
          </div>`
        )
        .join('');
    }

    // Campaign Banner (clean logo plaque — no hardcoded colour swatch dots)
    setText('campaign-eyebrow', s.campaign.eyebrow);
    setText('campaign-title', s.campaign.title);
    setText('campaign-desc', s.campaign.desc);
    setText('campaign-cta', s.campaign.cta);
    setText('campaign-promo-label', `CODE: ${s.campaign.promoCode}`);
    const campBtn = document.getElementById('campaign-promo-btn');
    if (campBtn) campBtn.dataset.copyPromo = s.campaign.promoCode || 'JOSHH15';

    // Promises
    const promiseIcons = [
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2 3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z"/><path d="m9 12 2 2 4-4"/></svg>',
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>'
    ];
    const promisesGrid = document.getElementById('promises-grid');
    if (promisesGrid) {
      promisesGrid.innerHTML = (s.promises || [])
        .map(
          (pr, i) => `
          <div class="promise-card">
            <div class="promise-card__icon">${promiseIcons[i % promiseIcons.length]}</div>
            <h3>${escapeHtml(pr.title)}</h3>
            <p>${escapeHtml(pr.desc)}</p>
          </div>`
        )
        .join('');
    }

    // Newsletter
    setText('news-eyebrow', s.newsletter.eyebrow);
    setText('news-heading', s.newsletter.heading);
    setText('news-subtitle', s.newsletter.subtitle);
    setText('newsletter-status', s.newsletter.note);

    // Footer
    setText('footer-about', s.footer.about);
    setText('footer-email', s.footer.email);
    setText('footer-phone', s.footer.phone);
    setText('footer-hours', s.footer.hours);
    setText('footer-shipping', s.footer.shippingNote);
    setText('footer-copyright', s.footer.copyright);
    const ig = document.getElementById('footer-ig');
    const fb = document.getElementById('footer-fb');
    const yt = document.getElementById('footer-yt');
    if (ig) ig.href = s.footer.instagram || '#top';
    if (fb) fb.href = s.footer.facebook || '#top';
    if (yt) yt.href = s.footer.youtube || '#top';

    updateCurrencyUI();
  }

  /* ------------------------------------------------------------------------
     Men | Women (Sarees: Traditional, Party Wear, Daily Wear) | Kids Catalog
     ------------------------------------------------------------------------ */
  function getProductDepartment(p) {
    if (p.department) return p.department;
    if (p.category === 'men' || p.category === 'kids') return p.category;
    return 'women';
  }

  function getFilteredProducts() {
    let list = getProducts().filter((p) => getProductDepartment(p) === state.department);

    if (state.department === 'women' && state.filter && state.filter !== 'all') {
      list = list.filter((p) => (p.subcategory || p.category) === state.filter);
    }

    if (state.sort === 'price-asc') {
      list.sort((a, b) => Number(a.priceINR) - Number(b.priceINR));
    } else if (state.sort === 'price-desc') {
      list.sort((a, b) => Number(b.priceINR) - Number(a.priceINR));
    } else if (state.sort === 'rating') {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0));
    }

    return list;
  }

  function syncDepartmentHeader() {
    const heading = document.getElementById('collection-heading');
    const subnav = document.getElementById('women-saree-subnav');
    document.querySelectorAll('.dept-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.dept === state.department);
    });
    if (subnav) {
      subnav.style.display = state.department === 'women' ? 'flex' : 'none';
    }
    if (heading) {
      if (state.department === 'women') {
        heading.textContent = state.filter === 'all' ? 'Women’s Sarees' : (SUBCATEGORY_LABELS[state.filter] || 'Women’s Sarees');
      } else if (state.department === 'men') {
        heading.textContent = 'Men’s Collection';
      } else {
        heading.textContent = 'Kids’ Collection';
      }
    }
  }

  function renderProducts() {
    syncDepartmentHeader();
    const items = getFilteredProducts();
    const unit = state.department === 'women' ? (items.length === 1 ? 'saree' : 'sarees') : (items.length === 1 ? 'item' : 'items');
    dom.count.textContent = `${items.length} ${unit}`;

    if (items.length === 0) {
      const deptTitle = state.department === 'men' ? 'Men’s Collection' : state.department === 'kids' ? 'Kids’ Collection' : 'Women’s Sarees';
      const isLocal =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.protocol === 'file:';

      dom.grid.style.gridTemplateColumns = '';
      dom.grid.classList.remove('products-grid--one', 'products-grid--two', 'products-grid--three');
      dom.grid.classList.add('products-grid--empty');
      dom.grid.innerHTML = `
        <div style="text-align: center; padding: 56px 24px; background: var(--white); border-radius: var(--radius-md); border: 1px dashed var(--gold-500); max-width: 680px; margin: 0 auto;">
          <img src="${escapeHtml(getStore().brand.logoEmblem)}" alt="JOSHH" style="height: 56px; margin: 0 auto 14px;" />
          <span class="eyebrow">${escapeHtml(deptTitle)}</span>
          <h3 style="font-family: var(--font-display); font-size: 1.55rem; color: var(--navy-900); margin: 10px 0 8px;">${escapeHtml(deptTitle)} Launching Soon</h3>
          <p style="color: var(--ink-500); margin-bottom: 22px; max-width: 460px; margin-left: auto; margin-right: auto;">
            We are crafting bold new ${escapeHtml(state.department)} styles with JOSHH® energy. Explore our live Women’s Sarees collection meanwhile!
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <button type="button" class="btn btn--primary btn--sm" data-dept-jump="women" data-sub-jump="all">Explore Women’s Sarees</button>
            ${isLocal ? `<button type="button" class="btn btn--gold btn--sm" data-open-studio-tab="products" data-studio-new-product="1">+ Upload ${escapeHtml(deptTitle)} Product</button>` : ''}
          </div>
        </div>`;
      return;
    }

    dom.grid.classList.remove('products-grid--empty');
    // Let CSS responsive breakpoints control columns cleanly (never override mobile media queries inline)
    dom.grid.style.gridTemplateColumns = '';
    dom.grid.style.justifyContent = '';
    dom.grid.classList.toggle('products-grid--two', items.length === 2);
    dom.grid.classList.toggle('products-grid--one', items.length === 1);
    dom.grid.classList.toggle('products-grid--three', items.length === 3);

    dom.grid.innerHTML = items
      .map((p) => {
        const isWished = state.wishlist.includes(p.id);
        const hasDiscount = Number(p.mrpINR) > Number(p.priceINR);
        const subLabel = SUBCATEGORY_LABELS[p.subcategory] || p.collection || 'Women’s Saree';
        const weaveTag = p.weaveType ? ` · ${p.weaveType}` : '';
        const viewCount = getSareeViews(p).length;
        const hasVideo = Boolean(p.video && String(p.video).trim());

        return `
          <article class="product-card" data-id="${escapeHtml(p.id)}" style="position: relative;">
            <button type="button" class="inline-edit-chip" data-edit-product="${escapeHtml(p.id)}">✎ Edit Product</button>
            <div class="product-card__media" data-quick-view="${escapeHtml(p.id)}" style="cursor: pointer;">
              <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" loading="lazy" decoding="async" />
              <div class="product-card__badges">
                ${p.badge ? `<span class="badge badge--${escapeHtml(p.badgeType || 'gold')}">${escapeHtml(p.badge)}</span>` : ''}
              </div>
              <span class="card-360-tag">${hasVideo ? '▶ Video · 360°' : `↻ 360° · ${viewCount} Sides`}</span>
              <button
                type="button"
                class="product-card__wish ${isWished ? 'active' : ''}"
                data-wish-toggle="${escapeHtml(p.id)}"
                onclick="event.stopPropagation()"
                aria-label="Toggle wishlist for ${escapeHtml(p.name)}"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                </svg>
              </button>
              <div class="product-card__quickbar" onclick="event.stopPropagation()">
                <button type="button" class="quickbar-btn quickbar-btn--add" data-quick-view="${escapeHtml(p.id)}">↻ View All Sides</button>
                <button type="button" class="quickbar-btn quickbar-btn--view" data-quick-add="${escapeHtml(p.id)}">+ Bag</button>
              </div>
            </div>
            <div class="product-card__body">
              <div class="product-card__meta">
                <span>${escapeHtml(subLabel + weaveTag)}</span>
                <span class="product-card__rating"><span>★</span> ${Number(p.rating || 4.9).toFixed(1)}</span>
              </div>
              <h3 class="product-card__name" data-quick-view="${escapeHtml(p.id)}">${escapeHtml(p.name)}</h3>
              <p class="product-card__fabric">${escapeHtml(p.fabric || '')}</p>
              <div class="product-card__footer">
                <div class="product-price">
                  <span class="product-price__now">${formatMoney(p.priceINR)}</span>
                  ${hasDiscount ? `<span class="product-price__old">${formatMoney(p.mrpINR)}</span>` : ''}
                </div>
                <button type="button" class="mini-btn" data-quick-view="${escapeHtml(p.id)}" style="font-size: 0.66rem; letter-spacing: 0.08em;">360° VIEW</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     Cart Logic & Rendering
     ------------------------------------------------------------------------ */
  function addToCart(productId, drapeOption, qty = 1) {
    const product = getProductById(productId);
    if (!product) return;

    const options = product.sizes && product.sizes.length ? product.sizes : ['Free Size (5.5m + 0.8m Blouse)'];
    const chosenOption = drapeOption || options[0];
    const key = `${productId}__${chosenOption}`;

    const existing = state.cart.find((item) => item.key === key);
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ key, id: product.id, size: chosenOption, qty });
    }

    saveLocalUserState();
    renderCart();
    showToast(`Added <strong>${escapeHtml(product.name)}</strong> to your bag`);
  }

  function updateCartQty(key, delta) {
    const idx = state.cart.findIndex((i) => i.key === key);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
    saveLocalUserState();
    renderCart();
  }

  function removeCartItem(key) {
    state.cart = state.cart.filter((i) => i.key !== key);
    saveLocalUserState();
    renderCart();
  }

  function computeCartTotals() {
    const commerce = getCommerce();
    const promoMap = getPromoMap();
    let subtotal = 0;
    let totalCount = 0;

    state.cart.forEach((item) => {
      const p = getProductById(item.id);
      if (p) {
        subtotal += Number(p.priceINR || 0) * item.qty;
        totalCount += item.qty;
      }
    });

    const promo = promoMap[(state.promoCode || '').toUpperCase()];
    const discount = promo ? Math.round((subtotal * Number(promo.percent || 0)) / 100) : 0;
    const afterDiscount = Math.max(0, subtotal - discount);
    const freeThreshold = Number(commerce.freeShippingINR || 2999);
    const shippingFee = Number(commerce.shippingFeeINR || 199);
    const shipping = subtotal === 0 || afterDiscount >= freeThreshold ? 0 : shippingFee;
    const total = afterDiscount + shipping;

    return { subtotal, discount, shipping, total, totalCount, promo, freeThreshold };
  }

  function renderCart() {
    const { subtotal, discount, shipping, total, totalCount, promo, freeThreshold } = computeCartTotals();
    const emblem = getStore().brand.logoEmblem;

    dom.cartCount.textContent = totalCount;
    dom.cartCount.classList.toggle('empty', totalCount === 0);

    const remaining = Math.max(0, freeThreshold - subtotal);
    const pct = freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;
    dom.shippingMeterFill.style.width = `${pct}%`;

    if (subtotal === 0) {
      dom.shippingMeterText.innerHTML = `Complimentary insured express delivery on orders above <strong>${formatMoney(freeThreshold)}</strong>`;
    } else if (remaining > 0) {
      dom.shippingMeterText.innerHTML = `Add <strong>${formatMoney(remaining)}</strong> more for complimentary insured shipping`;
    } else {
      dom.shippingMeterText.innerHTML = `<span style="color: var(--gold-400);">✦</span> You have unlocked <strong>Complimentary Insured Express Shipping!</strong>`;
    }

    const validItems = state.cart.filter((item) => Boolean(getProductById(item.id)));
    if (validItems.length === 0) {
      dom.cartItemsContainer.innerHTML = `
        <div class="drawer__empty">
          <img src="${escapeHtml(emblem)}" alt="JOSHH Crest" />
          <h4>Your JOSHH Bag is Empty</h4>
          <p style="font-size: 0.88rem; margin-bottom: 20px;">Explore our South Indian Women’s Sarees crafted with timeless energy.</p>
          <button type="button" class="btn btn--primary btn--sm" data-close-all>Explore Sarees</button>
        </div>
      `;
      dom.cartFooter.style.display = 'none';
      return;
    }

    dom.cartFooter.style.display = 'block';
    dom.cartItemsContainer.innerHTML = validItems
      .map((item) => {
        const p = getProductById(item.id);
        return `
          <div class="cart-item">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="cart-item__img" />
            <div>
              <div class="cart-item__top">
                <div class="cart-item__name">${escapeHtml(p.name)}</div>
                <button type="button" data-remove-cart="${escapeHtml(item.key)}" aria-label="Remove item" style="color: var(--ink-400); font-size: 0.9rem;">✕</button>
              </div>
              <div class="cart-item__meta">${escapeHtml(item.size)}</div>
              <div class="cart-item__bottom">
                <div class="qty-control">
                  <button type="button" data-qty-dec="${escapeHtml(item.key)}" aria-label="Decrease quantity">−</button>
                  <span>${item.qty}</span>
                  <button type="button" data-qty-inc="${escapeHtml(item.key)}" aria-label="Increase quantity">+</button>
                </div>
                <strong style="color: var(--navy-900);">${formatMoney(Number(p.priceINR) * item.qty)}</strong>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    dom.cartSubtotal.textContent = formatMoney(subtotal);
    if (promo && discount > 0) {
      dom.cartDiscountRow.style.display = 'flex';
      dom.appliedCodeLabel.textContent = state.promoCode;
      dom.cartDiscount.textContent = `-${formatMoney(discount)}`;
    } else {
      dom.cartDiscountRow.style.display = 'none';
    }
    dom.cartShipping.textContent = shipping === 0 ? 'Complimentary' : formatMoney(shipping);
    dom.cartTotal.textContent = formatMoney(total);
    if (state.promoCode) dom.promoInput.value = state.promoCode;
  }

  /* ------------------------------------------------------------------------
     Wishlist Logic & Rendering
     ------------------------------------------------------------------------ */
  function toggleWishlist(productId) {
    const p = getProductById(productId);
    if (!p) return;
    const idx = state.wishlist.indexOf(productId);
    if (idx > -1) {
      state.wishlist.splice(idx, 1);
      showToast(`Removed <strong>${escapeHtml(p.name)}</strong> from Saved Sarees`);
    } else {
      state.wishlist.push(productId);
      showToast(`Saved <strong>${escapeHtml(p.name)}</strong> to Favorites`);
    }
    saveLocalUserState();
    renderWishlist();
    renderProducts();
  }

  function renderWishlist() {
    const validWishlist = state.wishlist.filter((id) => Boolean(getProductById(id)));
    dom.wishlistCount.textContent = validWishlist.length;
    dom.wishlistCount.classList.toggle('empty', validWishlist.length === 0);

    if (validWishlist.length === 0) {
      dom.wishlistItemsContainer.innerHTML = `
        <div class="drawer__empty">
          <img src="${escapeHtml(getStore().brand.logoEmblem)}" alt="JOSHH Crest" />
          <h4>No Saved Sarees Yet</h4>
          <p style="font-size: 0.88rem;">Tap the heart on any saree to save your favourite South Indian weaves.</p>
        </div>
      `;
      return;
    }

    dom.wishlistItemsContainer.innerHTML = validWishlist
      .map((id) => {
        const p = getProductById(id);
        return `
          <div class="cart-item">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="cart-item__img" />
            <div>
              <div class="cart-item__top">
                <div class="cart-item__name">${escapeHtml(p.name)}</div>
                <button type="button" data-wish-toggle="${escapeHtml(p.id)}" aria-label="Remove favorite" style="color: var(--ink-400);">✕</button>
              </div>
              <div class="cart-item__meta">${escapeHtml(SUBCATEGORY_LABELS[p.subcategory] || p.collection || 'JOSHH')} · ${formatMoney(p.priceINR)}</div>
              <div style="display: flex; gap: 8px; margin-top: 10px;">
                <button type="button" class="btn btn--primary btn--sm" data-move-to-bag="${escapeHtml(p.id)}">Add to Bag</button>
                <button type="button" class="btn btn--outline-navy btn--sm" data-quick-view="${escapeHtml(p.id)}">360° View</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  /* ------------------------------------------------------------------------
     360° Animated Complete All-Sides Saree Viewer Modal
     ------------------------------------------------------------------------ */
  function startSareeTourTimer() {
    stopSareeAnimation();
    if (!state.activeQuickView || !state.activeQuickView.playing) return;
    const p = getProductById(state.activeQuickView.id);
    const views = p ? getSareeViews(p) : [];
    const cur = views[state.activeQuickView.slideIdx];
    // Give videos extra time (or let user watch without cutting off mid-clip)
    const delay = cur && cur.isVideo ? 12000 : SAREE_SLIDE_MS;
    sareeTimer = setTimeout(() => {
      if (!state.activeQuickView || !dom.quickviewModal.classList.contains('open')) {
        stopSareeAnimation();
        return;
      }
      stepSareeSlide(1);
      startSareeTourTimer();
    }, delay);
  }

  function stepSareeSlide(delta) {
    const qv = state.activeQuickView;
    if (!qv) return;
    const p = getProductById(qv.id);
    if (!p) return;
    const views = getSareeViews(p);
    const prevIdx = qv.slideIdx;
    qv.slideIdx = (qv.slideIdx + delta + views.length) % views.length;
    updateSareeSlideDOM(views, prevIdx, qv.slideIdx);
  }

  function jumpToSareeSlide(targetIdx) {
    const qv = state.activeQuickView;
    if (!qv) return;
    const p = getProductById(qv.id);
    if (!p) return;
    const views = getSareeViews(p);
    const prevIdx = qv.slideIdx;
    qv.slideIdx = targetIdx;
    updateSareeSlideDOM(views, prevIdx, qv.slideIdx);
    if (qv.playing) startSareeTourTimer();
  }

  function updateSareeSlideDOM(views, prevIdx, nextIdx) {
    const viewer = document.getElementById('saree-viewer');
    if (!viewer) return;

    const slides = viewer.querySelectorAll('.saree-slide');
    slides.forEach((s, i) => {
      s.classList.remove('active', 'exit-left');
      const vid = s.querySelector('video');
      if (i === prevIdx && prevIdx !== nextIdx) {
        s.classList.add('exit-left');
        if (vid) vid.pause();
      }
      if (i === nextIdx) {
        const img = s.querySelector('img');
        if (img) {
          img.style.animation = 'none';
          void img.offsetWidth;
          img.style.animation = '';
        }
        if (vid) {
          vid.currentTime = 0;
          vid.play().catch(() => {});
        }
        s.classList.add('active');
      } else if (vid) {
        vid.pause();
      }
    });

    const muteBtn = document.getElementById('saree-mute-toggle');
    if (muteBtn) {
      muteBtn.style.display = views[nextIdx]?.isVideo ? 'inline-flex' : 'none';
    }

    const thumbs = viewer.querySelectorAll('.saree-thumb');
    thumbs.forEach((t, i) => {
      t.classList.toggle('active', i === nextIdx);
      const fill = t.querySelector('.saree-thumb__fill');
      if (fill && i === nextIdx) {
        fill.style.animation = 'none';
        void fill.offsetWidth;
        fill.style.animation = '';
      }
    });

    const cur = views[nextIdx];
    const titleEl = document.getElementById('saree-side-title');
    const descEl = document.getElementById('saree-side-caption');
    const stepBadge = document.getElementById('saree-step-badge');
    if (titleEl) titleEl.textContent = `Side ${nextIdx + 1}/${views.length} · ${cur.label}`;
    if (descEl) descEl.textContent = cur.caption;
    if (stepBadge) stepBadge.textContent = `360° Complete View · ${nextIdx + 1}/${views.length}`;
  }

  function openQuickView(productId, showGuideDefault = false) {
    const p = getProductById(productId);
    if (!p) return;

    const options = p.sizes && p.sizes.length ? p.sizes : ['Free Size (5.5m + 0.8m Blouse)'];

    state.activeQuickView = {
      id: p.id,
      size: options[0],
      showGuide: showGuideDefault,
      slideIdx: 0,
      playing: true
    };

    renderQuickViewBody();
    openOverlay(dom.quickviewModal);
    startSareeTourTimer();
  }

  function renderQuickViewBody() {
    const qv = state.activeQuickView;
    const p = getProductById(qv.id);
    if (!p) return;

    const views = getSareeViews(p);
    const activeView = views[qv.slideIdx] || views[0];
    const guideRows = SIZE_GUIDE.saree || [];
    const hasDiscount = Number(p.mrpINR) > Number(p.priceINR);
    const catLabel = SUBCATEGORY_LABELS[p.subcategory] || p.collection || 'Women’s Saree';

    dom.quickviewContent.innerHTML = `
      <div class="quickview__media">
        <div class="saree-viewer ${qv.playing ? 'playing' : ''}" id="saree-viewer">
          <div class="saree-stage" id="saree-stage" title="Drag left or right to rotate through all sides">
            <div class="saree-hud-top">
              <div class="saree-360-badge">
                <span class="saree-360-icon"></span>
                <span id="saree-step-badge">360° Complete View · ${qv.slideIdx + 1}/${views.length}</span>
              </div>
              <div style="display: flex; gap: 6px; align-items: center;">
                <button type="button" class="saree-play-btn" id="saree-mute-toggle" style="display: ${activeView.isVideo ? 'inline-flex' : 'none'};">
                  🔇 Unmute
                </button>
                <button type="button" class="saree-play-btn" id="saree-play-toggle">
                  ${qv.playing ? '❚❚ Pause Tour' : '▶ Play 360°'}
                </button>
              </div>
            </div>

            ${views
              .map(
                (v, i) => `
                <div class="saree-slide ${i === qv.slideIdx ? 'active' : ''}">
                  ${
                    v.isVideo
                      ? `<video src="${escapeHtml(v.image)}" poster="${escapeHtml(v.poster || p.image)}" ${i === qv.slideIdx ? 'autoplay' : ''} muted loop playsinline preload="metadata"></video>`
                      : `<img src="${escapeHtml(v.image)}" alt="${escapeHtml(p.name)} — ${escapeHtml(v.label)}" class="${escapeHtml(v.motion)}" />`
                  }
                </div>`
              )
              .join('')}

            <div class="saree-stage-caption">
              <div>
                <strong id="saree-side-title">Side ${qv.slideIdx + 1}/${views.length} · ${escapeHtml(activeView.label)}</strong>
                <span id="saree-side-caption">${escapeHtml(activeView.caption)}</span>
              </div>
              <div class="saree-arrows">
                <button type="button" class="saree-arrow-btn" id="saree-prev-btn" aria-label="Previous side">‹</button>
                <button type="button" class="saree-arrow-btn" id="saree-next-btn" aria-label="Next side">›</button>
              </div>
            </div>
          </div>

          <div class="saree-deck">
            <div class="saree-thumbs">
              ${views
                .map(
                  (v, i) => `
                  <button type="button" class="saree-thumb ${i === qv.slideIdx ? 'active' : ''}" data-saree-slide="${i}">
                    ${
                      v.isVideo
                        ? `<div class="saree-thumb__video-tile">▶</div>`
                        : `<img src="${escapeHtml(v.image)}" alt="${escapeHtml(v.label)}" />`
                    }
                    <span class="saree-thumb__label">${escapeHtml(v.label)}</span>
                    <span class="saree-thumb__progress"><span class="saree-thumb__fill"></span></span>
                  </button>`
                )
                .join('')}
            </div>
            <div style="text-align: center; font-size: 0.68rem; color: var(--ink-400); margin-top: 8px; letter-spacing: 0.06em;">
              ↔ Drag image or click any side above to inspect Front, Side Border, Back Pallu &amp; Weave
            </div>
          </div>
        </div>
      </div>

      <div class="quickview__content">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          ${p.badge ? `<span class="badge badge--${escapeHtml(p.badgeType || 'gold')}">${escapeHtml(p.badge)}</span>` : ''}
          <span style="font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold-600); font-weight: 700;">
            ${escapeHtml(catLabel)}${p.weaveType ? ' · ' + escapeHtml(p.weaveType) : ''}
          </span>
        </div>

        <h2 style="font-family: var(--font-display); font-size: 1.5rem; color: var(--navy-900); line-height: 1.22;">${escapeHtml(p.name)}</h2>

        <div style="display: flex; align-items: center; justify-content: space-between;">
          <div class="product-price">
            <span class="product-price__now" style="font-size: 1.38rem;">${formatMoney(p.priceINR)}</span>
            ${hasDiscount ? `<span class="product-price__old" style="font-size: 0.94rem;">${formatMoney(p.mrpINR)}</span>` : ''}
          </div>
          <span style="font-size: 0.82rem; color: var(--ink-500);">
            <strong style="color: var(--gold-500);">★ ${Number(p.rating || 4.9).toFixed(1)}</strong> (${p.reviews || 0} reviews)
          </span>
        </div>

        <p style="font-size: 0.9rem; color: var(--ink-700); line-height: 1.65;">${escapeHtml(p.description || '')}</p>

        <div>
          <div class="option-label">
            <span>Drape &amp; Finishing Option</span>
            <button type="button" id="toggle-size-guide" style="color: var(--gold-600); text-decoration: underline; font-weight: 700; font-size: 0.72rem;">
              ${qv.showGuide ? 'Hide Saree Guide' : 'Saree Measurements'}
            </button>
          </div>
          <div class="size-grid">
            ${(p.sizes || ['Free Size (5.5m + 0.8m Blouse)'])
              .map(
                (sz) => `
                <button type="button" class="size-btn ${sz === qv.size ? 'active' : ''}" data-qv-size="${escapeHtml(sz)}">${escapeHtml(sz)}</button>`
              )
              .join('')}
          </div>

          ${
            qv.showGuide
              ? `
                <table class="size-guide-table">
                  <thead>
                    <tr>
                      <th>Detail</th>
                      <th>Specification</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${guideRows
                      .map(
                        (r) => `
                        <tr>
                          <td><strong>${escapeHtml(r.part)}</strong></td>
                          <td>${escapeHtml(r.spec)}</td>
                          <td>${escapeHtml(r.note)}</td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>`
              : ''
          }
        </div>

        <ul style="font-size: 0.82rem; color: var(--ink-500); display: grid; gap: 6px; padding-top: 4px;">
          ${(p.details || []).map((d) => `<li><span style="color: var(--gold-500);">✦</span> &nbsp;${escapeHtml(d)}</li>`).join('')}
        </ul>

        <div style="display: flex; gap: 10px; margin-top: 8px;">
          <button type="button" class="btn btn--primary" style="flex: 1;" id="qv-add-btn">Add Saree to Bag — ${formatMoney(p.priceINR)}</button>
          <button type="button" class="btn btn--outline-navy" data-wish-toggle="${escapeHtml(p.id)}" aria-label="Wishlist">
            ${state.wishlist.includes(p.id) ? '♥ Saved' : '♡ Save'}
          </button>
        </div>
      </div>
    `;

    // Attach pointer drag / swipe to spin saree sides interactively
    const stage = document.getElementById('saree-stage');
    if (stage) {
      stage.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('button')) return;
        dragStartX = ev.clientX;
      });
      stage.addEventListener('pointerup', (ev) => {
        if (dragStartX === null) return;
        const dx = ev.clientX - dragStartX;
        dragStartX = null;
        if (Math.abs(dx) > 36) {
          stepSareeSlide(dx < 0 ? 1 : -1);
          if (state.activeQuickView?.playing) startSareeTourTimer();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Checkout Flow (Saves Real Orders to data/orders.json)
     ------------------------------------------------------------------------ */
  let selectedPayment = 'UPI';

  function openCheckout() {
    if (state.cart.length === 0) return;
    const { total, totalCount } = computeCartTotals();

    dom.checkoutBody.innerHTML = `
      <div style="text-align: center; margin-bottom: 18px;">
        <img src="${escapeHtml(getStore().brand.logoCompact)}" alt="JOSHH" style="height: 46px; margin: 0 auto 8px;" />
        <h2 style="font-family: var(--font-display); font-size: 1.4rem; color: var(--navy-900);">Express Saree Checkout</h2>
        <p style="font-size: 0.84rem; color: var(--ink-500);">${totalCount} ${totalCount === 1 ? 'saree' : 'sarees'} · Order Total <strong style="color: var(--navy-900);">${formatMoney(total)}</strong></p>
      </div>

      <form id="checkout-form">
        <div class="form-grid">
          <div class="form-field">
            <label for="chk-name">Full Name</label>
            <input id="chk-name" type="text" required placeholder="Ananya Reddy" />
          </div>
          <div class="form-field">
            <label for="chk-phone">Phone Number</label>
            <input id="chk-phone" type="tel" required placeholder="+91 98765 43210" />
          </div>
          <div class="form-field form-field--full">
            <label for="chk-address">Delivery Address</label>
            <input id="chk-address" type="text" required placeholder="Flat / House No., Street, Landmark" />
          </div>
          <div class="form-field">
            <label for="chk-city">City</label>
            <input id="chk-city" type="text" required placeholder="Hyderabad" />
          </div>
          <div class="form-field">
            <label for="chk-pin">PIN / Postal Code</label>
            <input id="chk-pin" type="text" required placeholder="500001" />
          </div>
        </div>

        <div class="option-label" style="margin-top: 6px;"><span>Select Payment Method</span></div>
        <div class="payment-options">
          <button type="button" class="payment-option ${selectedPayment === 'UPI' ? 'active' : ''}" data-pay="UPI">UPI / GPay</button>
          <button type="button" class="payment-option ${selectedPayment === 'Card' ? 'active' : ''}" data-pay="Card">Credit / Debit</button>
          <button type="button" class="payment-option ${selectedPayment === 'COD' ? 'active' : ''}" data-pay="COD">Cash on Delivery</button>
        </div>

        <button type="submit" class="btn btn--gold btn--full">Place JOSHH Order · ${formatMoney(total)}</button>
      </form>
    `;

    openOverlay(dom.checkoutModal);
  }

  function renderOrderConfirmed(orderId, name, paymentMethod, totalFormatted) {
    dom.checkoutBody.innerHTML = `
      <div style="text-align: center; padding: 18px 8px;">
        <img src="${escapeHtml(getStore().brand.logoEmblem)}" alt="JOSHH Crest" style="height: 68px; margin: 0 auto 14px;" />
        <span class="eyebrow">Order Confirmed</span>
        <h2 style="font-family: var(--font-display); font-size: 1.65rem; color: var(--navy-900); margin: 10px 0 8px;">Thank You, ${escapeHtml(name)}!</h2>
        <p style="font-size: 0.92rem; color: var(--ink-600); max-width: 420px; margin: 0 auto 18px;">
          Your JOSHH South Indian saree parcel is being carefully packed in breathable muslin wrap. Track it anytime inside JOSHH Studio → Orders.
        </p>
        <div style="background: var(--ivory-100); border: 1px dashed var(--gold-500); border-radius: var(--radius-sm); padding: 16px; margin-bottom: 22px; font-size: 0.86rem;">
          <div>Order ID: <strong style="color: var(--navy-900);">${escapeHtml(orderId)}</strong></div>
          <div style="margin-top: 4px;">Payment: <strong>${escapeHtml(paymentMethod)}</strong> · Total: <strong>${escapeHtml(totalFormatted)}</strong></div>
        </div>
        <button type="button" class="btn btn--primary" data-close-all>Continue Exploring Sarees</button>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     Search Overlay
     ------------------------------------------------------------------------ */
  function renderSearchResults(query) {
    const products = getProducts();
    const q = query.trim().toLowerCase();
    const hits = q
      ? products.filter(
          (p) =>
            (p.name || '').toLowerCase().includes(q) ||
            (p.category || '').toLowerCase().includes(q) ||
            (p.collection || '').toLowerCase().includes(q) ||
            (p.fabric || '').toLowerCase().includes(q)
        )
      : products.slice(0, 5);

    if (hits.length === 0) {
      dom.searchResults.innerHTML = `<p style="color: var(--ink-500); font-size: 0.9rem;">No sarees found for "${escapeHtml(query)}". Try Kanchipuram, Mysore, Pochampally, Gadwal, or Kasavu.</p>`;
      return;
    }

    dom.searchResults.innerHTML = hits
      .map(
        (p) => `
        <button type="button" class="search-hit" data-quick-view="${escapeHtml(p.id)}">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
          <div>
            <div style="font-size: 0.66rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--gold-600); font-weight: 700;">${escapeHtml(SUBCATEGORY_LABELS[p.subcategory] || p.collection || 'JOSHH')}</div>
            <div style="font-family: var(--font-editorial); font-weight: 700; color: var(--navy-900); font-size: 1rem;">${escapeHtml(p.name)}</div>
            <div style="font-size: 0.82rem; font-weight: 700; color: var(--navy-900);">${formatMoney(p.priceINR)}</div>
          </div>
        </button>`
      )
      .join('');
  }

  function activateDepartment(dept, subFilter = 'all', scrollToCatalog = false) {
    state.department = dept || 'women';
    state.filter = subFilter || 'all';
    dom.filterPills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.filter === state.filter);
    });
    renderProducts();
    if (scrollToCatalog) {
      const target = document.getElementById('sarees');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function activateFilter(filterName, scrollToCatalog = false) {
    state.filter = filterName;
    dom.filterPills.forEach((pill) => {
      pill.classList.toggle('active', pill.dataset.filter === filterName);
    });
    renderProducts();
    if (scrollToCatalog) {
      const target = document.getElementById('sarees');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function updateCurrencyUI() {
    dom.currencyBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.currency === state.currency);
    });
    if (dom.announcementThreshold) {
      dom.announcementThreshold.textContent = formatMoney(getCommerce().freeShippingINR || 2999);
    }
    renderProducts();
    renderCart();
    renderWishlist();
  }

  /* ------------------------------------------------------------------------
     Global Event Listeners
     ------------------------------------------------------------------------ */
  window.addEventListener(
    'scroll',
    () => {
      dom.header.classList.toggle('scrolled', window.scrollY > 24);
    },
    { passive: true }
  );

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

  dom.filterPills.forEach((pill) => {
    pill.addEventListener('click', () => activateFilter(pill.dataset.filter, false));
  });

  document.querySelectorAll('.dept-tab').forEach((btn) => {
    btn.addEventListener('click', () => activateDepartment(btn.dataset.dept, 'all', false));
  });

  dom.sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderProducts();
  });

  dom.currencyBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.currency = btn.dataset.currency;
      saveLocalUserState();
      updateCurrencyUI();
      showToast(`Prices switched to <strong>${state.currency}</strong>`);
    });
  });

  document.getElementById('open-cart').addEventListener('click', () => {
    renderCart();
    openOverlay(dom.cartDrawer);
  });

  document.getElementById('open-wishlist').addEventListener('click', () => {
    renderWishlist();
    openOverlay(dom.wishlistDrawer);
  });

  document.getElementById('open-mobile-nav').addEventListener('click', () => {
    openOverlay(dom.mobileNavDrawer);
  });

  document.getElementById('open-search').addEventListener('click', () => {
    renderSearchResults(dom.searchInput.value);
    openOverlay(dom.searchOverlay);
    setTimeout(() => dom.searchInput.focus(), 180);
  });

  dom.searchInput.addEventListener('input', (e) => renderSearchResults(e.target.value));
  dom.backdrop.addEventListener('click', closeAllOverlays);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllOverlays();
      if (window.JOSHHAdmin && window.JOSHHAdmin.close) window.JOSHHAdmin.close();
    } else if (dom.quickviewModal.classList.contains('open')) {
      if (e.key === 'ArrowRight') {
        stepSareeSlide(1);
        if (state.activeQuickView?.playing) startSareeTourTimer();
      } else if (e.key === 'ArrowLeft') {
        stepSareeSlide(-1);
        if (state.activeQuickView?.playing) startSareeTourTimer();
      }
    }
  });

  document.getElementById('apply-promo').addEventListener('click', () => {
    const code = dom.promoInput.value.trim().toUpperCase();
    const promoMap = getPromoMap();
    if (!code) {
      state.promoCode = '';
      saveLocalUserState();
      renderCart();
      return;
    }
    if (promoMap[code]) {
      state.promoCode = code;
      saveLocalUserState();
      renderCart();
      showToast(`Applied <strong>${escapeHtml(promoMap[code].label || code)}</strong>!`);
    } else {
      const sample = Object.keys(promoMap)[0] || 'JOSHH15';
      showToast(`Code "${escapeHtml(code)}" not found — try <strong>${escapeHtml(sample)}</strong>`);
    }
  });

  document.getElementById('proceed-checkout').addEventListener('click', openCheckout);

  const footerGuide = document.getElementById('footer-size-guide');
  if (footerGuide) {
    footerGuide.addEventListener('click', (e) => {
      e.preventDefault();
      const first = getProducts()[0];
      if (first) openQuickView(first.id, true);
    });
  }

  dom.newsletterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = dom.newsletterEmail.value.trim();
    if (!email) return;
    const promo = getStore().announcement.featuredPromo || 'JOSHH15';
    dom.newsletterStatus.innerHTML = `<strong style="color: var(--navy-900);">Welcome to the JOSHH Inner Circle!</strong> Use code <strong style="color: var(--gold-600);">${escapeHtml(promo)}</strong> at checkout.`;
    dom.newsletterEmail.value = '';
    showToast('Welcome to the JOSHH Inner Circle!');
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-all]')) {
      closeAllOverlays();
      return;
    }

    const promoCopy = e.target.closest('[data-copy-promo]');
    if (promoCopy) {
      const code = promoCopy.dataset.copyPromo;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      state.promoCode = code;
      saveLocalUserState();
      renderCart();
      showToast(`Promo code <strong>${escapeHtml(code)}</strong> copied &amp; applied!`);
      return;
    }

    const deptJump = e.target.closest('[data-dept-jump]');
    if (deptJump && !e.target.closest('.inline-edit-chip')) {
      if (deptJump.tagName === 'A') e.preventDefault();
      closeAllOverlays();
      activateDepartment(deptJump.dataset.deptJump, deptJump.dataset.subJump || 'all', true);
      return;
    }

    const jumpEl = e.target.closest('[data-filter-jump]');
    if (jumpEl && !e.target.closest('.inline-edit-chip')) {
      const targetFilter = jumpEl.dataset.filterJump;
      if (jumpEl.tagName === 'A') e.preventDefault();
      closeAllOverlays();
      activateFilter(targetFilter, true);
      return;
    }

    const wishBtn = e.target.closest('[data-wish-toggle]');
    if (wishBtn) {
      toggleWishlist(wishBtn.dataset.wishToggle);
      if (state.activeQuickView && dom.quickviewModal.classList.contains('open')) {
        const wasPlaying = state.activeQuickView.playing;
        renderQuickViewBody();
        if (wasPlaying) startSareeTourTimer();
      }
      return;
    }

    const quickAdd = e.target.closest('[data-quick-add]');
    if (quickAdd) {
      addToCart(quickAdd.dataset.quickAdd);
      return;
    }

    const quickView = e.target.closest('[data-quick-view]');
    if (quickView) {
      openQuickView(quickView.dataset.quickView);
      return;
    }

    const moveToBag = e.target.closest('[data-move-to-bag]');
    if (moveToBag) {
      addToCart(moveToBag.dataset.moveToBag);
      return;
    }

    const incBtn = e.target.closest('[data-qty-inc]');
    if (incBtn) {
      updateCartQty(incBtn.dataset.qtyInc, 1);
      return;
    }

    const decBtn = e.target.closest('[data-qty-dec]');
    if (decBtn) {
      updateCartQty(decBtn.dataset.qtyDec, -1);
      return;
    }

    const remBtn = e.target.closest('[data-remove-cart]');
    if (remBtn) {
      removeCartItem(remBtn.dataset.removeCart);
      return;
    }

    // 360° Saree Viewer interactive controls
    if (e.target.id === 'saree-mute-toggle') {
      const activeVid = document.querySelector('#saree-viewer .saree-slide.active video');
      if (activeVid) {
        activeVid.muted = !activeVid.muted;
        e.target.textContent = activeVid.muted ? '🔇 Unmute' : '🔊 Mute';
      }
      return;
    }

    if (e.target.id === 'saree-play-toggle' && state.activeQuickView) {
      state.activeQuickView.playing = !state.activeQuickView.playing;
      const viewer = document.getElementById('saree-viewer');
      if (viewer) viewer.classList.toggle('playing', state.activeQuickView.playing);
      e.target.textContent = state.activeQuickView.playing ? '❚❚ Pause Tour' : '▶ Play 360°';
      if (state.activeQuickView.playing) startSareeTourTimer();
      else stopSareeAnimation();
      return;
    }

    if (e.target.id === 'saree-prev-btn' && state.activeQuickView) {
      stepSareeSlide(-1);
      if (state.activeQuickView.playing) startSareeTourTimer();
      return;
    }

    if (e.target.id === 'saree-next-btn' && state.activeQuickView) {
      stepSareeSlide(1);
      if (state.activeQuickView.playing) startSareeTourTimer();
      return;
    }

    const thumbBtn = e.target.closest('[data-saree-slide]');
    if (thumbBtn && state.activeQuickView) {
      jumpToSareeSlide(Number(thumbBtn.dataset.sareeSlide));
      return;
    }

    const qvSize = e.target.closest('[data-qv-size]');
    if (qvSize && state.activeQuickView) {
      state.activeQuickView.size = qvSize.dataset.qvSize;
      const wasPlaying = state.activeQuickView.playing;
      renderQuickViewBody();
      if (wasPlaying) startSareeTourTimer();
      return;
    }

    if (e.target.id === 'toggle-size-guide' && state.activeQuickView) {
      state.activeQuickView.showGuide = !state.activeQuickView.showGuide;
      const wasPlaying = state.activeQuickView.playing;
      renderQuickViewBody();
      if (wasPlaying) startSareeTourTimer();
      return;
    }

    if (e.target.id === 'qv-add-btn' && state.activeQuickView) {
      addToCart(state.activeQuickView.id, state.activeQuickView.size);
      openOverlay(dom.cartDrawer);
      return;
    }

    const payBtn = e.target.closest('[data-pay]');
    if (payBtn) {
      selectedPayment = payBtn.dataset.pay;
      document.querySelectorAll('[data-pay]').forEach((b) => {
        b.classList.toggle('active', b.dataset.pay === selectedPayment);
      });
    }
  });

  document.addEventListener('submit', async (e) => {
    if (e.target.id === 'checkout-form') {
      e.preventDefault();
      const name = document.getElementById('chk-name').value.trim() || 'Valued Guest';
      const phone = document.getElementById('chk-phone').value.trim();
      const address = document.getElementById('chk-address').value.trim();
      const city = document.getElementById('chk-city').value.trim();
      const pin = document.getElementById('chk-pin').value.trim();

      const totals = computeCartTotals();
      const orderId = 'JSH-' + Math.floor(100000 + Math.random() * 900000);
      const orderItems = state.cart
        .map((c) => {
          const p = getProductById(c.id);
          if (!p) return null;
          return { id: c.id, name: p.name, size: c.size, qty: c.qty, priceINR: p.priceINR };
        })
        .filter(Boolean);

      await window.JOSHHStore.createOrder({
        id: orderId,
        customer: { name, phone, address, city, pin },
        paymentMethod: selectedPayment,
        items: orderItems,
        subtotalINR: totals.subtotal,
        discountINR: totals.discount,
        shippingINR: totals.shipping,
        totalINR: totals.total,
        promoCode: state.promoCode || ''
      });

      const totalFormatted = formatMoney(totals.total);
      state.cart = [];
      saveLocalUserState();
      renderCart();
      renderOrderConfirmed(orderId, name, selectedPayment, totalFormatted);
    }
  });

  window.JOSHHApp = {
    refresh(nextStore) {
      state.store = nextStore || window.JOSHHStore.getData();
      renderFullStorefront();
    },
    showToast,
    formatMoney,
    closeAllOverlays
  };

  // Instant 0ms First-Paint from embedded defaults so cards & images start loading immediately!
  const initialDefault = window.JOSHHStore.getData();
  const initialSig = JSON.stringify(initialDefault);
  state.store = initialDefault;
  renderFullStorefront();

  // Sync live data/store.json (or local CMS server) silently in background — only re-render if changed
  window.JOSHHStore.load().then((loaded) => {
    state.store = loaded;
    if (JSON.stringify(loaded) !== initialSig) {
      renderFullStorefront();
    }
    document.dispatchEvent(new CustomEvent('joshh:store-ready', { detail: loaded }));
  });
})();
