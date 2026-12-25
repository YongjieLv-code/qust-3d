import { build, transform } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { packElevationFile } from './pack-elevation.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(root, 'dist')
const assetsDir = path.join(distDir, 'assets')

fs.rmSync(distDir, { recursive: true, force: true })
fs.mkdirSync(assetsDir, { recursive: true })

const readText = rel => fs.readFileSync(path.join(root, rel), 'utf8')
const readBuf = rel => fs.readFileSync(path.join(root, rel))
const shortHash = buf => createHash('sha256').update(buf).digest('base64url').slice(0, 10)

const assets = {}
function emitAsset(name, ext, data, type) {
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : data
  const filename = `${name}-${shortHash(buf)}.${ext}`
  fs.writeFileSync(path.join(assetsDir, filename), buf)
  const url = '/assets/' + filename
  assets[url] = { file: 'assets/' + filename, type }
  return url
}

// 1. Emit shared binary textures & icons as content-hashed immutable assets.
const skyFullBuf = readBuf('shared/sky.webp')
const skyLiteBuf = await sharp(skyFullBuf).resize(2048, 1024, { fit: 'fill' }).webp({ quality: 80, effort: 5 }).toBuffer()
const skyFullUrl = emitAsset('sky', 'webp', skyFullBuf, 'image/webp')
const skyLiteUrl = emitAsset('sky-lite', 'webp', skyLiteBuf, 'image/webp')
const crownUrls = Array.from({ length: 5 }, (_, i) =>
  emitAsset(`crown${i}`, 'webp', readBuf(`shared/crown${i}.webp`), 'image/webp')
)
const logoUrl = emitAsset('logo', 'png', readBuf('shared/logo.png'), 'image/png')
const iconUrl = emitAsset('icon', 'png', readBuf('shared/icon.png'), 'image/png')

// 2. Minify and emit shared base/photos CSS & per-campus CSS, preserving exact cascade order:
// shared/style.css -> <campus>.css -> shared/photos.css.
const minCss = async css => (await transform(css, { loader: 'css', minify: true })).code
const baseCssUrl = emitAsset('base', 'css', await minCss(readText('shared/style.css')), 'text/css; charset=utf-8')
const photosCssUrl = emitAsset('photos', 'css', await minCss(readText('shared/photos.css')), 'text/css; charset=utf-8')

const campusSpecs = {
  gaomi: {
    dir: 'gaomi',
    parts: ['base', 'ground', 'water', 'dorm', 'architecture', 'trees', 'street', 'exterior', 'landscape', 'navigation', 'light', 'views', 'input', 'atlas', '../shared/gestures', 'walk', '../shared/walk-controls', 'life', '../shared/photos'],
    css: 'gaomi/style.css',
    walkTitle: null,
    elevation: false
  },
  laoshan: {
    dir: 'laoshan',
    parts: ['base', 'terrain', 'library', 'buildings', 'axis', 'place', 'facades', 'landscape', 'navigation', 'light', 'views', 'input', 'atlas', '../shared/gestures', 'walk', '../shared/walk-controls', '../shared/photos'],
    css: 'laoshan/laoshan.css',
    walkTitle: '松岭路东门',
    elevation: true
  },
  sifang: {
    dir: 'sifang',
    parts: ['base', 'materials', 'terrain', 'buildings', 'landmarks', 'landscape', 'navigation', 'light', 'views', 'input', 'study', 'atlas', '../shared/gestures', 'walk', '../shared/walk-controls', '../shared/photos'],
    css: 'sifang/sifang.css',
    walkTitle: '郑州路南一门',
    elevation: true
  }
}

const skySrcJson = JSON.stringify({ full: skyFullUrl, lite: skyLiteUrl })
const crownsJson = JSON.stringify(crownUrls)
const sources = {}
for (const [id, spec] of Object.entries(campusSpecs)) {
  let code = spec.parts.map(p => fs.readFileSync(path.join(root, spec.dir, p + '.part'), 'utf8')).join('\n')
  if (spec.elevation) code = code.replace('__ELEV__', () => packElevationFile(path.join(root, spec.dir, 'elevation.json')))
  code = code.replace('__SKY_SRC__', () => skySrcJson).replace('__CROWNS__', () => crownsJson)
  sources[id] = code
}

