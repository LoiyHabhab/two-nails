// The room: silk-hung wall, skirting, oak floor, window light and dust.
import * as THREE from 'three';
import { patch, NORMAL_RG } from './patch.js';
import { buildPicture, FRAME } from './picture.js';
import { buildNail } from './nails.js';
import { Rope } from './rope.js';

export const FLOOR_Y = -14.2, SKIRT_H = 1.9, SKIRT_D = 0.34;

/** Walls described by a height and a colour function, so they stay sharp at any zoom. */
const WALLS = {
  plaster: `float wallH(vec2 p){ vec2 q=mat2(.8,.6,-.6,.8)*p; float w=fbm(p*.5); return fbm(p*.7)*.16+fbm(vec2(q.x*.9+w*3.,q.y*3.4))*.045+fbm(vec2(q.y*1.1+9.,q.x*4.-w*2.))*.028+vnoise(p*21.)*.0022; }
    vec3 wallC(vec2 p,float big,float md,inout float r,inout float m){ r=.86+(md-.5)*.2; return mix(uB,uA,clamp(.25+big*.9+(md-.5)*.55,0.,1.)); }`,
  concrete: `float wallH(vec2 p){ vec2 c=vec2(9.6,12.); vec2 g=abs(fract((p+vec2(4.8,2.2))/c)-.5)*c; float s=min(c.x*.5-g.x,c.y*.5-g.y); vec2 h=abs(g-vec2(c.x*.5-1.5,c.y*.5-1.5)); return fbm(p*1.1)*.05+vnoise(p*17.)*.003-.05*smoothstep(.07,.02,s)-.10*smoothstep(.17,.14,length(h))-.012*smoothstep(.90,.96,vnoise(p*5.+3.)); }
    vec3 wallC(vec2 p,float big,float md,inout float r,inout float m){ r=.62+(md-.5)*.4; float d=vnoise(vec2(p.x*2.6,p.y*.3)); return mix(uB,uA,clamp(big*1.15+(md-.5)*.6+(d-.5)*.25,0.,1.)); }`,
  paint: `float wallH(vec2 p){ return fbm(p*13.)*.0045+fbm(p*.4)*.05; }
    vec3 wallC(vec2 p,float big,float md,inout float r,inout float m){ r=.50+(md-.5)*.1; return mix(uB,uA,.35+big*.7); }`,
  brick: `const vec2 BR=vec2(2.25,.75);
    vec4 brick(vec2 p){ float row=floor(p.y/BR.y); p.x+=mod(row,2.)*BR.x*.5+(h21(vec2(row,3.))-.5)*.12; vec2 id=vec2(floor(p.x/BR.x),row); vec2 f=(fract(p/BR)-.5)*BR; f+=(vec2(vnoise(p*3.7),vnoise(p*3.7+9.))-.5)*.06; vec2 d=BR*.5-.055-abs(f); return vec4(min(d.x,d.y),id,0.); }
    float wallH(vec2 p){ vec4 b=brick(p); float e=smoothstep(-.02,.10,b.x); return e*(.12+.05*h21(b.yz)+fbm(p*4.5)*.05+vnoise(p*15.)*.010)+(1.-e)*fbm(p*8.)*.025; }
    vec3 wallC(vec2 p,float big,float md,inout float r,inout float m){ vec4 b=brick(p); float e=smoothstep(-.01,.06,b.x), t=h21(b.yz+7.); r=.86; vec3 c=mix(uB,uA,clamp(t*.9+(md-.5)*.7,0.,1.)); c=mix(c,uB*.55,step(.88,t)*.8); c=mix(c,vec3(.62,.50,.42),.40*smoothstep(.55,.75,fbm(p*2.6+20.))); return mix(vec3(.40,.35,.30)*(.7+.5*md),c,e); }`,
  panel: `float pd(vec2 p){ p.x=mod(p.x+6.4,12.8)-6.4; vec2 d=abs(p-vec2(0.,1.35))-vec2(5.5,8.0); return length(max(d,0.))+min(max(d.x,d.y),0.); }
    float wallH(vec2 p){ float d=pd(p), a=abs(d); float h=.16*sqrt(max(0.,1.-pow((d+.02)/.15,2.)))+.07*smoothstep(.34,.24,a)+.05*sqrt(max(0.,1.-pow((d-.30)/.06,2.))); d+=.85; h+=.05*sqrt(max(0.,1.-pow(d/.07,2.))); return h+fbm(p*9.)*.0035; }
    vec3 wallC(vec2 p,float big,float md,inout float r,inout float m){ float d=pd(p); r=.52+(md-.5)*.12; vec3 c=mix(uB,uA,.35+big*.75); float gl=max(smoothstep(.075,.055,abs(d-.30)),smoothstep(.08,.06,abs(d+.85))); float iv=smoothstep(.27,.25,abs(d)); c=mix(c,vec3(.90,.84,.76),iv); m=gl; r=mix(r,.32,gl); return mix(c,vec3(1.,.72,.34),gl); }`,
};

