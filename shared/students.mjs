// Shared VRoid anime campus student loader, material tuner & procedural walk/run rig for QUST-3D.
// Works identically in offline single-file HTML (file://) and online HTTP server with strict CSP.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { studentFiles } from './student-files.mjs';

const TAU = Math.PI * 2;

// Ground offset, natural target scale, tintable cloth pattern & campus color palettes per model.
const MODEL_SPECS = [
  {
    key: 'girl_cardigan',
    yOffset: 0.055,
    baseScale: 1.03,
    tintRegex: /Tops_01_CLOTH/i,
    palettes: ['#ffffff', '#f5dfe4', '#dfedf5', '#e8efd9', '#efe0cc'],
    runnerOk: true
  },
  {
    key: 'girl_uniform',
    yOffset: 0.0,
    baseScale: 1.01,
    tintRegex: /AccessoryNeck_01_CLOTH/i,
    palettes: ['#ffffff', '#e07a7a', '#7aa4d8', '#d8b46a'],
    runnerOk: false
  },
  {
    key: 'boy_hoodie',
    yOffset: 0.0,
    baseScale: 0.98,
    tintRegex: /Tops_01_CLOTH/i,
    palettes: ['#f4f5f7', '#5d7e9e', '#63806c', '#cfc1ad', '#505660', '#a4655c'],
    runnerOk: true
  },
  {
    key: 'boy_jacket',
    yOffset: 0.0,
    baseScale: 1.0,
    tintRegex: /Tops_01_CLOTH/i,
    palettes: ['#ffffff', '#dbe4ee', '#e8dfd4', '#d8e6dc'],
    runnerOk: true
  }
];

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gunzipBytes(bytes) {
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return await new Response(stream).arrayBuffer();
}

function tuneMaterials(root, castShadow) {
  const animeMaterials = [];
  root.traverse(obj => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.castShadow = castShadow;
    obj.receiveShadow = true;
    obj.layers.set(1);

    const convert = mat => {
      if (!mat) return mat;
      const name = mat.name || '';
      const isOverlay = /Eyeline|Eyelash|EyeHighlight|FaceBrow|EyeExtra/i.test(name);
      const isAlphaBlend = mat.transparent || isOverlay;
      const lm = new T.MeshLambertMaterial({
        name,
        color: mat.color ? mat.color.clone() : new T.Color(0xffffff),
        map: mat.map || null,
        side: mat.side ?? T.FrontSide,
        transparent: isAlphaBlend,
        alphaTest: isAlphaBlend ? 0 : (mat.alphaTest > 0 ? mat.alphaTest : 0),
        depthWrite: !isAlphaBlend,
        emissive: new T.Color('#1d1e22'),
        emissiveMap: mat.map || null,
        emissiveIntensity: 0.2
      });
      if (lm.map) lm.map.colorSpace = T.SRGBColorSpace;
      if (isOverlay) obj.renderOrder = 1;
      animeMaterials.push(lm);
      return lm;
    };

    if (Array.isArray(obj.material)) obj.material = obj.material.map(convert);
    else obj.material = convert(obj.material);
  });
  return animeMaterials;
}

