// Reglas de Caravana Canela. Sin red: solo estado y jugadas validadas.
const randomInt = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const BOAT = 'camello';
const GOODS = ['perla', 'ambar', 'coral', 'te', 'cacao', 'madera'];
const PRECIOUS = ['perla', 'ambar', 'coral'];
const COUNTS = { perla: 6, ambar: 6, coral: 6, te: 8, cacao: 8, madera: 10, camello: 11 };
const TOKENS = {
  perla: [7, 7, 5, 5, 5], ambar: [6, 6, 5, 5, 5], coral: [5, 5, 5, 5, 5],
  te: [5, 3, 3, 2, 2, 1, 1], cacao: [5, 3, 3, 2, 2, 1, 1], madera: [4, 3, 2, 1, 1, 1, 1, 1, 1],
};
const BONUS = { 3: [1, 1, 2, 2, 2, 3, 3], 4: [4, 4, 5, 5, 6, 6], 5: [8, 8, 9, 10, 10] };
const MAX_HAND = 7;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const sortHand = h => h.sort((a, b) => GOODS.indexOf(a) - GOODS.indexOf(b));

function newRound(g) {
  const deck = [];
  for (const [k, n] of Object.entries(COUNTS)) for (let i = 0; i < n - (k === BOAT ? 3 : 0); i++) deck.push(k);
  shuffle(deck);
  g.players = [0, 1].map(() => {
    const cards = deck.splice(0, 5);
    return { hand: sortHand(cards.filter(c => c !== BOAT)), boats: cards.filter(c => c === BOAT).length, goods: [], bonus: [] };
  });
  g.market = [BOAT, BOAT, BOAT, ...deck.splice(0, 2)];
  g.deck = deck;
  g.tokens = structuredClone(TOKENS);
  g.bonus = { 3: shuffle([...BONUS[3]]), 4: shuffle([...BONUS[4]]), 5: shuffle([...BONUS[5]]) };
  g.turn = g.starter;
  g.phase = 'play';
  g.result = null;
  g.last = null;
}

function newMatch() {
  const g = { seals: [0, 0], starter: randomInt(2), round: 1 };
  newRound(g);
  return g;
}

const fail = m => { const e = new Error(m); e.user = true; throw e; };
const sum = a => a.reduce((x, y) => x + y, 0);

function pickIndexes(list, size) {
  if (!Array.isArray(list) || new Set(list).size !== list.length ||
      list.some(i => !Number.isInteger(i) || i < 0 || i >= size)) fail('Selección no válida.');
  return list;
}

