/* ==========================================================================
   JOSHH® Hybrid Persistence & Image Upload Layer
   - Automatically syncs with Node.js server (data/store.json & assets/uploads/)
   - Gracefully falls back to browser IndexedDB if opened offline (file:///)
   ========================================================================== */

(function () {
  'use strict';

  const DB_NAME = 'joshh_studio_cms_v1';
  const STORE_NAME = 'kv';
  const STORE_KEY = 'site_store';
  const ORDERS_KEY = 'site_orders';

  let serverAvailable = false;
  let currentData = null;

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeWithDefaults(partial) {
    const def = deepClone(window.JOSHH_DEFAULT_STORE);
    if (!partial || typeof partial !== 'object') return def;
    return {
      ...def,
      ...partial,
      brand: { ...def.brand, ...(partial.brand || {}) },
      theme: { ...def.theme, ...(partial.theme || {}) },
      announcement: { ...def.announcement, ...(partial.announcement || {}) },
      commerce: {
        ...def.commerce,
        ...(partial.commerce || {}),
        promoCodes: Array.isArray(partial.commerce?.promoCodes)
          ? partial.commerce.promoCodes
          : def.commerce.promoCodes
      },
      hero: {
        ...def.hero,
        ...(partial.hero || {}),
        pillars: Array.isArray(partial.hero?.pillars) ? partial.hero.pillars : def.hero.pillars
      },
      marquee: Array.isArray(partial.marquee) ? partial.marquee : def.marquee,
      worldsHeader: { ...def.worldsHeader, ...(partial.worldsHeader || {}) },
      worlds: Array.isArray(partial.worlds) ? partial.worlds : def.worlds,
      collectionHeader: { ...def.collectionHeader, ...(partial.collectionHeader || {}) },
      story: {
        ...def.story,
        ...(partial.story || {}),
        pillars: Array.isArray(partial.story?.pillars) ? partial.story.pillars : def.story.pillars
      },
      campaign: { ...def.campaign, ...(partial.campaign || {}) },
      promises: Array.isArray(partial.promises) ? partial.promises : def.promises,
      newsletter: { ...def.newsletter, ...(partial.newsletter || {}) },
      footer: { ...def.footer, ...(partial.footer || {}) },
      products: Array.isArray(partial.products) ? partial.products : def.products
    };
  }

  // IndexedDB helpers (supports large image uploads offline)
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function idbSet(key, val) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const req = tx.objectStore(STORE_NAME).put(val, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return false;
    }
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  // Compress very large camera photos neatly so uploads stay fast & crisp
  function optimizeImageDataUrl(dataUrl, maxDim = 1600, quality = 0.88) {
    return new Promise((resolve) => {
      if (!dataUrl || dataUrl.startsWith('data:image/svg') || dataUrl.startsWith('data:image/gif')) {
        return resolve(dataUrl);
      }
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const isPng = dataUrl.startsWith('data:image/png');
        if (width <= maxDim && height <= maxDim && dataUrl.length < 1_800_000) {
          return resolve(dataUrl);
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const cw = Math.round(width * scale);
        const ch = Math.round(height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, cw, ch);
        const out = isPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', quality);
        resolve(out);
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async function load() {
    const isLocalServer =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    if (window.location.protocol.startsWith('http')) {
      if (isLocalServer) {
        try {
          const res = await fetch('/api/store', { cache: 'no-store' });
          if (res.ok) {
            const json = await res.json();
            serverAvailable = true;
            currentData = mergeWithDefaults(json);
            await idbSet(STORE_KEY, currentData);
            return currentData;
          }
        } catch {
          serverAvailable = false;
        }
      } else {
        // On GitHub Pages / deployed static hosting: skip /api/store 404 round-trip!
        try {
          const staticRes = await fetch('data/store.json?v=' + Math.floor(Date.now() / 60000));
          if (staticRes.ok) {
            const json = await staticRes.json();
            currentData = mergeWithDefaults(json);
            return currentData;
          }
        } catch {
          // fallback below
        }
      }
    }

    const cached = await idbGet(STORE_KEY);
    currentData = mergeWithDefaults(cached);
    return currentData;
  }

  async function save(nextStore) {
    currentData = mergeWithDefaults(nextStore);
    await idbSet(STORE_KEY, currentData);

    if (serverAvailable || window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/store', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentData)
        });
        if (res.ok) {
          serverAvailable = true;
          return { ok: true, mode: 'server' };
        }
      } catch {
        serverAvailable = false;
      }
    }
    return { ok: true, mode: 'local' };
  }

  async function uploadImage(file) {
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('Please choose a valid image file (JPG, PNG, WEBP, SVG).');
    }
    const rawDataUrl = await fileToDataUrl(file);
    const optimized = await optimizeImageDataUrl(rawDataUrl);

    if (serverAvailable || window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            dataUrl: optimized
          })
        });
        if (res.ok) {
          const json = await res.json();
          serverAvailable = true;
          return { url: json.url, mode: 'server', filename: json.filename };
        }
      } catch {
        serverAvailable = false;
      }
    }

    return { url: optimized, mode: 'local', filename: file.name };
  }

  async function uploadVideo(file) {
    if (!file || (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name))) {
      throw new Error('Please choose a valid video file (MP4, WEBM, or MOV).');
    }
    if (file.size > 90 * 1024 * 1024) {
      throw new Error('Video is over 90 MB. Please keep videos under 25–90 MB for fast loading.');
    }

    if (serverAvailable || window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/upload-media', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'video/mp4',
            'X-Filename': encodeURIComponent(file.name || 'saree-video.mp4')
          },
          body: file
        });
        const json = await res.json();
        if (res.ok && json.ok) {
          serverAvailable = true;
          return { url: json.url, mode: 'server', filename: json.filename, size: json.size, kind: 'video' };
        }
        throw new Error(json.error || 'Video upload failed');
      } catch (err) {
        if (serverAvailable) throw err;
        serverAvailable = false;
      }
    }

    const dataUrl = await fileToDataUrl(file);
    return { url: dataUrl, mode: 'local', filename: file.name, size: file.size, kind: 'video' };
  }

  async function uploadMedia(file) {
    if (file && (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name))) {
      return uploadVideo(file);
    }
    return uploadImage(file);
  }

  async function getOrders() {
    if (serverAvailable || window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/orders', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          return json.orders || [];
        }
      } catch {
        // fallback below
      }
    }
    return (await idbGet(ORDERS_KEY)) || [];
  }

  async function createOrder(order) {
    if (serverAvailable || window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(order)
        });
        if (res.ok) {
          const json = await res.json();
          return json.order;
        }
      } catch {
        // fallback below
      }
    }
    const orders = (await idbGet(ORDERS_KEY)) || [];
    const saved = { ...order, status: 'Confirmed', createdAt: new Date().toISOString() };
    orders.unshift(saved);
    await idbSet(ORDERS_KEY, orders);
    return saved;
  }

  async function updateOrderStatus(id, status) {
    if (serverAvailable || window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/orders', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, status })
        });
        if (res.ok) return true;
      } catch {
        // fallback below
      }
    }
    const orders = (await idbGet(ORDERS_KEY)) || [];
    const target = orders.find((o) => o.id === id);
    if (target) {
      target.status = status;
      await idbSet(ORDERS_KEY, orders);
    }
    return true;
  }

  async function resetToDefault() {
    const fresh = deepClone(window.JOSHH_DEFAULT_STORE);
    await save(fresh);
    return fresh;
  }

  window.JOSHHStore = {
    load,
    save,
    uploadImage,
    uploadVideo,
    uploadMedia,
    getOrders,
    createOrder,
    updateOrderStatus,
    resetToDefault,
    getData: () => currentData || mergeWithDefaults(null),
    isServerMode: () => serverAvailable
  };
})();
