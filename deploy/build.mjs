import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = resolve(process.argv[2] || 'dist/server/index.js');
const types = {'.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.ttf':'font/ttf','.webp':'image/webp','.ico':'image/x-icon'};
const paths = [
  ...(await readdir(root)).filter(name => /^(index\.html|[a-z-]+\.(js|css))$/.test(name)),
  ...(await readdir(join(root,'assets'))).map(name=>'assets/'+name),
];
const assets = Object.fromEntries(await Promise.all(paths.filter(path=>types[extname(path)]).map(async path=>
  ['/'+path,[types[extname(path)],(await readFile(join(root,path))).toString('base64')]])));
const worker = await readFile(new URL('./worker.mjs',import.meta.url),'utf8');
await mkdir(resolve(destination,'..'), {recursive:true});
await writeFile(destination, worker + '\nexport default createSite(' + JSON.stringify(assets) + ');\n');