/** What the brass, gold and glass see: a dim room with tall windows on the left. */
export function buildEnvironment(renderer) {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry();
  const put = (c, k, p, z, r = 0) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.scale.set(...z); m.rotation.y = r; s.add(m); };
  put('#5a4a3a', 0.35, [0, 0, 0], [40, 24, 40]);
  put('#c9b79a', 0.45, [0, 11.8, 0], [39, 0.2, 39]);
  put('#3a2415', 0.35, [0, -11.8, 0], [39, 0.2, 39]);
  put('#23392f', 0.3, [0, 0, -19.6], [39, 23, 0.2]);
  for (const [x, z, r] of [[-17, 9, 1.05], [-8, 18.4, 0.15]]) for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
    const dx = (i - 0.5) * 3.1; put(j > 1 ? '#dfeaff' : '#ffe9c4', j > 1 ? 9 : 13, [x + Math.cos(r) * dx, -3 + j * 3.6, z - Math.sin(r) * dx], [2.8, 3.3, 0.1], r);
  }
  put('#ffbe78', 9, [15, 3, 11], [1.6, 2, 1.6]); put('#ffbe78', 6, [16, 3, -6], [1.4, 1.8, 1.4]);
  put('#8f7a5c', 0.8, [17, -2, 3], [0.5, 9, 14]); put('#1d120a', 1, [6, -4, 18], [7, 12, 0.5]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.012, 0.1, 100).texture; p.dispose();
  return t;
}

