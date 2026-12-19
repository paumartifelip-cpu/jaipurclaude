# Caravana Canela

Juego de comercio online para dos personas. Solo necesita Node 20 o superior, sin instalar nada más.

- Arrancar: `node server.js` y abrir http://localhost:3456
- Probar: `node test.js`
- Jugar desde casas distintas, con el servidor en marcha: `ssh -R 80:localhost:3456 nokey@localhost.run` y abrir la dirección https que aparece.

## Cloudflare

En el panel: Workers & Pages → Create → Import a repository → este repositorio. Comando de despliegue: `npx wrangler deploy`.
La partida se guarda en un Durable Object, así que no se pierde.

## En local

Las partidas viven en memoria: si se para el servidor, se pierden.
