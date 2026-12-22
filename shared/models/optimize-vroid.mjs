// Optimize VRoid .vrm models into ultra-lightweight standard Three.js GLBs:
// - Strips all VRM facial morph targets (saves ~2.7-4 MB/model)
// - Keeps only used baseColor textures, resized to 512/256px WebP (EXT_texture_webp)
// - Converts UINT32 indices -> UINT16 (50% smaller)
// - Quantizes NORMAL -> INT8 normalized (KHR_mesh_quantization, 67% smaller)
// - Packs TEXCOORD_0 -> UINT16 normalized, JOINTS_0 -> UINT8, WEIGHTS_0 -> UINT8 normalized
// - Removes KHR_materials_unlit so characters naturally react to QUST-3D day/sunset/night lighting
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';

const rawDir = path.resolve('e:/ztest/QUST-3D/shared/models/raw/vroid');
const outDir = path.resolve('e:/ztest/QUST-3D/shared/models/optimized');
fs.mkdirSync(outDir, { recursive: true });

const MODELS = [
  { src: 'AvatarSample_A.vrm', out: 'student_girl_cardigan.glb' },
  { src: 'Sendagaya_Shino.vrm', out: 'student_girl_uniform.glb' },
  { src: 'HairSample_Male.vrm', out: 'student_boy_hoodie.glb' },
  { src: 'AvatarSample_C.vrm', out: 'student_boy_jacket.glb' }
];

const COMP_BYTES = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function pad4(buf) {
  const rem = buf.length % 4;
  return rem ? Buffer.concat([buf, Buffer.alloc(4 - rem)]) : buf;
}

function readAccessorRaw(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const compSize = COMP_BYTES[acc.componentType];
  const nComp = TYPE_COMPS[acc.type];
  const elemSize = compSize * nComp;
  const stride = bv.byteStride || elemSize;
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  if (stride === elemSize) {
    return Buffer.from(bin.subarray(start, start + acc.count * elemSize));
  }
  const out = Buffer.alloc(acc.count * elemSize);
  for (let i = 0; i < acc.count; i++) {
    bin.copy(out, i * elemSize, start + i * stride, start + i * stride + elemSize);
  }
  return out;
}

function packIndicesU16(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const raw = readAccessorRaw(gltf, bin, accIdx);
  if (acc.componentType !== 5125) return { buf: raw, componentType: acc.componentType };
  const u32 = new Uint32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  let maxV = 0;
  for (let i = 0; i < u32.length; i++) if (u32[i] > maxV) maxV = u32[i];
  if (maxV > 65534) return { buf: raw, componentType: 5125 };
  const u16 = new Uint16Array(u32.length);
  for (let i = 0; i < u32.length; i++) u16[i] = u32[i];
  return { buf: Buffer.from(u16.buffer), componentType: 5123 };
}

function packNormalI8(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const raw = readAccessorRaw(gltf, bin, accIdx);
  if (acc.componentType !== 5126) return { buf: raw, componentType: acc.componentType, normalized: !!acc.normalized, byteStride: undefined };
  const f32 = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const count = acc.count;
  // 4-byte aligned VEC3 of INT8 (stride=4) per glTF 2.0 KHR_mesh_quantization spec
  const i8 = new Int8Array(count * 4);
  for (let i = 0; i < count; i++) {
    let x = f32[i * 3], y = f32[i * 3 + 1], z = f32[i * 3 + 2];
    const len = Math.hypot(x, y, z) || 1;
    x /= len; y /= len; z /= len;
    i8[i * 4] = Math.max(-127, Math.min(127, Math.round(x * 127)));
    i8[i * 4 + 1] = Math.max(-127, Math.min(127, Math.round(y * 127)));
    i8[i * 4 + 2] = Math.max(-127, Math.min(127, Math.round(z * 127)));
    i8[i * 4 + 3] = 0;
  }
  return { buf: Buffer.from(i8.buffer), componentType: 5120, normalized: true, byteStride: 4 };
}

function packWeightU8(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const raw = readAccessorRaw(gltf, bin, accIdx);
  if (acc.componentType === 5121) return { buf: raw, componentType: 5121, normalized: true };
  const f32 = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const u8 = new Uint8Array(f32.length);
  for (let i = 0; i < f32.length; i += 4) {
    let sum = 0;
    const vals = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      vals[k] = Math.max(0, Math.min(255, Math.round(f32[i + k] * 255)));
      sum += vals[k];
    }
    if (sum > 0 && sum !== 255) {
      let maxK = 0;
      for (let k = 1; k < 4; k++) if (vals[k] > vals[maxK]) maxK = k;
      vals[maxK] = Math.max(0, Math.min(255, vals[maxK] + (255 - sum)));
    }
    for (let k = 0; k < 4; k++) u8[i + k] = vals[k];
  }
  return { buf: Buffer.from(u8.buffer), componentType: 5121, normalized: true };
}

