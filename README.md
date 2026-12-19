# Caravana Canela

Juego de comercio online para dos personas. Solo necesita Node 18 o superior, sin instalar nada más.

- Arrancar: `node server.js` y abrir http://localhost:3456
- Probar: `node test.js`
- Jugar desde casas distintas, con el servidor en marcha: `ssh -R 80:localhost:3456 nokey@localhost.run` y abrir la dirección https que aparece.

Las partidas viven en memoria: si se para el servidor, se pierden.