// 3. Multi-entry ESM build with code-splitting so Three.js + shared runtime live in cached chunk(s).
const virtualPlugin = {
  name: 'qust-virtual-campuses',
  setup(b) {
    b.onResolve({ filter: /^virtual:campus-/ }, args => ({ path: args.path, namespace: 'qust-campus' }))
    b.onLoad({ filter: /.*/, namespace: 'qust-campus' }, args => {
      const id = args.path.slice('virtual:campus-'.length)
      return { contents: sources[id], resolveDir: path.join(root, campusSpecs[id].dir), loader: 'js' }
    })
  }
}

const jsResult = await build({
  entryPoints: {
    gaomi: 'virtual:campus-gaomi',
    laoshan: 'virtual:campus-laoshan',
    sifang: 'virtual:campus-sifang'
  },
  bundle: true,
  splitting: true,
  format: 'esm',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  metafile: true,
  outdir: assetsDir,
  entryNames: '[name]-[hash]',
  chunkNames: 'chunk-[hash]',
  plugins: [virtualPlugin]
})

const entryByCampus = {}
const sharedChunkSet = new Set()
for (const [outPath, meta] of Object.entries(jsResult.metafile.outputs)) {
  const filename = path.basename(outPath)
  if (!filename.endsWith('.js')) continue
  const url = '/assets/' + filename
  assets[url] = { file: 'assets/' + filename, type: 'text/javascript; charset=utf-8' }
  if (meta.entryPoint?.startsWith('qust-campus:virtual:campus-')) {
    const id = meta.entryPoint.slice('qust-campus:virtual:campus-'.length)
    const preloads = meta.imports
      .filter(i => i.kind === 'import-statement' && i.path.endsWith('.js'))
      .map(i => '/assets/' + path.basename(i.path))
    for (const p of preloads) sharedChunkSet.add(p)
    entryByCampus[id] = { url, preloads, bytes: meta.bytes }
  }
}

// 4. Emit lean online HTML shells with modulepreload + immutable CSS/JS/image references.
const photosHtml = readText('shared/photos-ui.html')
const walkHtml = readText('shared/walk-ui.html')
const license = readText('node_modules/three/LICENSE')
const pages = {}

for (const [id, spec] of Object.entries(campusSpecs)) {
  const campusCssUrl = emitAsset(id, 'css', await minCss(readText(spec.css)), 'text/css; charset=utf-8')
  const { url: entryUrl, preloads } = entryByCampus[id]
  const headTags = [
    `<link rel="stylesheet" href="${baseCssUrl}">`,
    `<link rel="stylesheet" href="${campusCssUrl}">`,
    `<link rel="stylesheet" href="${photosCssUrl}">`,
    ...preloads.map(u => `<link rel="modulepreload" href="${u}">`),
    `<link rel="modulepreload" href="${entryUrl}">`
  ].join('')

  const walk = spec.walkTitle ? walkHtml.replaceAll('明镜湖畔', spec.walkTitle) : walkHtml
  let html = readText(`${spec.dir}/template.html`)
    .replaceAll('data:image/png;base64,__ICON__', iconUrl)
    .replaceAll('data:image/png;base64,__LOGO__', logoUrl)
    .replace('<style>__STYLE__</style>', () => headTags)
    .replace('__PHOTOS__', () => photosHtml)
    .replace('__WALK__', () => walk)
    .replace('__LICENSE__', () => license)
    .replace(/<!--gaomi-offline-->__OFFLINE__<!--\/gaomi-offline-->\r?\n?/, '')
    .replace('<script>__JS__</script>', () => `<script type="module" src="${entryUrl}"></script>`)

  if (/__(SKY|SKY_SRC|LOGO|ICON|CROWNS|PHOTOS|WALK|STYLE|JS|LICENSE|ELEV|OFFLINE)__/.test(html)) {
    throw new Error('Unreplaced placeholder in online HTML for ' + id)
  }
  const outFile = `${id}.html`
  fs.writeFileSync(path.join(distDir, outFile), html)
  pages[id] = outFile
}

const manifest = {
  version: shortHash(Buffer.from(JSON.stringify(Object.keys(assets).sort()))),
  pages,
  assets,
  warmup: [baseCssUrl, photosCssUrl, ...sharedChunkSet]
}
fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2))

const chunkTotal = [...sharedChunkSet].reduce((n, u) => n + fs.statSync(path.join(distDir, assets[u].file)).size, 0)
console.log(
  'Built online split bundle:',
  'sharedChunks', chunkTotal, 'bytes |',
  Object.entries(entryByCampus).map(([k, v]) => `${k} ${v.bytes}B`).join(', '),
  '| sky-lite', skyLiteBuf.length, 'bytes'
)