function bindBones(root) {
  const byName = new Map();
  const skirtFrontL = [], skirtFrontR = [], skirtBackL = [], skirtBackR = [];
  const skirtSideL = [], skirtSideR = [];
  const fingersL = [], fingersR = [], thumbsL = [], thumbsR = [];
  root.traverse(o => {
    if (!o.name) return;
    byName.set(o.name, o);
    if (/_end$/i.test(o.name)) return;
    if (/SkirtFront/i.test(o.name)) {
      if (/_L_/i.test(o.name)) skirtFrontL.push(o);
      else if (/_R_/i.test(o.name)) skirtFrontR.push(o);
    } else if (/SkirtBack/i.test(o.name)) {
      if (/_L_/i.test(o.name)) skirtBackL.push(o);
      else if (/_R_/i.test(o.name)) skirtBackR.push(o);
    } else if (/SkirtSide/i.test(o.name)) {
      if (/_L_/i.test(o.name)) skirtSideL.push(o);
      else if (/_R_/i.test(o.name)) skirtSideR.push(o);
    } else if (/J_Bip_L_(Index|Middle|Ring|Little)[123]$/i.test(o.name)) {
      fingersL.push(o);
    } else if (/J_Bip_R_(Index|Middle|Ring|Little)[123]$/i.test(o.name)) {
      fingersR.push(o);
    } else if (/J_Bip_L_Thumb[123]$/i.test(o.name)) {
      thumbsL.push(o);
    } else if (/J_Bip_R_Thumb[123]$/i.test(o.name)) {
      thumbsR.push(o);
    }
  });
  const get = n => byName.get(n) || null;
  const hips = get('J_Bip_C_Hips');
  const armL = get('J_Bip_L_UpperArm');
  const armR = get('J_Bip_R_UpperArm');
  if (armL) armL.rotation.order = 'XYZ';
  if (armR) armR.rotation.order = 'XYZ';
  const shL = get('J_Bip_L_Shoulder');
  const shR = get('J_Bip_R_Shoulder');
  if (shL) shL.rotation.order = 'XYZ';
  if (shR) shR.rotation.order = 'XYZ';

  return {
    hips,
    baseHipY: hips ? hips.position.y : 0.92,
    spine: get('J_Bip_C_Spine'),
    chest: get('J_Bip_C_Chest'),
    upperChest: get('J_Bip_C_UpperChest'),
    neck: get('J_Bip_C_Neck'),
    head: get('J_Bip_C_Head'),
    shL, shR, armL, armR,
    foreL: get('J_Bip_L_LowerArm'),
    foreR: get('J_Bip_R_LowerArm'),
    handL: get('J_Bip_L_Hand'),
    handR: get('J_Bip_R_Hand'),
    thighL: get('J_Bip_L_UpperLeg'),
    thighR: get('J_Bip_R_UpperLeg'),
    shinL: get('J_Bip_L_LowerLeg'),
    shinR: get('J_Bip_R_LowerLeg'),
    footL: get('J_Bip_L_Foot'),
    footR: get('J_Bip_R_Foot'),
    toeL: get('J_Bip_L_ToeBase'),
    toeR: get('J_Bip_R_ToeBase'),
    skirtFrontL, skirtFrontR, skirtBackL, skirtBackR, skirtSideL, skirtSideR,
    fingersL, fingersR, thumbsL, thumbsR
  };
}

function applyHandPose(b, runner) {
  // Curl fingers naturally toward palm (-Y in T-pose): L uses +Z, R uses -Z.
  const curl = runner ? 0.95 : 0.3;
  for (const f of b.fingersL) f.rotation.z = curl;
  for (const f of b.fingersR) f.rotation.z = -curl;
  for (const th of b.thumbsL) { th.rotation.y = runner ? -0.42 : -0.18; th.rotation.z = runner ? 0.35 : 0.14; }
  for (const th of b.thumbsR) { th.rotation.y = runner ? 0.42 : 0.18; th.rotation.z = runner ? -0.35 : -0.14; }
}

