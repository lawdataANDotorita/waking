// node build.mjs          -> dist/ (a complete static site)
// node build.mjs --serve  -> dev server that rebuilds on refresh
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';

const out = 'dist', fonts = 'node_modules/@fontsource/';
rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/fonts', { recursive: true });
for (const f of ['index.html', 'style.css', 'icon.svg', 'share.jpg']) if (existsSync('src/' + f)) cpSync('src/' + f, `${out}/${f}`);
cpSync(fonts + 'federo/files/federo-latin-400-normal.woff2', out + '/fonts/federo.woff2');
for (const w of [400, 700]) cpSync(`${fonts}alegreya-sans/files/alegreya-sans-latin-${w}-normal.woff2`, `${out}/fonts/alegreya-${w}.woff2`);

const opts = { entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', outfile: out + '/game.js', legalComments: 'eof' };
if (process.argv.includes('--serve')) {
  const ctx = await context({ ...opts, minify: false, sourcemap: 'inline' });
  const { port } = await ctx.serve({ servedir: out, port: 5173 });
  console.log(`http://localhost:${port}`);
} else { await build(opts); console.log('Built dist/'); }