/** Sun through old glazing bars and a few leaves, as a soft projected image. */
export function windowLight(size = 512, base = '#3a3229') {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), k = size / 512;
  x.scale(k, k); x.fillStyle = base === 'spot' ? '#0b0a09' : base; x.fillRect(0, 0, 512, 512);
  if (base === 'spot') { // one gallery lamp
    const g = x.createRadialGradient(262, 236, 30, 262, 236, 215); g.addColorStop(0, '#fff6e6'); g.addColorStop(0.55, '#e8d3b2'); g.addColorStop(0.86, '#4a3f33'); g.addColorStop(1, '#0b0a0900'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  x.filter = `blur(${7 * k}px)`;
  x.save(); x.translate(256, 256); x.transform(1, -0.16, 0.10, 1, 0, 0);
  for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) {
    const g = x.createLinearGradient(0, j * 86 - 40, 0, j * 86 + 40); g.addColorStop(0, '#fff4df'); g.addColorStop(1, '#ffe6bd');
    x.fillStyle = g; x.fillRect(i * 112 - 50 + (i > 0 ? 10 : i < 0 ? -10 : 0), j * 86 - 38, 100, 76);
  }
  x.restore();
  x.globalCompositeOperation = 'multiply'; x.filter = `blur(${9 * k}px)`;
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) { // leaf shadow in the upper right and lower left
    const u = r() < 0.6, a = u ? 380 + r() * 150 : r() * 110, b = u ? r() * 190 : 380 + r() * 140;
    x.fillStyle = `rgba(70,58,44,${0.25 + r() * 0.35})`; x.save(); x.translate(a, b); x.rotate(r() * 6); x.beginPath(); x.ellipse(0, 0, 9 + r() * 16, 5 + r() * 7, 0, 0, 7); x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildRoom(tex, { brass, detail, nailUniform, wide, theme }) {
  const g = new THREE.Group();
  const frame = { value: new THREE.Vector4(0, 0, 0, 0) };           // x, y, angle, gap from the wall
  const W = 130, top = 16, wh = top - (FLOOR_Y + SKIRT_H);
  const wg = new THREE.PlaneGeometry(W, wh);
  wg.translate(0, top - wh / 2, 0);
  const TW = 4.3, TH = TW * 1.5, uv = wg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, wg.attributes.position.getX(i) / TW + 0.5, wg.attributes.position.getY(i) / TH + 0.33);
  const damask = theme.wall === 'damask', two = (theme.wallColor ?? ['#000', '#000']).map((c) => new THREE.Color(c));
  const wall = new THREE.Mesh(wg, patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, normalMap: tex.wall, normalScale: new THREE.Vector2(0.8, 0.8) }), {
    key: 'wall' + theme.wall, uniforms: { uFrame: frame, uNails: nailUniform, uA: { value: two[0] }, uB: { value: two[1] } },
    vertexHead: 'varying vec3 vO;', vertex: { begin_vertex: 'vO=position;' },
    fragmentHead: `varying vec3 vO; uniform vec4 uFrame; uniform vec3 uNails[8]; float gOcc;
      float boxD(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
      uniform vec3 uA,uB; ${damask ? '' : WALLS[theme.wall]}`,
    fragment: {
      '=normal_fragment_maps': damask ? NORMAL_RG : 'float wh=wallH(vO.xy); vec2 we=vec2(max(.008,fwidth(vO.x)*.7),0.); vec3 wn=normalize(vec3(wh-wallH(vO.xy+we.xy),wh-wallH(vO.xy+we.yx),we.x)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);',
      color_fragment: !damask ? 'float wr=.6; float wm=0.; float big=fbm(vO.xy*.22+4.), md=fbm(vO.xy*1.7); vec3 wc=wallC(vO.xy,big,md,wr,wm); diffuseColor.rgb=wc;' : /* glsl */`
        vec4 wt=texture2D(normalMap,vNormalMapUv);
        float mo=smoothstep(.36,.72,wt.b), big=fbm(vO.xy*.22+4.), md=fbm(vO.xy*1.7), fi=vnoise(vO.xy*vec2(9.,70.));
        vec3 ground=vec3(.022,.066,.050), silk=vec3(.075,.150,.105);
        ground*=.72+.62*big; silk*=.74+.6*big;
        diffuseColor.rgb=mix(ground,silk,mo)*(.86+.28*md)*(.93+.14*fi);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.12,.72),.55*smoothstep(.45,.75,md*.6+big*.5)); // faded by the sun`,
      roughnessmap_fragment: damask ? 'roughnessFactor=mix(.74,.40,mo)+(md-.5)*.16;' : 'roughnessFactor=wr;',
      metalnessmap_fragment: damask ? '' : 'metalnessFactor=wm;',
      aomap_fragment: /* glsl */`
        float cs=cos(-uFrame.z), sn=sin(-uFrame.z); vec2 fp=vO.xy-uFrame.xy; fp=vec2(fp.x*cs-fp.y*sn, fp.x*sn+fp.y*cs);
        float fd=boxD(fp-vec2(.0,-.06),vec2(${(FRAME.w / 2 - 0.1).toFixed(2)},${(FRAME.h / 2 - 0.1).toFixed(2)})), near=exp(-uFrame.w*1.1);
        gOcc=1.-near*.80*exp(-max(fd,0.)*1.7);
        for(int i=0;i<8;i++){ float nd=length(vO.xy-uNails[i].xy); gOcc*=1.-uNails[i].z*.45*exp(-nd*nd*5.); }
        gOcc*=mix(.45,1.,smoothstep(0.,2.2,vO.y-(${(FLOOR_Y + SKIRT_H).toFixed(2)})));
        reflectedLight.indirectDiffuse*=gOcc; reflectedLight.indirectSpecular*=gOcc*gOcc; reflectedLight.directDiffuse*=mix(1.,gOcc,.35);`,
    },
  }));
  wall.receiveShadow = true; g.add(wall);

  const paint = patch(new THREE.MeshStandardMaterial({ color: theme.skirt[0], roughness: theme.skirt[1] }), {
    key: 'skirt', vertexHead: 'varying vec3 vO;', vertex: { begin_vertex: 'vO=position;' }, fragmentHead: 'varying vec3 vO;',
    fragment: { roughnessmap_fragment: 'float sk=fbm(vec2(vO.x*1.2,vO.y*9.)); roughnessFactor=clamp(roughnessFactor-.07+.25*sk,.1,1.); diffuseColor.rgb*=.8+.5*sk;' },
  });
  const sh = new THREE.Shape([[0, 0], [SKIRT_D, 0], [SKIRT_D, 1.18], [SKIRT_D - 0.03, 1.22], [SKIRT_D - 0.03, 1.27], [SKIRT_D - 0.0, 1.31], [SKIRT_D - 0.02, 1.38], [SKIRT_D - 0.10, 1.46], [SKIRT_D - 0.17, 1.6], [SKIRT_D - 0.19, 1.72], [SKIRT_D - 0.15, 1.76], [SKIRT_D - 0.15, 1.84], [SKIRT_D - 0.2, SKIRT_H], [0, SKIRT_H]].map((p) => new THREE.Vector2(...p)));
  const sg = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false }); sg.rotateY(-Math.PI / 2); sg.translate(W / 2, FLOOR_Y, 0);
  const skirt = new THREE.Mesh(sg, paint); skirt.receiveShadow = skirt.castShadow = true; g.add(skirt);

  const fg = new THREE.PlaneGeometry(W, 40); fg.rotateX(-Math.PI / 2); fg.translate(0, FLOOR_Y, 20);
  const fu = fg.attributes.uv; for (let i = 0; i < fu.count; i++) fu.setXY(i, fg.attributes.position.getX(i) / 7, fg.attributes.position.getZ(i) / 7);
  const oak = theme.floor[0] === 'oak';
  const floor = new THREE.Mesh(fg, patch(new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.floor[1]).multiplyScalar(theme.floor[2] ?? 1), envMapIntensity: theme.floor[3] ?? 1, map: oak ? tex.floor : null, normalMap: tex.floorN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.4 }), {
    key: 'floor' + theme.floor[0], vertexHead: 'varying vec3 vO;', vertex: { begin_vertex: 'vO=position;' }, fragmentHead: 'varying vec3 vO; uniform vec4 uFrame;', uniforms: { uFrame: frame },
    fragment: {
      '=normal_fragment_maps': oak ? NORMAL_RG : 'vec4 nmap=vec4(0.);',
      color_fragment: oak ? '' : 'float fc=fbm(vO.xz*.7), fs=fbm(vO.xz*5.); vec2 tl=abs(fract(vO.xz/7.)-.5)*7.; float seam=smoothstep(.03,.0,3.5-max(tl.x,tl.y)); diffuseColor.rgb*=(.72+.5*fc+.12*fs)*(1.-.6*seam);',
      roughnessmap_fragment: !oak ? 'roughnessFactor=clamp(.20+.30*fc,.08,1.);' : 'roughnessFactor=clamp(texture2D(normalMap,vNormalMapUv).b*.9+.02+(fbm(vO.xz*.8)-.5)*.25,.12,1.);',
      aomap_fragment: `diffuseColor.rgb*=1.; float so=mix(.45,1.,smoothstep(.2,2.4,vO.z)); float fl=length(max(abs(vO.xz-vec2(uFrame.x,1.2))-vec2(3.,.4),0.)); so*=1.-.55*exp(-fl*1.6)*smoothstep(${(FLOOR_Y + 4.6).toFixed(1)},${(FLOOR_Y + 2.7).toFixed(1)},uFrame.y);
        reflectedLight.indirectDiffuse*=so; reflectedLight.indirectSpecular*=so;`,
    },
  }));
  floor.receiveShadow = true; g.add(floor);

  // neighbours on the same wall, seen at the edges of a wide screen
  if (wide && theme.neighbours) for (const s of [-1, 1]) {
    const p = buildPicture(tex, { detail, brass, glass: false, uv: s < 0 ? [0.66, 0.42, 0.33, 0.5] : [0.0, 0.16, 0.5, 0.62] });
    p.position.set(s * 11.6, -0.5, 0.02); g.add(p);
    const n = buildNail(s < 0 ? 'c' : 'd', brass); n.position.set(s * 11.6, 6.4, 0); g.add(n);
    const pts = [[-FRAME.eyeX, 2.5, 0.3], [-1.3, 4.72, 0.45], [-0.2, 7.1, 0.5], [0, 7.18, 0.5], [0.2, 7.1, 0.5], [1.3, 4.72, 0.45], [FRAME.eyeX, 2.5, 0.3]].map((q) => new THREE.Vector3(q[0], q[1], q[2]));
    const line = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(120), cord = new Rope({ samples: 160, sides: 10 });
    cord.set(new Float32Array(line.flatMap((v) => [v.x + s * 11.6, v.y, v.z])), line.length); g.add(cord.group);
  }
  g.userData = { frame };
  return g;
}

