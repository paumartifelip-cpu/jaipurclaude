import { DurableObject } from 'cloudflare:workers';
import { newTable, api } from './table.js';

export class Table extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.table = (await ctx.storage.get('table')) || newTable(); });
  }
  async fetch(req) {
    let b;
    try { b = await req.json(); } catch { /* se rechaza abajo */ }
    if (!b || typeof b !== 'object') return json({ error: 'Petición no válida.' }, 400);
    const route = new URL(req.url).pathname.slice(5), v = this.table.v;
    try {
      const out = api(this.table, route, b);
      if (route === 'sit' || this.table.v !== v) await this.ctx.storage.put('table', this.table);
      return json(out);
    } catch (e) {
      if (!e.user) console.error(e);
      return json({ error: e.user ? e.message : 'Error del servidor.' }, e.user ? e.code || 400 : 500);
    }
  }
}
const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  fetch(req, env) {
    if (req.method !== 'POST' || !new URL(req.url).pathname.startsWith('/api/')) return json({ error: 'No existe.' }, 404);
    if (Number(req.headers.get('content-length')) > 5000) return json({ error: 'Demasiado grande.' }, 413);
    return env.TABLE.get(env.TABLE.idFromName('mesa')).fetch(req);
  },
};