// VRM 0.x rest axes: character faces -Z, Left is -X, Right is +X, Up is +Y, rest rotations = identity.
// Wrapper rotates model by PI around Y so character faces +Z in world space.
function poseStudent(b, t, runner) {
  const ph = t * TAU;
  const s = Math.sin(ph), c = Math.cos(ph);
  const s2 = Math.cos(ph * 2);

  // Pelvis vertical bounce, yaw counter-rotation and subtle hip sway
  if (b.hips) {
    b.hips.position.y = b.baseHipY + (runner ? (-0.042 - 0.042 * s2) : (-0.012 - 0.015 * s2));
    b.hips.rotation.y = (runner ? 0.11 : 0.065) * s;
    b.hips.rotation.z = (runner ? 0.032 : 0.022) * c;
    b.hips.rotation.x = runner ? -0.05 : -0.01;
  }

  // Upper body forward lean & counter-twist (note: -X tilts +Y spine forward toward -Z)
  const lean = runner ? -0.075 : -0.02;
  const counterTwist = (runner ? -0.095 : -0.055) * s;
  if (b.spine) {
    b.spine.rotation.x = lean;
    b.spine.rotation.y = counterTwist * 0.55;
  }
  if (b.chest) {
    b.chest.rotation.x = lean * 0.7;
    b.chest.rotation.y = counterTwist * 0.45;
  }
  if (b.upperChest) {
    b.upperChest.rotation.x = lean * 0.35;
  }
  // Keep head level looking ahead
  if (b.neck) b.neck.rotation.x = runner ? 0.07 : 0.018;
  if (b.head) {
    b.head.rotation.x = runner ? 0.06 : 0.012;
    b.head.rotation.y = (runner ? 0.03 : 0.02) * s;
  }

  // Legs: +X swings leg forward toward -Z, -X bends knee backward toward +Z
  let thighLx = 0, thighRx = 0;
  for (const side of [-1, 1]) {
    const p = ph + (side > 0 ? Math.PI : 0);
    const sp = Math.sin(p), cp = Math.cos(p);
    const thigh = side < 0 ? b.thighL : b.thighR;
    const shin = side < 0 ? b.shinL : b.shinR;
    const foot = side < 0 ? b.footL : b.footR;
    const toe = side < 0 ? b.toeL : b.toeR;

    let tx, kx, fx, toex;
    if (runner) {
      tx = 0.74 * sp + 0.14;
      const sw = Math.max(0, Math.cos(p - 0.3));
      const ld = Math.max(0, Math.sin(p - 0.35)) * 0.32;
      kx = -(0.14 + 1.42 * Math.pow(sw, 1.2) + ld);
      fx = 0.14 * Math.sin(p + 0.5) - 0.34 * Math.max(0, -sp);
      toex = 0.28 * Math.max(0, -Math.sin(p - 0.25));
    } else {
      tx = 0.38 * sp + 0.04;
      const sw = Math.max(0, Math.cos(p - 0.36));
      const ld = Math.max(0, Math.sin(p - 0.42)) * 0.14;
      kx = -(0.05 + 0.74 * Math.pow(sw, 1.35) + ld);
      fx = 0.13 * Math.sin(p + 0.6) - 0.2 * Math.max(0, -sp);
      toex = 0.22 * Math.max(0, -Math.sin(p - 0.25));
    }
    if (side < 0) thighLx = tx; else thighRx = tx;

    if (thigh) {
      thigh.rotation.x = tx;
      thigh.rotation.z = -side * 0.018;
    }
    if (shin) shin.rotation.x = kx;
    if (foot) foot.rotation.x = fx;
    if (toe) toe.rotation.x = toex;
  }

  // Skirt / coat hem clearance driven by thigh swing
  for (const o of b.skirtFrontL) o.rotation.x = Math.max(0, thighLx) * 0.8 + 0.06;
  for (const o of b.skirtFrontR) o.rotation.x = Math.max(0, thighRx) * 0.8 + 0.06;
  for (const o of b.skirtBackL) o.rotation.x = Math.min(0, thighLx) * 0.65 - 0.05;
  for (const o of b.skirtBackR) o.rotation.x = Math.min(0, thighRx) * 0.65 - 0.05;
  for (const o of b.skirtSideL) o.rotation.z = 0.08 + 0.04 * Math.abs(thighLx);
  for (const o of b.skirtSideR) o.rotation.z = -0.08 - 0.04 * Math.abs(thighRx);

  // Arms: opposite phase to legs. Order 'XYZ' applies Rz first (lowering from T-pose), then Rx (swing).
  for (const side of [-1, 1]) {
    const pArm = ph + (side < 0 ? Math.PI : 0);
    const sp = Math.sin(pArm);
    const sh = side < 0 ? b.shL : b.shR;
    const arm = side < 0 ? b.armL : b.armR;
    const fore = side < 0 ? b.foreL : b.foreR;
    const hand = side < 0 ? b.handL : b.handR;

    if (sh) {
      sh.rotation.z = -side * (runner ? 0.06 : 0.085);
      sh.rotation.y = side * sp * (runner ? 0.06 : 0.03);
    }
    if (arm) {
      const drop = runner ? 1.2 : 1.36;
      arm.rotation.z = -side * drop;
      arm.rotation.x = runner ? (0.76 * sp + 0.16) : (0.32 * sp + 0.03);
      arm.rotation.y = side * (runner ? 0.12 : 0.04);
    }
    if (fore) {
      const bend = runner ? (1.36 + 0.22 * sp) : (0.22 + 0.16 * Math.max(0, sp));
      fore.rotation.y = side * bend;
      fore.rotation.x = runner ? 0.28 : 0.12;
    }
    if (hand) {
      hand.rotation.z = -side * (runner ? 0.08 : 0.05);
    }
  }
}