/** Dust hanging in the beam. */
export function buildDust(count) {
  const p = new Float32Array(count * 3), a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { p.set([(Math.random() - 0.5) * 26, (Math.random() - 0.5) * 24, 1.5 + Math.random() * 15], i * 3); a.set([Math.random(), Math.random(), Math.random()], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 3));
  const u = { uT: { value: 0 }, uPx: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 seed; uniform float uT,uPx; varying float vA; varying float vB;
      void main(){ vec3 p=position; p.y=mod(p.y+12.-uT*(.05+.16*seed.x)+sin(uT*.21+seed.y*30.)*.5,24.)-12.; p.x+=sin(uT*.13+seed.x*40.)*1.2+sin(uT*.41+seed.z*9.)*.3; p.z+=sin(uT*.17+seed.z*50.);
        vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float near=smoothstep(4.,15.,p.z); float s=.030+.035*seed.y+near*.16; gl_PointSize=max(1.2,s*uPx/-v.z);
        float beam=smoothstep(5.5,1.,abs(p.x*.8+p.y*.6-p.z*.25)); vB=near; vA=(.25+.75*beam)*(.55+.45*sin(uT*(.4+seed.x)+seed.y*20.))*mix(.55,.05,near); }`,
    fragmentShader: `varying float vA; varying float vB; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=mix(exp(-r*r*4.),smoothstep(1.,.8,r)*(.6+.4*r),vB); if(r>1.) discard; gl_FragColor=vec4(vec3(1.,.86,.62)*a*vA,1.); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; o.userData.u = u; return o;
}
