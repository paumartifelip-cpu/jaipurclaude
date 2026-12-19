const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { randomUUID } = require('crypto');
const G = require('./game');
const PORT = process.env.PORT || 3456;
const HTML = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
// Una sola mesa con dos sitios fijos.
const table = { v: 1, game: null, seats: ['Pau', 'Michelle'].map(name => ({ name, token: null, ready: false, seen: 0 })) };
const fail = (m, code = 400) => { const e = new Error(m); e.user = true; e.code = code; throw e; };

function api(route, b) {
  if (route === 'sit') {
    if (b.who !== 0 && b.who !== 1) fail('Elige Pau o Michelle.');
    const s = table.seats[b.who];
    // Volver a tocar el nombre recupera el sitio, aunque sea desde otro móvil.
    s.token = randomUUID();
    s.seen = Date.now();
    return { token: s.token };
  }
  const p = typeof b.token === 'string' ? table.seats.findIndex(s => s.token === b.token) : -1;
  if (p < 0) fail('Elige tu nombre para entrar.', 403);
  const me = table.seats[p], op = table.seats[1 - p];
  me.seen = Date.now();
  if (route === 'ready') {
    if (!table.game && !me.ready) {
      me.ready = true;
      if (op.ready) table.game = G.newMatch();
      table.v++;
    }
  } else if (route === 'move' || route === 'next') {
    if (!table.game) fail('La partida no ha empezado.');
    // Si la versión no coincide (doble clic, pantalla vieja) se ignora y se devuelve lo actual.
    if (b.v === table.v) {
      if (route === 'move') G.play(table.game, p, b.move || {}); else G.next(table.game);
      table.v++;
    }
  } else if (route !== 'state') fail('No existe.', 404);
  return { v: table.v, names: [me.name, op.name], ready: [me.ready, op.ready],
    opOnline: Date.now() - op.seen < 15000, game: table.game && G.view(table.game, p) };
}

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
      try { b = JSON.parse(body); } catch { fail('Petición no válida.'); }
      if (!b || typeof b !== 'object') fail('Petición no válida.');
      send(200, api(url.slice(5), b));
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