function packJointsCompact(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const raw = readAccessorRaw(gltf, bin, accIdx);
  if (acc.componentType === 5121) return { buf: raw, componentType: 5121 };
  if (acc.componentType === 5123) {
    const u16 = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
    let maxV = 0;
    for (let i = 0; i < u16.length; i++) if (u16[i] > maxV) maxV = u16[i];
    if (maxV <= 255) {
      const u8 = new Uint8Array(u16.length);
      for (let i = 0; i < u16.length; i++) u8[i] = u16[i];
      return { buf: Buffer.from(u8.buffer), componentType: 5121 };
    }
  }
  return { buf: raw, componentType: acc.componentType };
}

function packUVU16(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx];
  const raw = readAccessorRaw(gltf, bin, accIdx);
  if (acc.componentType !== 5126) return { buf: raw, componentType: acc.componentType, normalized: !!acc.normalized };
  const f32 = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  for (let i = 0; i < f32.length; i++) {
    if (f32[i] < 0 || f32[i] > 1) return { buf: raw, componentType: 5126, normalized: false };
  }
  const u16 = new Uint16Array(f32.length);
  for (let i = 0; i < f32.length; i++) u16[i] = Math.round(f32[i] * 65535);
  return { buf: Buffer.from(u16.buffer), componentType: 5123, normalized: true };
}