// Distant people and pending / unavailable rigs share one animated instanced mesh.
function createDistantPeople(scene, capacity) {
  const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial(), capacity * 7);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count = 0;
  scene.add(mesh);
  const body = new T.Object3D(), part = new T.Object3D(), matrix = new T.Matrix4(), color = new T.Color();
  const shirts = [0x9c5653, 0xe1d2b9, 0x486a83, 0x739382, 0xdddfea];
  function draw(x, y, z, w, h, d, tilt, tint) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.x = tilt;
    part.updateMatrix();
    mesh.setMatrixAt(mesh.count, matrix.multiplyMatrices(body.matrix, part.matrix));
    mesh.setColorAt(mesh.count++, color.setHex(tint));
  }
  function person(index, x, y, z, yaw, phase, runner) {
    const swing = Math.sin(phase * TAU) * (runner ? .72 : .39);
    const hip = .83 + .06 * Math.abs(Math.sin(phase * TAU));
    const shirt = shirts[index % shirts.length];
    body.position.set(x, y, z);
    body.rotation.y = yaw;
    body.updateMatrix();
    draw(0, hip + .31, 0, .235, .395, .15, runner ? .16 : 0, shirt);
    draw(0, hip + .8, .03, .119, .16, .12, 0, 0xe0b196);
    draw(0, hip + .865, -.005, .128, .116, .13, 0, 0x33292a);
    for (const side of [-1, 1]) {
      const angle = side * swing;
      draw(.094 * side, hip - .4 * Math.cos(angle), -.4 * Math.sin(angle), .088, .45, .093, angle, 0x303b50);
      draw(.238 * side, hip + .26, .29 * Math.sin(angle), .068, .33, .07, -angle, shirt);
    }
  }
  return {mesh, person};
}

