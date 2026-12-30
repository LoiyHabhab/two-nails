import * as THREE from 'three';
import { installSoftShadows } from './patch.js';
import { loadTextures, loadPainting } from './textures.js';
import { buildEnvironment, buildRoom, buildDust, windowLight, FLOOR_Y } from './room.js';
import { buildPicture, FRAME } from './picture.js';
import { brassMaterial, buildNail, buildRose, HEAD_Z } from './nails.js';
import { THEMES } from './themes.js';
import { Rope } from './rope.js';
import { Post } from './post.js';

export const TIERS = {
  low: { dpr: 1.25, samples: 2, shadow: 1024, blockers: 5, taps: 7, detail: 0.6, hairs: 0, dust: 40, dof: false, rope: 440, sides: 15 },
  mid: { dpr: 1.75, samples: 4, shadow: 1536, blockers: 6, taps: 9, detail: 0.8, hairs: 1500, dust: 90, dof: false, rope: 640, sides: 21 },
  high: { dpr: 2, samples: 4, shadow: 2048, blockers: 10, taps: 16, detail: 1, hairs: 3000, dust: 170, dof: false, rope: 860, sides: 27 },
};

export class Stage {
  constructor(canvas, tier) {
    this.tier = tier; const q = this.q = TIERS[tier];
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x050706);
    this.camera = new THREE.PerspectiveCamera(24, 1, 6, 90);
    this.view = { x: 0, y: 3.4, d: 30 }; this.goal = { ...this.view };
    this.zoom = { k: 1, x: 0, y: 0 }; this.lens = { ...this.zoom };   // a closer look: k times larger, from this corner of the full view
    this.shake = 0; this.tilt = { x: 0, y: 0 }; this.time = 0; this.scale = 1;
    this.nailUniform = { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -99, 0)) };
    this.nails = new Map();
  }
  async load(progress, themeId = 'manor') {
    const { q, scene, renderer } = this;
    const near = 14, far = 58, fov = 58;
    installSoftShadows({ blockers: q.blockers, taps: q.taps, near, far, size: 0.062 });
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.tex = await loadTextures(this.aniso, progress, THEMES[themeId].painting);
    scene.environment = buildEnvironment(renderer);
    const sun = this.sun = new THREE.SpotLight(0xffffff, 1, 0, THREE.MathUtils.degToRad(fov / 2), 0.85, 2);
    sun.position.set(-17, 17, 24); sun.target.position.set(0.3, -3.6, 0); sun.castShadow = true;
    sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.camera.near = near; sun.shadow.camera.far = far; sun.shadow.bias = 0; sun.shadow.normalBias = 0.035; sun.shadow.focus = 1; scene.add(sun, sun.target);
    this.fill = new THREE.DirectionalLight(0xc3d0e0, 0.3); this.fill.position.set(10, 20, 14); scene.add(this.fill);
    this.low = new THREE.PointLight(0xffd2a0, 260, 22, 2); this.low.position.set(-5, FLOOR_Y + 5.9, 9); scene.add(this.low);
    this.#halos(); this.#shards(); this.dust = buildDust(q.dust); scene.add(this.dust);
    this.hung = THEMES[themeId].painting; this.wanted = null; this.#dress(themeId);
    this.post = new Post(renderer, { samples: q.samples, dof: q.dof }); this.post.mOut.uniforms.expo.value = this.theme.expo;
    this.resize();
  }
  /** Another picture for the frame; null means the room's own. */
  async setPainting(name) {
    this.wanted = name; const file = name ?? this.theme.painting; if (this.hung === file) return;
    const t = await loadPainting(file, this.aniso).catch(() => null); if (!t || (this.wanted ?? this.theme.painting) !== file) return;
    const old = this.tex.painting; this.tex.painting = t; this.picture.userData.canvas.material.map = t; this.hung = file; old.dispose();
  }
  /** Swap the whole room for another design, keeping the game where it is. */
  async setTheme(id) {
    const wasReady = this.tex.painting, file = this.wanted ?? THEMES[id].painting, p = await loadPainting(file, this.aniso); this.hung = file; this.tex.painting = p; wasReady.dispose();
    const crack = this.picture.userData.crack.value, pos = this.picture.position.clone(), q = this.picture.quaternion.clone(), points = this.lastRope;
    for (const o of [this.room, this.picture, this.rope.group, this.tie, this.cap, this.pegs]) this.scene.remove(o);
    this.#dress(id);
    for (const n of this.nails.values()) { // new nails for the new room, each exactly where the old one was: in the wall, on its way out, or gone
      const mesh = buildNail(n.id, this.brass, this.theme.nail), rose = buildRose(this.brass); mesh.position.copy(n.mesh.position); mesh.quaternion.copy(n.mesh.quaternion); mesh.scale.copy(n.mesh.scale); mesh.visible = n.mesh.visible; rose.position.copy(n.rose.position);
      this.scene.remove(n.mesh, n.rose); this.scene.add(mesh, rose); n.mesh = mesh; n.rose = rose;
    }
    this.picture.position.copy(pos); this.picture.quaternion.copy(q); this.picture.userData.crack.value = crack; if (points) { this.rope.set(points[0], points[1]); this.setTie(points[0], points[1]); }
  }
  #dress(id) {
    const t = this.theme = THEMES[id], { q, scene } = this; this.themeId = id;
    const brass = this.brass = brassMaterial(t.brass);
    scene.environmentIntensity = t.env; this.sun.color.set(t.sun[0]); this.sun.intensity = t.sun[1]; this.sun.map?.dispose(); this.sun.map = windowLight(q.shadow > 1024 ? 1024 : 512, t.gobo);
    this.fill.intensity = t.fill; this.low.intensity = t.low; if (this.post) this.post.mOut.uniforms.expo.value = t.expo;
    this.room = buildRoom(this.tex, { brass, detail: q.detail, nailUniform: this.nailUniform, wide: this.tier !== 'low', theme: t }); scene.add(this.room);
    this.picture = buildPicture(this.tex, { detail: q.detail, brass, frame: t.frame }); this.picture.position.z = 0.02; scene.add(this.picture);
    this.rope = new Rope({ samples: q.rope, sides: q.sides, hairs: t.nail === 'peg' ? 0 : q.hairs, colors: t.rope, shade: t.shade, skip: 0.36, glow: t.glow }); scene.add(this.rope.group);
    this.rope.uniforms.uShade.value = this.shaded ? 1 : 0; this.#endCap(brass); this.#tie(t); this.#pegs(t);
    this.bead.material.uniforms.c.value.copy(this.rope.uniforms.uHot.value); const c = new THREE.Color(t.ui.gold); for (const h of [this.halo, this.ringGlow]) h.material.uniforms.c.value.copy(c);
  }
  /** How the string is made fast to the picture: a loop through the ring, bound with twine. */
  #tie(t) {
    const g = this.tie = new THREE.Group(), R = 0.135, pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI / 2 + (i / 40) * Math.PI * 2; pts.push(0, 0.16 + Math.sin(a) * R * 1.15, Math.cos(a) * R); }
    const loop = this.loop = new Rope({ samples: 72, sides: 12, radius: 0.066, bend: 0.06, colors: t.rope, shade: [t.shade[0], t.shade[0], t.shade[0]] }); loop.uniforms.uShade.value = this.shaded ? 1 : 0; loop.set(new Float32Array(pts), 41); g.add(loop.group);
    const turns = 6, prof = [[0.05, 0.27]]; for (let i = 0; i <= turns * 6; i++) { const f = i / (turns * 6); prof.push([0.118 + 0.014 * Math.abs(Math.sin(f * turns * Math.PI)), 0.28 + f * 0.2]); } prof.push([0.05, 0.49]);
    const bind = new THREE.Mesh(new THREE.LatheGeometry(prof.map((q) => new THREE.Vector2(...q)), 24), new THREE.MeshStandardMaterial({ color: t.twine ?? 0xcbb083, roughness: 0.85 })); bind.castShadow = bind.receiveShadow = true; g.add(bind); this.scene.add(g);
  }
  /** Put the tie on the ring at p, facing along the string. */
  setTie(p, n) {
    let k = 1; while (k < n - 1 && Math.hypot(p[k * 3] - p[0], p[k * 3 + 1] - p[1], p[k * 3 + 2] - p[2]) < 0.5) k++;
    TY.set(p[k * 3] - p[0], p[k * 3 + 1] - p[1], p[k * 3 + 2] - p[2]).normalize(); TZ.set(0, 0, 1).addScaledVector(TY, -TY.z); if (TZ.lengthSq() < 0.01) TZ.set(0, 1, 0).addScaledVector(TY, -TY.y); TZ.normalize(); TX.crossVectors(TY, TZ);
    this.tie.quaternion.setFromRotationMatrix(TM.makeBasis(TX, TY, TZ)); this.tie.position.set(p[0], p[1], p[2]);
  }
  /** The loose end: a brass aglet and a little hook. */
  #endCap(brass) {
    const g = this.cap = new THREE.Group();
    const add = (geo, y) => { const m = new THREE.Mesh(geo, brass); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    add(new THREE.LatheGeometry([[0.0, -0.26], [0.125, -0.26], [0.15, -0.23], [0.15, -0.18], [0.132, -0.16], [0.132, 0.1], [0.15, 0.12], [0.15, 0.17], [0.11, 0.21], [0.05, 0.225], [0, 0.23]].map((p) => new THREE.Vector2(...p)), 28), 0);
    add(new THREE.TorusGeometry(0.135, 0.036, 12, 32), 0.35);
    this.scene.add(g);
  }
  /** Two dowels carry the picture until the string does; then they slide back into the wall. */
  #pegs(t) {
    const g = this.pegs = new THREE.Group(), mat = t.wall === 'damask' || t.wall === 'concrete' ? this.brass : new THREE.MeshStandardMaterial({ color: t.nail === 'peg' ? 0xffffff : 0xc08a55, roughness: 0.5 });
    for (const x of [-1.15, 1.15]) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 1.5, 6, 20), mat); m.rotation.x = Math.PI / 2; m.position.set(x, -FRAME.h / 2 - 0.16, 0.1); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.z = this.pegsIn ? -1.4 : 0; this.scene.add(g);
  }
  #halos() { // soft rings that say "grab here"
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { t: { value: 0 }, a: { value: 1 }, c: { value: new THREE.Color() } },
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float t,a; void main(){ float r=length(v); float p=fract(t*.55); float ring=exp(-pow((r-mix(.35,.95,p))/.045,2.))*(1.-p)+exp(-pow((r-.42)/.035,2.))*.55; gl_FragColor=vec4(c*1.25,clamp((ring+exp(-r*r*7.)*.18)*a,0.,1.)); }' }));
    this.halo.scale.setScalar(2); this.halo.renderOrder = 9; this.scene.add(this.halo);
    // a bead of light that rides along the string, never hidden by a strand in front
    this.bead = new THREE.Mesh(this.halo.geometry, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { c: { value: new THREE.Color() } }, vertexShader: this.halo.material.vertexShader,
      fragmentShader: 'varying vec2 v; uniform vec3 c; void main(){ float r=length(v), core=1.-smoothstep(.20,.27,r), halo=exp(-r*r*7.)*.6; gl_FragColor=vec4(mix(c,vec3(1.),core*.75)*1.2,max(core,halo)*(1.-smoothstep(.9,1.,r))); }' }));
    this.bead.scale.setScalar(1.5); this.bead.renderOrder = 10; this.bead.visible = false; this.scene.add(this.bead);
    this.ringGlow = this.halo.clone(); this.ringGlow.material = this.halo.material.clone(); this.ringGlow.scale.setScalar(1.7); this.scene.add(this.ringGlow);
  }
  #shards() {
    const n = this.tier === 'low' ? 24 : 60, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.35, 0, 0.55, -0.2, 0, 0.05, 0.6, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    this.shards = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xbfd6cf, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.38, side: THREE.DoubleSide, envMapIntensity: 2.6 }), n);
    this.shards.frustumCulled = false; this.shards.visible = false; this.scene.add(this.shards);
  }
  /** Safe Hands draws the string light at one end and dark at the other, so strands can be told apart. */
  shade(on) { this.shaded = on; this.loop.uniforms.uShade.value = on ? 1 : 0; this.rope.uniforms.uShade.value = on ? 1 : 0; this.rope.uniforms.uGlow.value = -99; }
  setNails(list) {
    for (const n of this.nails.values()) { this.scene.remove(n.mesh, n.rose); }
    this.nails.clear();
    list.forEach((n, i) => {
      const mesh = buildNail(n.id, this.brass, this.theme.nail), rose = buildRose(this.brass);
      mesh.position.set(n.x, n.y, 0); rose.position.set(n.x, n.y, 0); this.scene.add(mesh, rose);
      this.nails.set(n.id, { ...n, mesh, rose, slot: i }); this.nailUniform.value[i].set(n.x, n.y, 1);
    });
    for (let i = list.length; i < 8; i++) this.nailUniform.value[i].set(0, -99, 0);
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    const pr = Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale;
    this.renderer.setPixelRatio(1); this.renderer.setSize(Math.round(w * pr), Math.round(h * pr), false);
    this.post.setSize(Math.round(w * pr), Math.round(h * pr));
    this.w = w; this.h = h; this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.dust.userData.u.uPx.value = (h * pr) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }
  /** Aim the camera so this box of wall fits between the text and the controls. */
  frame({ x0, x1, y0, y1 }, pad = { top: 0, bottom: 0 }, snap = false) {
    const free = Math.max(0.3, 1 - (pad.top + pad.bottom) / this.h), side = (pad.right ?? 0) / this.w;
    const need = Math.max((y1 - y0) / free, (x1 - x0) / this.camera.aspect / (1 - side)), shift = side * need * this.camera.aspect * 0.5;
    const mid = (y0 + y1) / 2 + ((pad.top - pad.bottom) / this.h) * need * 0.5;
    this.goal = { x: (x0 + x1) / 2 + shift, y: mid, d: need / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) + 0.6 };
    if (snap) this.view = { ...this.goal };
  }
  /** Zoom to k while the wall under screen point (px, py) stays under it. */
  zoomAt(k, px, py, from = this.zoom) {
    k = Math.min(2.8, Math.max(1, k)); this.look(k, from.x + px / from.k - px / k, from.y + py / from.k - py / k);
  }
  look(k, x, y) { // the header and buttons cover the edges, so allow a little past them
    const { w, h } = this, on = Math.min(1, (k - 1) * 3), mx = w * 0.06 * on, my = h * 0.16 * on, c = (v, a, b) => Math.min(b, Math.max(a, v));
    this.zoom = { k, x: c(x, -mx, w - w / k + mx), y: c(y, -my, h - h / k + my) };
  }
  unzoom() { this.zoom = { k: 1, x: 0, y: 0 }; }
  toWorld(px, py, z = 0.9) {
    const v = new THREE.Vector3((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.camera).sub(this.camera.position);
    const t = (z - this.camera.position.z) / v.z; return { x: this.camera.position.x + v.x * t, y: this.camera.position.y + v.y * t };
  }
  toScreen(x, y, z = 0.9) { const v = new THREE.Vector3(x, y, z).project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  updateCamera(dt, calm) {
    const k = 1 - Math.exp(-dt * 4.2); for (const a of ['x', 'y', 'd']) this.view[a] += (this.goal[a] - this.view[a]) * k;
    const { camera, view } = this; this.shake *= Math.exp(-dt * 6.5);
    const s = calm ? 0 : this.shake, t = this.time;
    const sway = calm ? 0 : 1;
    camera.position.set(view.x + 1.5 + (this.tilt.x * 1.3 + Math.sin(t * 0.31) * 0.16) * sway + Math.sin(t * 61) * s * 0.16, view.y + 0.7 + (this.tilt.y * 0.8 + Math.sin(t * 0.23) * 0.1) * sway + Math.sin(t * 73 + 1) * s * 0.2, view.d);
    camera.lookAt(view.x + Math.sin(t * 57) * s * 0.10, view.y + Math.cos(t * 67) * s * 0.14, 0.3); camera.rotateZ(Math.sin(t * 49) * s * 0.006);
    const l = this.lens, q = this.zoom, e = calm ? 1 : 1 - Math.exp(-dt * 14); for (const a of ['k', 'x', 'y']) l[a] += (q[a] - l[a]) * e;
    // the room must always lie between these two planes, however far back a small screen pushes the camera
    const reach = camera.position.z, near = Math.max(6, reach - 34), far = Math.max(90, reach + 40); if (Math.abs(near - camera.near) > 0.5 || Math.abs(far - camera.far) > 0.5) { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
    if (l.k > 1.002 || q.k > 1) camera.setViewOffset(this.w, this.h, l.x, l.y, this.w / l.k, this.h / l.k); else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateMatrixWorld();
  }
  render() {
    const p = this.picture.position; const rz = this.picture.rotation;
    this.room.userData.frame.value.set(p.x, p.y, rz.z, Math.max(0, p.z - 0.05) * 1.3 + Math.abs(rz.x) * 3);
    this.dust.userData.u.uT.value = this.time; this.halo.material.uniforms.t.value = this.ringGlow.material.uniforms.t.value = this.time;
    this.renderer.info.reset();
    this.post.render(this.scene, this.camera, this.time, this.camera.position.z - 0.6);
  }
}
const TX = new THREE.Vector3(), TY = new THREE.Vector3(), TZ = new THREE.Vector3(), TM = new THREE.Matrix4();
export { FRAME, FLOOR_Y, HEAD_Z };
