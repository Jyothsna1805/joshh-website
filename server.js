/**
 * JOSHH® Local Storefront & Studio CMS Server
 * Zero external dependencies — built for Node.js 18+
 *
 * Features:
 * - Serves the JOSHH® website static files
 * - GET  /api/store   -> returns saved store config & catalog (data/store.json)
 * - POST /api/store   -> persists edited products, prices, texts, theme, promos to data/store.json
 * - POST /api/upload  -> saves uploaded images (base64 data URL) into assets/uploads/ and returns path
 * - GET  /api/orders  -> returns placed customer orders (data/orders.json)
 * - POST /api/orders  -> saves a new order from checkout
 * - PUT  /api/orders  -> updates order status from Admin Panel
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'assets', 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

if (!fs.existsSync(ORDERS_FILE)) {
  fs.writeFileSync(ORDERS_FILE, '[]', 'utf8');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogg': 'video/ogg'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeFilename(name) {
  return String(name || 'image')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'image';
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  // ---------------- API ROUTES ----------------
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, mode: 'server' });
  }

  if (pathname === '/api/store' && req.method === 'GET') {
    try {
      if (!fs.existsSync(STORE_FILE)) {
        return sendJson(res, 404, { error: 'Store data not initialized' });
      }
      const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      return sendJson(res, 200, data);
    } catch (err) {
      return sendJson(res, 500, { error: 'Failed to read store data' });
    }
  }

  if (pathname === '/api/store' && req.method === 'POST') {
    try {
      const payload = await readJsonBody(req);
      if (!payload || typeof payload !== 'object' || !Array.isArray(payload.products)) {
        return sendJson(res, 400, { error: 'Invalid store payload' });
      }
      payload.updatedAt = new Date().toISOString();
      fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, updatedAt: payload.updatedAt });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // Raw binary streaming upload for videos (MP4/WEBM/MOV) & large images up to 90MB
  if (pathname === '/api/upload-media' && req.method === 'POST') {
    const MAX_VIDEO_BYTES = 90 * 1024 * 1024;
    const origName = decodeURIComponent(req.headers['x-filename'] || 'video.mp4');
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    let ext = path.extname(origName).toLowerCase().replace(/^\./, '');

    const allowedExt = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogg', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'svg']);
    if (!allowedExt.has(ext)) {
      if (contentType.includes('mp4')) ext = 'mp4';
      else if (contentType.includes('webm')) ext = 'webm';
      else if (contentType.includes('quicktime')) ext = 'mov';
      else if (contentType.includes('png')) ext = 'png';
      else if (contentType.includes('webp')) ext = 'webp';
      else if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = 'jpg';
      else return sendJson(res, 400, { error: 'Unsupported media format. Please upload MP4, WEBM, MOV, JPG, PNG, or WEBP.' });
    }
    if (ext === 'jpeg') ext = 'jpg';

    const base = sanitizeFilename(path.parse(origName).name);
    const uniqueName = `${base}-${Date.now()}.${ext}`;
    const targetPath = path.join(UPLOAD_DIR, uniqueName);
    const writeStream = fs.createWriteStream(targetPath);

    let total = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_VIDEO_BYTES) {
        aborted = true;
        writeStream.destroy();
        fs.unlink(targetPath, () => {});
        sendJson(res, 413, { error: 'File is larger than 90 MB. Please trim or compress the video first.' });
        req.destroy();
        return;
      }
      writeStream.write(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      writeStream.end(() => {
        const isVideo = ['mp4', 'webm', 'mov', 'm4v', 'ogg'].includes(ext);
        sendJson(res, 200, {
          ok: true,
          url: `assets/uploads/${uniqueName}`,
          filename: uniqueName,
          kind: isVideo ? 'video' : 'image',
          size: total
        });
      });
    });

    req.on('error', (err) => {
      aborted = true;
      writeStream.destroy();
      fs.unlink(targetPath, () => {});
      sendJson(res, 400, { error: err.message });
    });
    return;
  }

  if (pathname === '/api/upload' && req.method === 'POST') {
    try {
      const { filename, dataUrl } = await readJsonBody(req);
      if (!dataUrl || typeof dataUrl !== 'string') {
        return sendJson(res, 400, { error: 'Missing image data' });
      }
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,(.+)$/i);
      if (!match) {
        return sendJson(res, 400, { error: 'Unsupported image format. Use PNG, JPG, WEBP, GIF, or SVG.' });
      }
      let ext = match[1].toLowerCase();
      if (ext === 'jpeg') ext = 'jpg';
      if (ext === 'svg+xml') ext = 'svg';

      const base = sanitizeFilename(path.parse(filename || 'upload').name);
      const uniqueName = `${base}-${Date.now()}.${ext}`;
      const targetPath = path.join(UPLOAD_DIR, uniqueName);
      const buffer = Buffer.from(match[2], 'base64');
      fs.writeFileSync(targetPath, buffer);

      return sendJson(res, 200, {
        ok: true,
        url: `assets/uploads/${uniqueName}`,
        filename: uniqueName,
        size: buffer.length
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/publish' && req.method === 'POST') {
    const runGit = (args) =>
      new Promise((resolve, reject) => {
        execFile('git', args, { cwd: ROOT }, (err, stdout, stderr) => {
          if (err) reject(new Error(stderr || stdout || err.message));
          else resolve((stdout || '').trim());
        });
      });

    try {
      await runGit(['add', '.']);
      const status = await runGit(['status', '--porcelain']);
      if (status) {
        const stamp = new Date().toLocaleString('en-IN', { hour12: true });
        await runGit(['commit', '-m', `Update JOSHH store (${stamp})`]);
      }
      await runGit(['push', 'origin', 'main']);
      return sendJson(res, 200, {
        ok: true,
        published: true,
        url: 'https://jyothsna1805.github.io/joshh-website/'
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/orders' && req.method === 'GET') {
    try {
      const orders = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
      return sendJson(res, 200, { orders });
    } catch (err) {
      return sendJson(res, 200, { orders: [] });
    }
  }

  if (pathname === '/api/orders' && req.method === 'POST') {
    try {
      const order = await readJsonBody(req);
      const orders = fs.existsSync(ORDERS_FILE)
        ? JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'))
        : [];
      orders.unshift({
        ...order,
        status: order.status || 'Confirmed',
        createdAt: new Date().toISOString()
      });
      fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, order: orders[0] });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/orders' && req.method === 'PUT') {
    try {
      const { id, status } = await readJsonBody(req);
      const orders = fs.existsSync(ORDERS_FILE)
        ? JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'))
        : [];
      const found = orders.find((o) => o.id === id);
      if (!found) return sendJson(res, 404, { error: 'Order not found' });
      found.status = status;
      fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, order: found });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // ---------------- STATIC FILES ----------------
  let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT, relPath);

  // Prevent directory traversal outside workspace root
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isVideo = ['.mp4', '.m4v', '.webm', '.mov', '.ogg'].includes(ext);

    // Support HTTP Byte-Range requests so videos seek & play cleanly on iPhone Safari and Chrome!
    if (isVideo && req.headers.range) {
      const fileSize = stats.size;
      const parts = req.headers.range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + 2 * 1024 * 1024 - 1, fileSize - 1);
      if (isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        return res.end();
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600'
      });
      return fs.createReadStream(fullPath, { start, end }).pipe(res);
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=3600'
    });
    fs.createReadStream(fullPath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`JOSHH Studio & Storefront running at http://localhost:${PORT}`);
});
