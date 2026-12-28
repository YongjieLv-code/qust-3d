import assert from 'node:assert/strict'
import {viewHash} from './share.mjs'
import { unpackElevation, parseSharedView, resolveSkyUrl } from './campus-runtime.mjs'
import { packElevationFile } from './pack-elevation.mjs'

const hash=viewHash([10.04,5,20,120,.5001,.3],17.456)
assert.equal(hash,'#v=10,5,20,120,0.5,0.3,17.46')
assert.deepEqual(parseSharedView(hash),[10,5,20,120,.5,.3])

// Round-trip elevation pack/unpack using real campus data.
const packed = JSON.parse(packElevationFile(new URL('../sifang/elevation.json', import.meta.url)))
const unpacked = unpackElevation(packed)
assert.equal(unpacked.near.data.length, unpacked.near.w * unpacked.near.h)
assert.equal(unpacked.wide.data.length, unpacked.wide.w * unpacked.wide.h)
assert.ok(unpacked.near.data.every(Number.isFinite))
assert.ok(unpacked.wide.data.every(Number.isFinite))

// Sky URL resolution supports offline data URIs and online full/lite URLs.
assert.equal(resolveSkyUrl('data:image/webp;base64,AAA', true), 'data:image/webp;base64,AAA')
assert.equal(resolveSkyUrl({ full: '/assets/sky.webp', lite: '/assets/sky-lite.webp' }, false), '/assets/sky.webp')
assert.equal(resolveSkyUrl({ full: '/assets/sky.webp', lite: '/assets/sky-lite.webp' }, true), '/assets/sky-lite.webp')

// Shared view hash parsing: valid hour, legacy period index, and invalid inputs.
let sunHour = null, period = null
const v1 = parseSharedView('#v=10,5,20,120,0.5,0.3,17.5', {
  setSunHour: h => { sunHour = h },
  timeOfDay: p => { period = p }
})
assert.deepEqual(v1, [10, 5, 20, 120, 0.5, 0.3])
assert.equal(sunHour, 17.5)
assert.equal(period, null)

const v2 = parseSharedView('#v=10,5,20,120,0.5,0.3,2', {
  setSunHour: h => { sunHour = h },
  timeOfDay: p => { period = p },
  legacyMax: 3
})
assert.deepEqual(v2, [10, 5, 20, 120, 0.5, 0.3])
assert.equal(period, 2)

assert.equal(parseSharedView('#v=bad'), null)
assert.equal(parseSharedView('#v=4000,0,0,100,0,0.3'), null)
assert.equal(parseSharedView('#v=0,0,0,1,0,0.3'), null)
assert.equal(parseSharedView('#spot=1234'), null)
console.log('PASS: shared runtime elevation unpack, sky URL resolution and shared view parsing')
