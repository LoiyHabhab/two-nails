// The picture: carved, gilded frame, painted canvas, glass, screw-eyes.
import * as THREE from 'three';
import { patch, NORMAL_RG } from './patch.js';
import { heightReader } from './textures.js';

export const FRAME = { w: 7, h: 5.6, band: 1.05, depth: 0.6, eyeX: 2.6, eyeY: 2.8 + 0.2, eyeZ: 0.3 };

// distance in from the outer edge, height off the wall
const PROFILE = [[0, 0], [0, 0.2], [0, 0.36], [0.03, 0.405], [0.085, 0.42], [0.15, 0.41], [0.185, 0.47], [0.215, 0.55], [0.25, 0.575],
  [0.29, 0.55], [0.36, 0.485], [0.46, 0.42], [0.58, 0.375], [0.70, 0.35], [0.78, 0.35], [0.81, 0.375], [0.86, 0.37], [0.92, 0.335], [0.97, 0.285], [1.0, 0.26], [1.03, 0.235], [1.05, 0.2], [1.05, 0.12]];

const PLAIN = {
  // slim mouldings leave room for a white mount
  oak: [[0, 0], [0, 0.3], [0, 0.55], [0.02, 0.575], [0.05, 0.58], [0.2, 0.58], [0.36, 0.58], [0.39, 0.575], [0.41, 0.55], [0.41, 0.4], [0.41, 0.2]],
  thin: [[0, 0], [0, 0.3], [0, 0.44], [0.012, 0.46], [0.03, 0.465], [0.1, 0.465], [0.17, 0.465], [0.185, 0.46], [0.2, 0.44], [0.2, 0.33], [0.2, 0.16]],
  steel: [[0, 0], [0, 0.3], [0, 0.58], [0.012, 0.6], [0.03, 0.605], [0.1, 0.605], [0.22, 0.605], [0.238, 0.6], [0.25, 0.58], [0.25, 0.4], [0.25, 0.18]],
  chunky: [[0, 0], [0, 0.18], [0.04, 0.36], [0.14, 0.52], [0.3, 0.62], [0.5, 0.65], [0.7, 0.62], [0.88, 0.5], [0.99, 0.32], [1.04, 0.2], [1.05, 0.1]],
};
function plainMaterial(kind) {
  if (kind === 'chunky') return new THREE.MeshPhysicalMaterial({ color: 0xf7f5f0, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const metal = kind !== 'oak';
  return patch(new THREE.MeshStandardMaterial({ color: { oak: 0xb98350, thin: 0xe0aa54, steel: 0x23262a }[kind], metalness: metal ? (kind === 'thin' ? 1 : 0.75) : 0, roughness: metal ? 0.34 : 0.55, side: THREE.DoubleSide }), {
    key: 'plain' + kind, vertexHead: 'varying vec2 vU; varying vec3 vO;', vertex: { begin_vertex: 'vU=uv; vO=position;' }, fragmentHead: 'varying vec2 vU; varying vec3 vO;',
    fragment: metal
      ? { roughnessmap_fragment: 'float br=vnoise(vec2(vU.x*4.,vU.y*260.)); roughnessFactor=clamp(roughnessFactor+(br-.5)*.22+(fbm(vO.xy*2.)-.5)*.2,.12,1.);' }
      : { color_fragment: 'float wv=fbm(vec2(vU.x*1.6,vU.y*7.)); float gr=vnoise(vec2(vU.x*7.+wv*2.,vU.y*46.+wv*16.)); float po=vnoise(vec2(vU.x*22.,vU.y*240.)); diffuseColor.rgb*=mix(vec3(.66,.58,.5),vec3(1.16,1.1,1.02),gr*.55+wv*.45)*(1.-.28*smoothstep(.66,.9,po));', roughnessmap_fragment: 'roughnessFactor+=(gr-.5)*.2;' },
  });
}
function profileAt(PROFILE) {
  const pts = PROFILE.map(([d, z]) => new THREE.Vector2(d, z));
  return new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)), false, 'centripetal');
}