async function optimizeVRM(srcPath, outPath) {
  const buf = fs.readFileSync(srcPath);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binChunkOffset = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binChunkOffset);
  const bin = buf.subarray(binChunkOffset + 8, binChunkOffset + 8 + binLen);

  const newBufChunks = [];
  let byteCursor = 0;
  const newBufferViews = [];
  const newAccessors = [];
  const accMap = new Map();

  function pushBufferView(data, target, byteStride) {
    const padded = pad4(data);
    const bvIdx = newBufferViews.length;
    const bv = { buffer: 0, byteOffset: byteCursor, byteLength: data.length };
    if (target) bv.target = target;
    if (byteStride) bv.byteStride = byteStride;
    newBufferViews.push(bv);
    newBufChunks.push(padded);
    byteCursor += padded.length;
    return bvIdx;
  }

  function copyAccessor(oldIdx, mode = 'raw', target = undefined) {
    const key = `${oldIdx}:${mode}`;
    if (accMap.has(key)) return accMap.get(key);
    const oldAcc = gltf.accessors[oldIdx];
    let data, componentType = oldAcc.componentType, normalized = !!oldAcc.normalized, byteStride;
    if (mode === 'weight') {
      ({ buf: data, componentType, normalized } = packWeightU8(gltf, bin, oldIdx));
    } else if (mode === 'joint') {
      ({ buf: data, componentType } = packJointsCompact(gltf, bin, oldIdx));
      normalized = false;
    } else if (mode === 'uv') {
      ({ buf: data, componentType, normalized } = packUVU16(gltf, bin, oldIdx));
    } else if (mode === 'normal') {
      ({ buf: data, componentType, normalized, byteStride } = packNormalI8(gltf, bin, oldIdx));
    } else if (mode === 'index') {
      ({ buf: data, componentType } = packIndicesU16(gltf, bin, oldIdx));
      normalized = false;
    } else {
      data = readAccessorRaw(gltf, bin, oldIdx);
    }
    const bvIdx = pushBufferView(data, target, byteStride);
    const acc = { bufferView: bvIdx, componentType, count: oldAcc.count, type: oldAcc.type };
    if (normalized) acc.normalized = true;
    if (mode === 'raw' && oldAcc.min) acc.min = oldAcc.min;
    if (mode === 'raw' && oldAcc.max) acc.max = oldAcc.max;
    const newIdx = newAccessors.length;
    newAccessors.push(acc);
    accMap.set(key, newIdx);
    return newIdx;
  }

  // 1. Collect used baseColor textures and compress to crisp WebP
  const usedImgMap = new Map();
  const newImages = [];
  const newTextures = [];
  const texMap = new Map();
  const newSamplers = gltf.samplers ? [...gltf.samplers] : [{ magFilter: 9729, minFilter: 9987 }];

  const newMaterials = [];
  for (const m of gltf.materials || []) {
    const pbr = m.pbrMetallicRoughness ? { ...m.pbrMetallicRoughness } : {};
    pbr.metallicFactor = 0;
    pbr.roughnessFactor = 0.92;
    delete pbr.metallicRoughnessTexture;

    if (pbr.baseColorTexture) {
      const oldTexIdx = pbr.baseColorTexture.index;
      if (!texMap.has(oldTexIdx)) {
        const oldTex = gltf.textures[oldTexIdx];
        const oldImgIdx = oldTex.source;
        if (!usedImgMap.has(oldImgIdx)) {
          const oldImg = gltf.images[oldImgIdx];
          const oldBv = gltf.bufferViews[oldImg.bufferView];
          const rawImg = bin.subarray(oldBv.byteOffset || 0, (oldBv.byteOffset || 0) + oldBv.byteLength);
          const isLargePart = /Body|Tops|Bottoms|Face_00_SKIN/i.test(m.name || '');
          const maxDim = isLargePart ? 512 : 256;
          const webp = await sharp(rawImg)
            .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: isLargePart ? 80 : 78, alphaQuality: 85 })
            .toBuffer();
          const bvIdx = pushBufferView(webp);
          usedImgMap.set(oldImgIdx, newImages.length);
          newImages.push({ bufferView: bvIdx, mimeType: 'image/webp', name: oldImg.name || `img_${oldImgIdx}` });
        }
        const newImgIdx = usedImgMap.get(oldImgIdx);
        texMap.set(oldTexIdx, newTextures.length);
        newTextures.push({
          sampler: oldTex.sampler ?? 0,
          extensions: { EXT_texture_webp: { source: newImgIdx } }
        });
      }
      pbr.baseColorTexture = { index: texMap.get(oldTexIdx) };
    }

    const mat = {
      name: m.name,
      pbrMetallicRoughness: pbr,
      doubleSided: !!m.doubleSided
    };
    if (m.alphaMode && m.alphaMode !== 'OPAQUE') {
      mat.alphaMode = m.alphaMode;
      if (m.alphaMode === 'MASK') mat.alphaCutoff = m.alphaCutoff ?? 0.5;
    }
    newMaterials.push(mat);
  }

  // 2. Rebuild meshes cleanly
  const newMeshes = [];
  for (const mesh of gltf.meshes || []) {
    const newPrims = [];
    for (const p of mesh.primitives || []) {
      const attrs = {};
      if (p.attributes.POSITION !== undefined) attrs.POSITION = copyAccessor(p.attributes.POSITION, 'raw', 34962);
      if (p.attributes.NORMAL !== undefined) attrs.NORMAL = copyAccessor(p.attributes.NORMAL, 'normal', 34962);
      if (p.attributes.TEXCOORD_0 !== undefined) attrs.TEXCOORD_0 = copyAccessor(p.attributes.TEXCOORD_0, 'uv', 34962);
      if (p.attributes.JOINTS_0 !== undefined) attrs.JOINTS_0 = copyAccessor(p.attributes.JOINTS_0, 'joint', 34962);
      if (p.attributes.WEIGHTS_0 !== undefined) attrs.WEIGHTS_0 = copyAccessor(p.attributes.WEIGHTS_0, 'weight', 34962);
      const prim = { attributes: attrs, material: p.material, mode: p.mode ?? 4 };
      if (p.indices !== undefined) prim.indices = copyAccessor(p.indices, 'index', 34963);
      newPrims.push(prim);
    }
    newMeshes.push({ name: mesh.name, primitives: newPrims });
  }

  // 3. Skins & nodes
  const newSkins = [];
  for (const sk of gltf.skins || []) {
    const nsk = { joints: sk.joints };
    if (sk.skeleton !== undefined) nsk.skeleton = sk.skeleton;
    if (sk.inverseBindMatrices !== undefined) nsk.inverseBindMatrices = copyAccessor(sk.inverseBindMatrices, 'raw');
    newSkins.push(nsk);
  }
  const newNodes = (gltf.nodes || []).map(n => {
    const nn = { ...n };
    delete nn.weights;
    return nn;
  });

  const outGltf = {
    asset: { version: '2.0', generator: 'QUST-3D VRoid Optimizer' },
    extensionsUsed: ['EXT_texture_webp', 'KHR_mesh_quantization'],
    extensionsRequired: ['EXT_texture_webp', 'KHR_mesh_quantization'],
    scene: gltf.scene ?? 0,
    scenes: gltf.scenes,
    nodes: newNodes,
    meshes: newMeshes,
    skins: newSkins,
    materials: newMaterials,
    textures: newTextures,
    images: newImages,
    samplers: newSamplers,
    accessors: newAccessors,
    bufferViews: newBufferViews,
    buffers: [{ byteLength: byteCursor }]
  };

  let jsonBuf = Buffer.from(JSON.stringify(outGltf), 'utf8');
  const jsonRem = jsonBuf.length % 4;
  if (jsonRem) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - jsonRem, 0x20)]);
  const binBuf = Buffer.concat(newBufChunks);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);
  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4);
  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binBuf.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4);

  const finalBuf = Buffer.concat([header, jsonHdr, jsonBuf, binHdr, binBuf]);
  fs.writeFileSync(outPath, finalBuf);
  const gz = zlib.gzipSync(finalBuf, { level: 9 });
  fs.writeFileSync(outPath + '.gz', gz);
  const rawKB = Math.round(buf.length / 1024);
  const outKB = Math.round(finalBuf.length / 1024);
  const gzKB = Math.round(gz.length / 1024);
  console.log(`${path.basename(srcPath)} (${rawKB} KB) -> ${path.basename(outPath)} (${outKB} KB raw / ${gzKB} KB gz) [${((1 - gzKB / rawKB) * 100).toFixed(1)}% smaller]`);
  return gzKB;
}

let totalGz = 0;
for (const m of MODELS) {
  totalGz += await optimizeVRM(path.join(rawDir, m.src), path.join(outDir, m.out));
}
console.log('TOTAL 4 models gzipped:', totalGz, 'KB');
