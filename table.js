// Una sola mesa con dos sitios fijos. La usan server.js (local) y worker.js (Cloudflare).
const G = require('./game');
const newTable = () => ({ v: 1, game: null, seats: ['Pau', 'Michelle'].map(name => ({ name, token: null, ready: false, seen: 0 })) });
const fail = (m, code = 400) => { const e = new Error(m); e.user = true; e.code = code; throw e; };

function api(table, route, b) {
  if (route === 'sit') {
    if (b.who !== 0 && b.who !== 1) fail('Elige Pau o Michelle.');
    const s = table.seats[b.who];
    // Volver a tocar el nombre recupera el sitio, aunque sea desde otro móvil.
    s.token = crypto.randomUUID();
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

module.exports = { newTable, api };
