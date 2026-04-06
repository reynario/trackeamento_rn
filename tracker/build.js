import esbuild from 'esbuild';
import { mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outdir = join(__dirname, '../src/public');

mkdirSync(outdir, { recursive: true });

await esbuild.build({
  entryPoints: [join(__dirname, 'tracker.src.js')],
  bundle: true,
  minify: true,
  outfile: join(outdir, 'tracker.min.js'),
  format: 'iife',
  target: ['es2017'],
  banner: {
    js: '/* TrackHub Universal Tracker */',
  },
});

console.log('Tracker built → src/public/tracker.min.js');