export function createStudentSystem({ scene, capacity, small, software, skyU, onReady }) {
  const rootGroup = new T.Group();
  rootGroup.name = 'anime_students';
  scene.add(rootGroup);

  const distant = createDistantPeople(scene, capacity);
  const templates = new Array(studentFiles.length).fill(null);
  const instances = new Map(); // walkerIndex -> { wrapper, bones, mats, heightScale, modelIdx }
  let lastNight = -1;
  let loader;
  const pending = new Set(), retryAt = new Map(), wanted = new Map();
  const castShadow = !small && !software;

  async function load(idx) {
    pending.add(idx);
    const file = studentFiles[idx];
    try {
      const data = document.getElementById(file);
      let bytes;
      if (data) {
        if (typeof DecompressionStream !== 'function') {
          retryAt.set(idx, Infinity);
          return;
        }
        bytes = await gunzipBytes(b64ToBytes(data.textContent));
      } else {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        try {
          const res = await fetch('/shared/models/optimized/' + file, {signal: controller.signal});
          if (!res.ok) throw Error('HTTP ' + res.status);
          bytes = await res.arrayBuffer();
        } finally {
          clearTimeout(timer);
        }
      }
      loader ||= new GLTFLoader();
      const gltf = await loader.parseAsync(bytes, '');
      tuneMaterials(gltf.scene, castShadow);
      templates[idx] = gltf.scene;
      lastNight = -1;
      data?.remove();
      performance.mark('qust:student-ready:' + file);
      onReady();
    } catch (err) {
      retryAt.set(idx, performance.now() + 30000);
      console.warn('Student model decode failed', file, err);
    } finally {
      pending.delete(idx);
    }
  }

  const runnerIndices = MODEL_SPECS.map((s, i) => s.runnerOk ? i : -1).filter(i => i >= 0);

  function pickModelIdx(walkerIdx, isRunner) {
    if (isRunner) return runnerIndices[walkerIdx % runnerIndices.length];
    return walkerIdx % MODEL_SPECS.length;
  }

  function getOrCreate(walkerIdx, isRunner) {
    const existing = instances.get(walkerIdx);
    if (existing) return existing;
    const mIdx = pickModelIdx(walkerIdx, isRunner);
    const tpl = templates[mIdx];
    if (!tpl) return null;

    const spec = MODEL_SPECS[mIdx];
    const cloned = cloneSkinned(tpl);
    const tintedMats = [];
    const paletteHex = spec.palettes[(walkerIdx * 3 + mIdx) % spec.palettes.length];
    const tintColor = new T.Color(paletteHex);

    cloned.traverse(obj => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false;
      obj.layers.set(1);
      const fixMat = mat => {
        if (!mat) return mat;
        if (spec.tintRegex && spec.tintRegex.test(mat.name || '') && paletteHex !== '#ffffff') {
          const copy = mat.clone();
          copy.color.copy(tintColor);
          tintedMats.push(copy);
          return copy;
        }
        tintedMats.push(mat);
        return mat;
      };
      if (Array.isArray(obj.material)) obj.material = obj.material.map(fixMat);
      else obj.material = fixMat(obj.material);
    });

    const wrapper = new T.Group();
    wrapper.layers.set(1);
    const heightScale = spec.baseScale * (0.97 + 0.06 * (0.5 + 0.5 * Math.sin(walkerIdx * 161.1)));
    cloned.rotation.y = Math.PI; // VRM -Z forward -> world +Z forward
    cloned.position.y = spec.yOffset;
    wrapper.scale.setScalar(heightScale);
    wrapper.add(cloned);
    wrapper.visible = false;
    rootGroup.add(wrapper);

    const bones = bindBones(cloned);
    applyHandPose(bones, isRunner);
    const entry = { wrapper, bones, mats: tintedMats, modelIdx: mIdx };
    instances.set(walkerIdx, entry);
    return entry;
  }

  function beginFrame() {
    wanted.clear();
    distant.mesh.count = 0;
    for (const entry of instances.values()) entry.wrapper.visible = false;
    // Gently dim anime emissive lift at night so characters blend naturally into campus night lighting
    const nightVal = skyU?.night?.value ?? 0;
    if (Math.abs(nightVal - lastNight) > 0.02) {
      lastNight = nightVal;
      const emInt = 0.2 * (1 - 0.78 * nightVal);
      for (const tpl of templates) {
        if (!tpl) continue;
        tpl.traverse(o => {
          if (!o.isMesh) return;
          const arr = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of arr) if (m && m.emissiveIntensity !== undefined) m.emissiveIntensity = emInt;
        });
      }
      for (const entry of instances.values()) {
        for (const m of entry.mats) if (m && m.emissiveIntensity !== undefined) m.emissiveIntensity = emInt;
      }
    }
  }

  function updateWalker(walkerIdx, x, y, z, yaw, phase, runner, distanceSq) {
    const idx = pickModelIdx(walkerIdx, runner);
    const radius = (small ? 60 : 85) + (instances.get(walkerIdx)?.wrapper.parent ? 8 : 0);
    if (distanceSq > radius * radius || !templates[idx]) {
      if (distanceSq <= radius * radius && !pending.has(idx) && !templates[idx]) {
        wanted.set(idx, Math.min(distanceSq, wanted.get(idx) ?? Infinity));
      }
      distant.person(walkerIdx, x, y, z, yaw, phase, runner);
      return;
    }
    const entry = getOrCreate(walkerIdx, runner);
    if (!entry.wrapper.parent) rootGroup.add(entry.wrapper);
    entry.wrapper.visible = true;
    entry.wrapper.position.set(x, y, z);
    entry.wrapper.rotation.set(0, yaw, 0);
    poseStudent(entry.bones, phase, runner);
  }

  function endFrame(canLoad) {
    // Detached skeletons skip Three.js's per-frame matrix traversal.
    for (const {wrapper} of instances.values()) if (!wrapper.visible && wrapper.parent) wrapper.removeFromParent();
    const mesh = distant.mesh;
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    if (!canLoad || !wanted.size) return;
    for (const [idx] of [...wanted].sort((a,b) => a[1] - b[1])) {
      if (pending.size >= (small ? 1 : 2)) break;
      if (performance.now() >= (retryAt.get(idx) ?? 0)) load(idx);
    }
  }

  return {beginFrame, updateWalker, endFrame};
}