function sides(height, detail, PROFILE_ = PROFILE) {
  const curve = profileAt(PROFILE_), NV = Math.round(46 * detail), pos = [], nor = [], uv = [], idx = [];
  const prof = [];
  for (let j = 0; j <= NV; j++) {
    const t = j / NV, p = curve.getPointAt(t), q = curve.getTangentAt(t);
    prof.push({ d: p.x, z: p.y, nd: -q.y, nz: q.x });
  }
  for (let s = 0; s < 4; s++) {
    const horizontal = s % 2 === 0, len = horizontal ? FRAME.w : FRAME.h, off = (horizontal ? FRAME.h : FRAME.w) / 2;
    const NU = Math.round(len * 34 * detail), base = pos.length / 3;
    const c = Math.cos((s * Math.PI) / 2), n = Math.sin((s * Math.PI) / 2);
    const put = (x, y, z, arr) => arr.push(x * c + y * n, -x * n + y * c, z);
    for (let i = 0; i <= NU; i++) for (const p of prof) {
      const x = (i / NU - 0.5) * (len - 2 * p.d), u = x / 2 + 0.5 + s * 0.5, front = p.nz > 0.05 || p.d > 0.01;
      const h = front ? height(u, p.d / 1.05) * 0.105 * Math.min(1, p.d * 30) : 0;
      put(x, off - p.d - p.nd * h * -1, p.z + p.nz * h, pos);
      put(0, -p.nd * -1, p.nz, nor);
      uv.push(u, 1 - p.d / 1.05);
    }
    const w = prof.length;
    for (let i = 0; i < NU; i++) for (let j = 0; j < w - 1; j++) {
      const a = base + i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** One leaf-and-shell cartouche: a relief patch cut to its own outline. */
function cartouche(height, size, detail) {
  const N = Math.round(84 * detail), pos = [], uv = [], idx = [], H = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = i / N, v = j / N, h = height(u * 0.999, v); H.push(h);
    pos.push(u * size, -v * size, 0.40 + h * 0.15 * size - 0.3 * (1 - Math.min(1, Math.max(0, (h - 0.03) / 0.09)))); uv.push(u, 1 - v);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    if (Math.max(H[a], H[b], H[c], H[d]) < 0.03) continue;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  return g;
}

function gilding(normalMap, ao, key, cream) {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.4, normalMap, normalScale: new THREE.Vector2(1, 1), side: THREE.DoubleSide }), {
    key, uniforms: { uAo: { value: ao } }, vertexHead: 'varying vec3 vO;', vertex: { begin_vertex: 'vO=position;' },
    fragmentHead: 'uniform sampler2D uAo; varying vec3 vO; float gAo; float gHi;',
    fragment: {
      '=normal_fragment_maps': NORMAL_RG + (key.startsWith('gildC') ? 'if(nmap.b<.10) discard;' : ''),
      lights_physical_fragment: `vec3 dnx=dFdx(normal), dny=dFdy(normal); // calm the sparkle where detail is finer than a pixel
        material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(.22,.55*(dot(dnx,dnx)+dot(dny,dny)))));`,
      color_fragment: /* glsl */`
        vec3 cv=texture2D(uAo,vNormalMapUv).rgb; gAo=cv.r; gHi=smoothstep(.52,.80,cv.g);
        float n=fbm(vO.xy*2.3+vO.z), n2=fbm(vO.xy*9.+3.), n3=vnoise(vO.xy*46.);
        vec3 gold=mix(vec3(.86,.55,.20),vec3(1.,.76,.38),clamp(n*1.1+.1+gHi*.45,0.,1.));
        float rub=smoothstep(.60,.80,n2*.75+gHi*.42+(n3-.5)*.16);          // red bole where the leaf has worn
        float grime=(1.-smoothstep(.42,.95,gAo))*(.65+.5*n);
        diffuseColor.rgb=mix(gold,vec3(.33,.085,.035),rub*.62);
        ${cream ? `float leaf=smoothstep(.35,.62,gHi+(n2-.5)*.7); diffuseColor.rgb=mix(vec3(.84,.79,.69)*(.86+.2*n),gold,leaf); rub=0.;
        grime*=.55; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.20,.12),clamp(grime,0.,.8));` : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.028,.015),clamp(grime,0.,.93));'}`,
      roughnessmap_fragment: 'roughnessFactor=clamp(mix(.50,.25,gHi)+(n2-.5)*.30+grime*.4+rub*.20,.16,1.);',
      metalnessmap_fragment: cream ? 'metalnessFactor=leaf*(1.-grime);' : 'metalnessFactor=clamp(1.-rub*.62-grime*.85,0.,1.);',
      aomap_fragment: 'float occ=mix(.18,1.,smoothstep(.25,1.,gAo)); reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ; reflectedLight.directSpecular*=mix(.5,1.,gAo);',
    },
  });
}

