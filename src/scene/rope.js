// A three-strand twisted cord, built on the GPU from a centre line held in a texture.
import * as THREE from 'three';
import { patch } from './patch.js';

const LOBES = /* glsl */`
uniform float uR; uniform float uTwist;
const float SEG = 2.0943951;
float lobeT(float th){ return mod(th + SEG*.5, SEG) - SEG*.5; }
// three round strands laid together, their valleys packed with fibre
float lobe(float th){ float t = lobeT(th); float c=.5359, r=.4641; float s=c*sin(t);
  float v = c*cos(t)+sqrt(max(r*r-s*s,.0)); return max(v, .665+.10*abs(t)); }
`;
const PATH = /* glsl */`
uniform sampler2D uPath; uniform int uN; uniform float uLen;
vec3 pathAt(float f){ f=clamp(f,0.,float(uN-1)); int i=int(f); vec3 a=texelFetch(uPath,ivec2(i,0),0).xyz, b=texelFetch(uPath,ivec2(min(i+1,uN-1),0),0).xyz; return mix(a,b,fract(f)); }
void pathFrame(float f, out vec3 P, out vec3 T, out vec3 A, out vec3 B){
  P=pathAt(f); vec3 d=pathAt(f+1.)-pathAt(f-1.); T=normalize(d+vec3(1e-6,0,0));
  vec3 c=texelFetch(uPath,ivec2(clamp(int(f+.5),0,uN-1),1),0).xyz; A=normalize(c-T*dot(c,T)); B=cross(A,T);
}
`;
/** Light at one end, dark at the other, through a clean colour in the middle. */
const TINT = /* glsl */`
uniform vec3 uFrom,uMid,uTo; uniform float uLen;
vec3 ropeTint(float s){ float t=clamp(s/uLen,0.,1.); return t<.5?mix(uFrom,uMid,smoothstep(0.,1.,t*2.)):mix(uMid,uTo,smoothstep(0.,1.,t*2.-1.)); }
`;
const PLACE = /* glsl */`
vec3 rP,rT,rA,rB; pathFrame(position.x,rP,rT,rA,rB);
float rs=position.x/float(uN-1)*uLen, rphi=position.y+rs*uTwist;   // the mesh is laid along the strands, so their outline is smooth
float rr=uR*lobe(rphi-rs*uTwist);
vec3 rRad=rA*cos(rphi)+rB*sin(rphi);
vec3 ropePos=rP+rRad*rr;
`;

