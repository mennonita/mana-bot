import { build } from 'esbuild';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const salida = 'public/escrito/crear';
await mkdir(salida, { recursive: true });
await build({
  entryPoints: ['frontend/escrito/motor.js'], outfile: salida + '/motor.js',
  platform: 'browser', format: 'esm', target: 'es2022', bundle: true, minify: true,
  loader: { '.ttf': 'base64' }, legalComments: 'inline', charset: 'utf8',
  banner: { js: '/*! Maña Bot · Bibliotecas y fuentes: ./licencias-motor.txt */' }
});

const lock = JSON.parse(await readFile('package-lock.json','utf8'));
const licencias = [];
for (const [ruta, paquete] of Object.entries(lock.packages).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)) {
  if (!ruta || paquete.dev || ruta.includes('@types/') || ruta.endsWith('/undici-types')) continue;
  const archivos = (await readdir(ruta)).filter(f => /^(?:licen[cs]e|notice|copying)(?:\.\w+)?$/i.test(f)).sort();
  for (const archivo of archivos) {
    licencias.push(ruta.replace(/^node_modules\//, '') + ' ' + paquete.version + '\n' + (await readFile(ruta + '/' + archivo, 'utf8')).trim());
  }
}
licencias.push('Roboto Regular / Medium\n' + (await readFile('frontend/escrito/Roboto-OFL.txt','utf8')).trim());
await writeFile(salida + '/licencias-motor.txt', licencias.join('\n\n' + '='.repeat(60) + '\n\n') + '\n');