export function buildPicture(tex, { detail = 1, brass, painting = tex.painting, uv = null, glass = true, frame = 'gilt' } = {}) {
  const g = new THREE.Group(), { w, h, band } = FRAME;
  const cache = ((buildPicture.cache ??= {})[frame] ??= {}), plain = PLAIN[frame];
  if (!cache.sides) {
    cache.sides = plain ? sides(() => 0, detail * 0.7, plain) : sides(heightReader(tex.carving), detail);
    if (plain) cache.gild = plainMaterial(frame);
    else { const cream = frame === 'cream'; cache.corner = cartouche(heightReader(tex.corner, 256, 256), 2.15, detail); cache.gild = gilding(tex.carving, tex.carvingAo, 'gild' + frame, cream); cache.gildC = gilding(tex.corner, tex.cornerAo, 'gildC' + frame, cream); }
  }
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m; };
  add(cache.sides, cache.gild);
  if (!plain) for (let i = 0; i < 4; i++) {
    const m = add(cache.corner, cache.gildC), sx = i % 3 === 0 ? 1 : -1, sy = i < 2 ? 1 : -1;
    // mirrored copies keep the shell pointing outwards in every corner
    m.scale.set(sx, sy, 1); m.position.set(-sx * (w / 2 + 0.17), sy * (h / 2 + 0.17), 0);
  }
  if (!plain) for (const s of [1, -1]) {
    const m = add(cache.corner, cache.gildC), k = 0.62; m.scale.setScalar(k); m.rotation.z = s > 0 ? -Math.PI / 4 : (3 * Math.PI) / 4;
    m.position.set(0, s * (h / 2 + 0.42), 0.12);
  }
  if (plain && frame !== 'chunky') { // cut mount with a bevelled window
    const ow = w / 2 - 0.1, oh = h / 2 - 0.1, sw = w / 2 - band, sh = h / 2 - band, card = new THREE.Shape([[-ow, -oh], [ow, -oh], [ow, oh], [-ow, oh]].map((p) => new THREE.Vector2(...p)));
    card.holes.push(new THREE.Path([[-sw, -sh], [-sw, sh], [sw, sh], [sw, -sh]].map((p) => new THREE.Vector2(...p))));
    const m = add(new THREE.ExtrudeGeometry(card, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.95 })); m.position.z = 0.15;
  }
  const iw = w - band * 2 + 0.06, ih = h - band * 2 + 0.06;
  const cg = new THREE.PlaneGeometry(iw, ih);
  if (uv) { const a = cg.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * uv[2], uv[1] + a.getY(i) * uv[3]); }
  const canvas = add(cg, patch(new THREE.MeshStandardMaterial({ map: painting, normalMap: tex.paintingN, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.42 }), {
    key: 'canvas', uniforms: { uHalf: { value: new THREE.Vector2(iw / 2, ih / 2) } },
    vertexHead: 'varying vec2 vP;', vertex: { begin_vertex: 'vP=position.xy;' }, fragmentHead: 'varying vec2 vP; uniform vec2 uHalf;',
    fragment: {
      '=normal_fragment_maps': NORMAL_RG,
      roughnessmap_fragment: 'roughnessFactor=mix(.30,.62,nmapB());',
      aomap_fragment: 'vec2 ed=uHalf-abs(vP); float eo=.35+.65*smoothstep(0.,.5,min(ed.x,ed.y)); reflectedLight.indirectDiffuse*=eo; reflectedLight.indirectSpecular*=eo;',
    },
  }), false);
  const om = canvas.material.onBeforeCompile;
  canvas.material.onBeforeCompile = (sh) => { om(sh); sh.fragmentShader = sh.fragmentShader.replace('nmapB()', 'texture2D(normalMap,vNormalMapUv).b'); };
  canvas.position.z = 0.13;
  const back = add(new THREE.BoxGeometry(w - 0.1, h - 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x3a2413, roughness: 0.9 })); back.position.z = 0.06;

  let glassMesh = null;
  if (glass) {
    const mat = patch(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.0 }), {
      key: 'glass', uniforms: { uCrack: { value: tex.crack }, uBreak: (g.userData.crack = { value: 0 }) },
      vertexHead: 'varying vec2 vG;', vertex: { begin_vertex: 'vG=uv;' }, fragmentHead: 'varying vec2 vG; uniform sampler2D uCrack; uniform float uBreak;',
      fragment: {
        normal_fragment_maps: `vec3 ck=texture2D(uCrack,vG).rgb; float rr=length((vG-vec2(.17,.20))*vec2(1.4,1.)); float on=uBreak*step(rr,uBreak*1.9);
          normal=normalize(normal+vec3((ck.rg-.5)*.30,0.)*on);`,
        opaque_fragment: 'gl_FragColor.rgb+=vec3(.80,.92,.90)*(ck.b*1.5+smoothstep(.12,.0,rr)*.10)*on;',
      },
    });
    glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), mat); glassMesh.position.z = 0.215; glassMesh.renderOrder = 2; g.add(glassMesh);
  }
  // brass screw-eyes for the string
  if (brass) for (const s of [-1, 1]) {
    const ring = add(new THREE.TorusGeometry(0.15, 0.042, 14, 36), brass); ring.position.set(s * FRAME.eyeX, FRAME.eyeY, FRAME.eyeZ); ring.rotation.y = 0.35 * s;
    const stem = add(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 14), brass); stem.position.set(s * FRAME.eyeX, FRAME.eyeY - 0.2, FRAME.eyeZ);
    const seat = add(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 20), brass); seat.position.set(s * FRAME.eyeX, FRAME.h / 2 + 0.01, FRAME.eyeZ);
  }
  g.userData.glass = glassMesh; g.userData.canvas = canvas;
  return g;
}
