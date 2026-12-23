// Servidor local sem dependências:  node server.js  ->  http://localhost:5000
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'docs'), PORT = process.env.PORT || 5000;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', ".webp": "image/webp", ".json": "application/json" };
http.createServer((q, r) => {
  let p = path.normalize(decodeURIComponent(q.url.split('?')[0]));
  if (p === '/' || p === '\\') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT + path.sep)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end('Not found'); }
    r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    r.end(d);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`NIGHTSHIFT em http://localhost:${PORT}`));
