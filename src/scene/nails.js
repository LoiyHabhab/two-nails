// Victorian picture nails: turned brass, a coloured enamel button so each has a name.
import * as THREE from 'three';
import { patch } from './patch.js';

export const NAIL_COLORS = { a: '#c4242c', b: '#1f55c8', c: '#168a52', d: '#eeb31a' };
export const SHANK = 0.165, HEAD_Z = 1.42;

export function brassMaterial(color = 0xe0ac58) {
  return patch(new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.24 }), {
    key: 'brass', vertexHead: 'varying vec3 vO;', vertex: { begin_vertex: 'vO=position;' }, fragmentHead: 'varying vec3 vO;',
    fragment: {
      color_fragment: 'float bt=fbm(vO.xy*7.+vO.z*5.); diffuseColor.rgb*=mix(vec3(.62,.50,.40),vec3(1.04),smoothstep(.25,.62,bt));',
      roughnessmap_fragment: 'roughnessFactor=clamp(.17+.34*(1.-smoothstep(.25,.62,bt))+.08*vnoise(vO.xy*60.),.1,1.);',
    },
  });
}
const lathe = (pts, seg = 48) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.rotateX(Math.PI / 2); return g; };

/** A chunky lacquered peg: a ball on a dowel. */
function buildPeg(id) {
  const g = new THREE.Group(), z = HEAD_Z, mat = new THREE.MeshPhysicalMaterial({ color: NAIL_COLORS[id], roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
  const add = (geo) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(lathe([[0, -0.9], [SHANK, -0.8], [SHANK, z - 0.1]])); const b = add(new THREE.SphereGeometry(0.335, 40, 28)); b.position.z = z; b.scale.z = 0.72;
  g.userData = { enamel: b, id }; return g;
}
export function buildNail(id, brass, kind) {
  if (kind === 'peg') return buildPeg(id);
  const g = new THREE.Group(), z = HEAD_Z;
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(lathe([[0, -0.9], [0.05, -0.72], [SHANK * 0.92, -0.45], [SHANK, 0], [SHANK, z - 0.12], [SHANK + 0.05, z - 0.06], [0.235, z - 0.02], [0.285, z + 0.0],
    [0.312, z + 0.03], [0.32, z + 0.065], [0.305, z + 0.10], [0.275, z + 0.115], [0.25, z + 0.108], [0.235, z + 0.09], [0.225, z + 0.10], [0.212, z + 0.115], [0.2, z + 0.11], [0.19, z + 0.10], [0, z + 0.10]]), brass);
  for (let i = 0; i < 20; i++) { // beaded rim
    const a = (i / 20) * Math.PI * 2, b = add(new THREE.SphereGeometry(0.027, 10, 8), brass); b.position.set(Math.cos(a) * 0.277, Math.sin(a) * 0.277, z + 0.112);
  }
  const dome = []; for (let i = 0; i <= 14; i++) { const t = (i / 14) * Math.PI / 2; dome.push([Math.cos(t) * 0.195, z + 0.10 + Math.sin(t) * 0.115]); }
  const enamel = add(lathe(dome), patch(new THREE.MeshPhysicalMaterial({ color: NAIL_COLORS[id], roughness: 0.35, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.04, emissive: NAIL_COLORS[id], emissiveIntensity: 0.05 }), {
    key: 'enamel', vertexHead: 'varying vec3 vO;', vertex: { begin_vertex: 'vO=position;' }, fragmentHead: 'varying vec3 vO;',
    fragment: { color_fragment: 'float er=length(vO.xy)/.195; float ea=atan(vO.y,vO.x); float gu=sin(ea*24.+er*5.)*.5+.5; diffuseColor.rgb*=mix(.62,1.25,gu*smoothstep(.1,.5,er))*mix(1.15,.55,er*er);' },
  }));
  g.userData = { enamel, id };
  return g;
}
/** The brass rose left on the wall, with the empty hole in the middle. */
export function buildRose(brass) {
  const g = new THREE.Group();
  const r = new THREE.Mesh(lathe([[0.15, 0.075], [0.19, 0.085], [0.24, 0.06], [0.30, 0.055], [0.33, 0.03], [0.34, 0.0]]), brass); r.castShadow = r.receiveShadow = true;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.16, 28), new THREE.MeshBasicMaterial({ color: 0x050302 })); hole.position.z = 0.012;
  g.add(r, hole); return g;
}