export class Rope {
  constructor({ samples = 512, sides = 18, radius = 0.112, hairs = 0, maxLen = 60, colors = ['#61401f', '#c39a61'], shade = ['#fff3d8', '#b9824a', '#61401f'], skip = 0, bend = 0.24, glow = '#ff7300' } = {}) {
    this.n = samples; this.radius = radius; this.skip = skip; this.bend = bend;
    this.data = new Float32Array(samples * 8);
    this.tex = new THREE.DataTexture(this.data, samples, 2, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    const u = this.uniforms = {
      uPath: { value: this.tex }, uN: { value: samples }, uLen: { value: 1 }, uR: { value: radius },
      uTwist: { value: Math.PI * 2 / (radius * 9.5) },
      uDark: { value: new THREE.Color(colors[0]) }, uPale: { value: new THREE.Color(colors[1]) }, uThird: { value: new THREE.Color(colors[2] ?? colors[0]) }, uStripe: { value: colors[2] ? 1 : 0 },
      uShade: { value: 0 }, uFrom: { value: new THREE.Color(shade[0]) }, uMid: { value: new THREE.Color(shade[1]) }, uTo: { value: new THREE.Color(shade[2]) }, uGlow: { value: -99 }, uHot: { value: new THREE.Color(glow) },
    };
    const pos = new Float32Array(samples * (sides + 1) * 3), idx = [];
    for (let i = 0, k = 0; i < samples; i++) for (let j = 0; j <= sides; j++) {
      pos[k++] = i; pos[k++] = (j / sides) * Math.PI * 2; pos[k++] = 0;
      if (i < samples - 1 && j < sides) {
        const a = i * (sides + 1) + j, b = a + sides + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0 }), {
      uniforms: u, key: 'rope',
      vertexHead: LOBES + PATH + 'varying float vS; varying float vPhi; varying vec3 vT; varying vec3 vA; varying vec3 vB;',
      vertex: {
        '=beginnormal_vertex': PLACE + 'vec3 objectNormal = rRad; vS=rs; vPhi=rphi; vT=normalMatrix*rT; vA=normalMatrix*rA; vB=normalMatrix*rB;',
        '=begin_vertex': 'vec3 transformed = ropePos;',
      },
      fragmentHead: LOBES + 'varying float vS; varying float vPhi; varying vec3 vT; varying vec3 vA; varying vec3 vB; float gCav; uniform vec3 uDark,uPale,uThird,uHot; uniform float uStripe,uShade,uGlow; float gYarn,gYid,gFade;' + TINT,
      fragment: {
        normal_fragment_begin: /* glsl */`
          float th=vPhi-vS*uTwist, lb=lobe(th), e=.02;
          float dth=(lobe(th+e)-lobe(th-e))/(2.*e);
          vec3 er=vA*cos(vPhi)+vB*sin(vPhi), ep=-vA*sin(vPhi)+vB*cos(vPhi);
          vec3 T=normalize(vT);
          float strand=floor((th+SEG*.5)/SEG), q=lobeT(th)/(SEG*.5);
          // nine yarns in each strand, laid the other way, so on the outside they run nearly along the rope
          float tl=lobeT(th), al=atan(lb*sin(tl),lb*cos(tl)-.5359), yp=al*1.4324+vS*uTwist*3.55;
          gYid=floor(yp)+strand*17.; gYarn=fract(yp)*2.-1.; gFade=1.-smoothstep(.22,.75,fwidth(yp));
          vec2 fc=vec2(yp*7.,vS/uR*.5); float ff=1.-smoothstep(.35,1.1,fwidth(fc.x)), bump=(vnoise(fc+vec2(.35,0.))-vnoise(fc))*ff;
          vec3 nr=er - ep*(dth/lb) + T*(uTwist*uR*dth*.5);
          nr+=ep*(gYarn*.62*gFade+bump*.45);
          normal=normalize(nr);
          gCav=smoothstep(.655,.86,lb);`,
        color_fragment: /* glsl */`
          float th0=vPhi-vS*uTwist, lb0=lobe(th0), tl0=lobeT(th0), st0=floor((th0+SEG*.5)/SEG);
          float yp0=atan(lb0*sin(tl0),lb0*cos(tl0)-.5359)*1.4324+vS*uTwist*3.55, yid=floor(yp0)+st0*17., yd=abs(fract(yp0)*2.-1.), yf=1.-smoothstep(.22,.75,fwidth(yp0));
          float hue=vnoise(vec2(yid*3.7,vS*.35)), fib=vnoise(vec2(yp0*7.,vS/uR*.5)), wear=vnoise(vec2(vS*1.1,st0*7.));
          vec3 hemp=mix(uDark*1.5,uPale*1.25,clamp(.5+.55*(hue-.5)+.3*(fib-.5)+.2*(wear-.5),0.,1.));
          hemp=mix(hemp,uThird*(.8+.4*hue),uStripe*step(mod(st0+300.,3.),.5));
          hemp=mix(hemp,ropeTint(vS)*(.80+.24*hue+.16*fib),uShade);
          hemp*=mix(1.,1.-.40*smoothstep(.62,1.,yd)*smoothstep(.68,.84,lb0),yf);                     // the thin dark line between two yarns
          float back=uGlow-vS, glow=back>0.?exp(-back*back*.16):exp(back*6.); hemp=mix(hemp,uHot,glow); totalEmissiveRadiance+=uHot*glow*.75+mix(uHot,vec3(1.),.4)*exp(-back*back*6.)*1.1;
          float cv=smoothstep(.65,.79,lb0);
          diffuseColor.rgb=hemp*mix(vec3(.24,.20,.19),vec3(1.),cv);`,
        aomap_fragment: /* glsl */`
          reflectedLight.indirectDiffuse*=mix(.42,1.,gCav); reflectedLight.directDiffuse*=mix(.62,1.,gCav);
          // light bleeding through loose fibre at the rim
          float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); reflectedLight.indirectDiffuse+=diffuseColor.rgb*rim*.10;`,
      },
    });
    this.group = new THREE.Group();
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial(), {
      uniforms: u, key: 'ropeDepth', vertexHead: LOBES + PATH,
      vertex: { '=begin_vertex': PLACE + 'vec3 transformed = ropePos;' },
    });
    this.group.add(this.mesh);
    if (hairs) this.group.add(this.#fuzz(hairs, maxLen, u));
  }

