const assert = require('assert'), { spawn } = require('child_process'), G = require('./game');
const R = n => Math.floor(Math.random() * n), tot = Object.values(G.COUNTS).reduce((a, b) => a + b);
function moves(g) {
  const me = g.players[g.turn], o = [];
  g.market.forEach((c, i) => { if (c !== G.BOAT && me.hand.length < 7) o.push({ type: 'take', index: i }); });
  if (g.market.includes(G.BOAT)) o.push({ type: 'boats' });
  for (const k of new Set(me.hand)) {
    const h = me.hand.flatMap((c, i) => c === k ? [i] : []);
    if (h.length > 1 || !G.PRECIOUS.includes(k)) o.push({ type: 'sell', hand: h });
  }
  for (let t = 0; t < 8; t++) {
    const m = [0, 1, 2, 3, 4].filter(() => R(2)), h = me.hand.map((_, i) => i).filter(() => R(3) === 0);
    o.push({ type: 'swap', market: m, hand: h, boats: m.length - h.length, maybe: true });
  }
  return o;
}
let rounds = 0, swaps = 0;
for (let n = 0; n < 5000; n++) {
  const g = G.newMatch(); let steps = 0, sold = 0;
  while (g.phase !== 'matchEnd') {
    if (g.phase === 'roundEnd') { G.next(g); sold = 0; }
    const o = moves(g); assert(o.some(m => !m.maybe), 'sin jugadas');
    const m = o[R(o.length)], before = JSON.stringify(g);
    try { G.play(g, g.turn, m); if (m.type === 'sell') sold += m.hand.length; if (m.type === 'swap') swaps++; }
    catch (e) { assert(e.user && m.maybe, e.stack); assert.equal(JSON.stringify(g), before); continue; }
    const cards = g.deck.length + g.market.length + sold + g.players.reduce((a, p) => a + p.hand.length + p.boats, 0);
    assert.equal(cards, tot); assert(g.players.every(p => p.hand.length <= 7 && p.boats >= 0));
    if (g.phase === 'play') assert.equal(g.market.length, 5); else rounds++;
    assert(++steps < 20000);
  }
  assert.equal(Math.max(...g.seals), 2);
}
console.log(`Reglas OK: 5000 partidas, ${rounds} rondas, ${swaps} cambios`);
(async () => {
  const base = process.env.URL, port = 3900 + R(90), s = !base && spawn('node', ['server.js'], { cwd: __dirname, env: { ...process.env, PORT: port } });
  try {
    if (s) await new Promise(r => s.stdout.once('data', r));
    const c = async (r, b) => { const x = await fetch(`${base || 'http://localhost:' + port}/api/${r}`, { method: 'POST', body: JSON.stringify(b) }); return [x.status, await x.json()]; };
    const [, a] = await c('sit', { who: 0 }), [, b] = await c('sit', { who: 1 });
    assert.equal((await c('sit', { who: 2 }))[0], 400);
    assert.equal((await c('state', { token: 'x' }))[0], 403); assert.equal((await c('state', {}))[0], 403);
    assert.equal((await c('ready', a))[1].game, null);
    assert.equal((await c('ready', a))[1].game, null);
    assert((await c('ready', b))[1].game);
    const ss = [(await c('state', a))[1], (await c('state', b))[1]], i = ss[0].game.myTurn ? 0 : 1, t = [a, b];
    assert(!('hand' in ss[0].game.op)); assert.notEqual(ss[0].game.myTurn, ss[1].game.myTurn);
    const mv = { v: ss[0].v, move: { type: 'boats' } };
    assert.equal((await c('move', { ...t[1 - i], ...mv }))[0], 400);
    const [st, after] = await c('move', { ...t[i], ...mv }); assert.equal(st, 200); assert.equal(after.v, mv.v + 1);
    assert.equal((await c('move', { ...t[i], ...mv }))[1].v, after.v);
    assert((await c('state', t[1 - i]))[1].game.myTurn);
    const [, again] = await c('sit', { who: 0 });
    assert((await c('state', again))[1].game); assert.equal((await c('state', a))[0], 403);
    console.log('Servidor OK: listo, turnos, doble clic y cartas ocultas');
  } finally { if (s) s.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
