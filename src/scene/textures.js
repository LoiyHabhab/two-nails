import * as THREE from 'three';
const base = import.meta.env.BASE_URL + 'tex/';
const loader = new THREE.TextureLoader();
export async function loadTextures(aniso, onProgress = () => {}, painting = 'painting1') {
  const list = {
    wall: 'wall', carving: 'carving', carvingAo: 'carving_ao', corner: 'corner', cornerAo: 'corner_ao',
    painting, paintingN: 'painting1_n', floor: 'floor', floorN: 'floor_n', crack: 'crack',
  };
  const out = {}, names = Object.keys(list); let done = 0;
  await Promise.all(names.map(async (k) => {
    const t = await loader.loadAsync(window.__assets?.[list[k]] ?? `${base}${list[k]}.webp`);
    t.wrapS = t.wrapT = /painting|corner|crack/.test(k) ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (k === 'painting' || k === 'floor') t.colorSpace = THREE.SRGBColorSpace;
    out[k] = t; onProgress(++done / names.length);
  }));
  return out;
}
export async function loadPainting(name, aniso) { const t = await loader.loadAsync(window.__assets?.[name] ?? `${base}${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
/** Read the blue channel (height) on the CPU, for real displaced carving. */
export function heightReader(tex, w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  return (u, v) => { // u wraps, v from the top of the image
    u = (u - Math.floor(u)) * w; v = Math.min(h - 1.001, Math.max(0, v * h - 0.5));
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (a, b) => d[((b * w) + (a % w)) * 4 + 2];
    return ((at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g) / 255;
  };
}