  /** Stray fibres standing off the cord. */
  #fuzz(count, maxLen, u) {
    const g = new THREE.InstancedBufferGeometry(), K = 4, pos = [], idx = [];
    for (let i = 0; i <= K; i++) {
      pos.push(i / K, -1, 0, i / K, 1, 0);
      if (i < K) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const a = new Float32Array(count * 4), b = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      a[i * 4] = ((i + Math.random()) / count) * maxLen; a[i * 4 + 1] = Math.random() * 6.283;
      a[i * 4 + 2] = 0.022 + 0.075 * Math.random() ** 4; a[i * 4 + 3] = (Math.random() - 0.5) * 2;
      b[i * 2] = Math.random(); b[i * 2 + 1] = Math.random();
    }
    g.setAttribute('hair', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(b, 2));
    g.instanceCount = count;
    const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide }), {
      uniforms: u, key: 'ropeFuzz',
      vertexHead: LOBES + PATH + 'attribute vec4 hair; attribute vec2 seed; varying float vH;', fragmentHead: 'varying float vH; uniform vec3 uPale; uniform float uShade;' + TINT,
      fragment: { color_fragment: 'diffuseColor.rgb=mix(uPale*1.1,ropeTint(vH)*1.08,uShade);' },
      vertex: {
        '=beginnormal_vertex': /* glsl */`
          vec3 rP,rT,rA,rB; float hs=hair.x; vH=hs; pathFrame(hs/uLen*float(uN-1),rP,rT,rA,rB);
          vec3 hr=rA*cos(hair.y)+rB*sin(hair.y), hp=cross(rT,hr); vec3 objectNormal=normalize(hr+vec3(0,0,.4));
          float k=position.x, dir=seed.x<.5?-1.:1.;
          vec3 hc=rP+hr*(uR*.86+hair.z*(k*.85-k*k*.35*seed.y))+rT*dir*hair.z*k*(.5+seed.y)+hp*hair.w*hair.z*k*k;
          vec3 hd=normalize(hr*(.85-.7*k*seed.y)+rT*dir*(.5+seed.y)+hp*hair.w*2.*k);
          vec3 hw=normalize(cross(hd,vec3(0,0,1))+vec3(1e-5));`,
        '=begin_vertex': 'vec3 transformed = hs>uLen ? vec3(0.,0.,-99.) : hc+hw*position.y*.0034*(1.-.75*k);',
      },
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
    this.hair = mesh;
    return mesh;
  }

  /** Feed the centre line: flat array xyz of any count, resampled evenly by length. */
  set(points, count) {
    const { data, n } = this, acc = (this.acc ??= new Float32Array(8192));
    acc[0] = 0;
    for (let i = 1, a = 3; i < count; i++, a += 3)
      acc[i] = acc[i - 1] + Math.hypot(points[a] - points[a - 3], points[a + 1] - points[a - 2], points[a + 2] - points[a - 1]);
    const whole = acc[count - 1] || 1e-3, from = Math.min(this.skip, whole * 0.3), L = whole - from;
    for (let i = 0, k = 0; i < n; i++) {
      const s = from + (i / (n - 1)) * L;
      while (k < count - 2 && acc[k + 1] < s) k++;
      const t = (s - acc[k]) / Math.max(1e-6, acc[k + 1] - acc[k]), a = k * 3, o = i * 4;
      for (let c = 0; c < 3; c++) data[o + c] = points[a + c] + (points[a + 3 + c] - points[a + c]) * t;
    }
    // cord has a smallest bend: round off anything tighter, over a long stretch first, then a short one
    for (const [k, passes] of [[8, 14], [4, 10], [2, 8], [1, 8]]) {
      const turn = (k * L) / (n - 1) / this.bend, most = Math.cos(turn), j = k * 4; if (turn > 1.1) continue;   // too coarse to tell a fold from a proper turn round a nail
      for (let pass = 0; pass < passes; pass++) {
        let any = false;
        for (let i = k; i < n - k; i++) {
          const o = i * 4, ux = data[o] - data[o - j], uy = data[o + 1] - data[o - j + 1], uz = data[o + 2] - data[o - j + 2], vx = data[o + j] - data[o], vy = data[o + j + 1] - data[o + 1], vz = data[o + j + 2] - data[o + 2];
          if (ux * vx + uy * vy + uz * vz >= most * Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz))) continue;
          any = true; for (let c = 0; c < 3; c++) data[o + c] += (data[o + c - j] + data[o + c + j] - 2 * data[o + c]) * 0.25;
        }
        if (!any) break;
      }
    }
    let ax = 0, ay = 0, az = 0;
    for (let i = 0; i < n; i++) { // parallel transport
      const a = Math.max(0, i - 1) * 4, b = Math.min(n - 1, i + 1) * 4; let tx = data[b] - data[a], ty = data[b + 1] - data[a + 1], tz = data[b + 2] - data[a + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (!i) { ax = ty; ay = -tx; az = 0; if (Math.hypot(ax, ay) < 0.05) ax = 1; }
      const d = ax * tx + ay * ty + az * tz; ax -= d * tx; ay -= d * ty; az -= d * tz; const m = Math.hypot(ax, ay, az) || 1; ax /= m; ay /= m; az /= m;
      const o = (n + i) * 4; data[o] = ax; data[o + 1] = ay; data[o + 2] = az;
    }
    this.tex.needsUpdate = true;
    this.uniforms.uLen.value = L;
  }
}