// Valida todo antes de modificar nada.
function play(g, p, m) {
  if (g.phase !== 'play') fail('La ronda ya ha terminado.');
  if (g.turn !== p) fail('No es tu turno.');
  const me = g.players[p];
  let end = false;

  if (m.type === 'take') {
    const [i] = pickIndexes([m.index], g.market.length);
    if (g.market[i] === BOAT) fail('Los camellos se cogen todos juntos.');
    if (me.hand.length >= MAX_HAND) fail('Ya tienes 7 cartas en la mano.');
    const c = g.market.splice(i, 1)[0];
    me.hand.push(c);
    g.last = { p, type: 'take', got: [c] };
  } else if (m.type === 'boats') {
    const n = g.market.filter(c => c === BOAT).length;
    if (!n) fail('No hay camellos en el mercado.');
    g.market = g.market.filter(c => c !== BOAT);
    me.boats += n;
    g.last = { p, type: 'boats', n };
  } else if (m.type === 'swap') {
    const mi = pickIndexes(m.market, g.market.length), hi = pickIndexes(m.hand, me.hand.length), b = m.boats;
    if (!Number.isInteger(b) || b < 0 || b > me.boats) fail('No tienes tantos camellos.');
    if (mi.length < 2) fail('Hay que cambiar 2 cartas o más.');
    if (mi.length !== hi.length + b) fail('Da tantas cartas como cojas.');
    const got = mi.map(i => g.market[i]), gave = hi.map(i => me.hand[i]);
    if (got.includes(BOAT)) fail('No puedes coger camellos en un cambio.');
    if (got.some(c => gave.includes(c))) fail('No puedes dar y coger la misma mercancía.');
    if (me.hand.length - gave.length + got.length > MAX_HAND) fail('Pasarías de 7 cartas en la mano.');
    const put = [...gave, ...Array(b).fill(BOAT)];
    g.last = { p, type: 'swap', got, gave: [...put] };
    me.hand = me.hand.filter((_, i) => !hi.includes(i)).concat(got);
    me.boats -= b;
    g.market = g.market.map((c, i) => mi.includes(i) ? put.shift() : c);
  } else if (m.type === 'sell') {
    const hi = pickIndexes(m.hand, me.hand.length);
    if (!hi.length) fail('Elige qué vender.');
    const k = me.hand[hi[0]], n = hi.length;
    if (hi.some(i => me.hand[i] !== k)) fail('Vende un solo tipo de mercancía.');
    if (PRECIOUS.includes(k) && n < 2) fail('Perla, ámbar y coral se venden de 2 en 2 como mínimo.');
    me.hand = me.hand.filter((_, i) => !hi.includes(i));
    const won = g.tokens[k].splice(0, n);
    me.goods.push(...won);
    let bonus = false;
    if (n >= 3) {
      const t = g.bonus[Math.min(n, 5)].pop();
      if (t) { me.bonus.push(t); bonus = true; }
    }
    g.last = { p, type: 'sell', k, n, pts: sum(won), bonus };
    end = GOODS.filter(x => !g.tokens[x].length).length >= 3;
  } else fail('Jugada desconocida.');

  sortHand(me.hand);
  while (g.market.length < 5 && g.deck.length) g.market.push(g.deck.pop());
  if (g.market.length < 5) end = true;
  if (end) finishRound(g); else g.turn = 1 - p;
}

function finishRound(g) {
  const [a, b] = g.players;
  const fleet = a.boats === b.boats ? -1 : a.boats > b.boats ? 0 : 1;
  const rows = g.players.map((x, i) => ({
    goods: sum(x.goods), bonus: sum(x.bonus), fleet: fleet === i ? 5 : 0,
    total: sum(x.goods) + sum(x.bonus) + (fleet === i ? 5 : 0),
  }));
  // Desempate: puntos, fichas de bonus, fichas de mercancía.
  const d = rows[0].total - rows[1].total || a.bonus.length - b.bonus.length || a.goods.length - b.goods.length;
  const winner = d > 0 ? 0 : d < 0 ? 1 : -1;
  if (winner >= 0) g.seals[winner]++;
  g.starter = winner >= 0 ? 1 - winner : 1 - g.starter;
  g.result = { rows, winner };
  g.phase = winner >= 0 && g.seals[winner] === 2 ? 'matchEnd' : 'roundEnd';
}

function next(g) {
  if (g.phase === 'roundEnd') { g.round++; newRound(g); }
  else if (g.phase === 'matchEnd') { g.seals = [0, 0]; g.round = 1; newRound(g); }
  else fail('La ronda sigue en juego.');
}

// Lo que puede ver cada jugador: nunca la mano ni los bonus del rival.
function view(g, p) {
  const me = g.players[p], op = g.players[1 - p];
  return {
    phase: g.phase, myTurn: g.phase === 'play' && g.turn === p, round: g.round,
    market: g.market, deck: g.deck.length, tokens: g.tokens,
    bonusLeft: [3, 4, 5].map(n => g.bonus[n].length),
    me: { hand: me.hand, boats: me.boats, points: sum(me.goods) + sum(me.bonus), bonus: me.bonus.length, seals: g.seals[p] },
    op: { cards: op.hand.length, boats: op.boats, points: sum(op.goods), bonus: op.bonus.length, seals: g.seals[1 - p] },
    last: g.last && { ...g.last, mine: g.last.p === p },
    result: g.result && { me: g.result.rows[p], op: g.result.rows[1 - p], outcome: g.result.winner < 0 ? 'tie' : g.result.winner === p ? 'win' : 'lose' },
  };
}
module.exports = { newMatch, play, next, view, GOODS, PRECIOUS, COUNTS, BOAT };
