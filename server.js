const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { newTable, api } = require('./table');
const PORT = process.env.PORT || 3456;
const HTML = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
const table = newTable();

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(HTML);
  }
  const send = (code, o) => {
    if (res.headersSent) return;
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(o));
  };
  if (req.method !== 'POST' || !url.startsWith('/api/')) return send(404, { error: 'No existe.' });
  let body = '';
  req.on('data', c => { body += c; if (body.length > 5000) { send(413, { error: 'Demasiado grande.' }); req.destroy(); } });
  req.on('end', () => {
    try {
      let b;
      try { b = JSON.parse(body); } catch { /* se rechaza abajo */ }
      if (!b || typeof b !== 'object') return send(400, { error: 'Petición no válida.' });
      send(200, api(table, url.slice(5), b));
    } catch (e) {
      if (!e.user) console.error(e);
      send(e.user ? e.code || 400 : 500, { error: e.user ? e.message : 'Error del servidor.' });
    }
  });
});
server.listen(PORT, () => {
  console.log(`Caravana Canela: http://localhost:${PORT}`);
  for (const n of Object.values(os.networkInterfaces()).flat())
    if (n.family === 'IPv4' && !n.internal) console.log(`En tu misma wifi: http://${n.address}:${PORT}`);
});
