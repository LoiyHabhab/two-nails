// Filmic finish: half-float scene, lens blur, bloom, tone curve, grain.
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer, { samples, dof }) {
    this.r = renderer; this.dof = dof;
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    if (dof) { this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.blur = new THREE.WebGLRenderTarget(4, 4, o); }
    this.mips = Array.from({ length: 5 }, () => [new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o)]);
    this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.quad);
    const t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    this.mDof = pass(`uniform sampler2D t; uniform sampler2D d; uniform vec2 px; uniform float near,far,focus,amount;
      float z(vec2 u){ float q=texture2D(d,u).r; return near*far/(far-q*(far-near)); }
      float coc(float v){ return clamp((abs(v-focus)-3.4)*amount/v,0.,13.); }
      void main(){ float c=coc(z(vUv)); float R=max(c,3.); vec4 s=vec4(texture2D(t,vUv).rgb,1.); float phi=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.)*13., a=float(i)*2.39996+phi*.35; vec2 u=vUv+vec2(cos(a),sin(a))*r*px; float k=coc(z(u)); float w=smoothstep(r-1.5,r+1.5,min(k,max(c,k*step(z(u),z(vUv)-.5)))); s+=vec4(min(texture2D(t,u).rgb,vec3(12.)),1.)*w; }
        gl_FragColor=vec4(s.rgb/s.a,1.); }`, { t: t(), d: t(), px: v2(), near: { value: 1 }, far: { value: 1 }, focus: { value: 30 }, amount: { value: 90 } });
    this.mDown = pass(`uniform sampler2D t; uniform vec2 px; uniform float cut; void main(){ vec3 c=vec3(0.); float w=0.;
        for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){ vec3 s=texture2D(t,vUv+(vec2(i,j)-.5)*px).rgb; float l=max(s.r,max(s.g,s.b)); if(cut>0.) s*=smoothstep(cut,cut*2.6,l); float k=1./(1.+l*step(.0001,cut)); c+=min(s,vec3(20.))*k; w+=k; }
        gl_FragColor=vec4(c/w,1.); }`, { t: t(), px: v2(), cut: { value: 0 } });
    this.mUp = pass(`uniform sampler2D t; uniform sampler2D b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) c+=texture2D(b,vUv+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.); gl_FragColor=vec4(texture2D(t,vUv).rgb+c/16.*k,1.); }`, { t: t(), b: t(), px: v2(), k: { value: 1 } });
    // Edge smoothing after tone mapping (FXAA): bright wall against dark rope is where multisampling gives up.
    this.mAa = pass(`uniform sampler2D t; uniform vec2 px; float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){ vec3 m=texture2D(t,vUv).rgb; float a=L(texture2D(t,vUv+vec2(-1.,-1.)*px).rgb), b=L(texture2D(t,vUv+vec2(1.,-1.)*px).rgb), c=L(texture2D(t,vUv+vec2(-1.,1.)*px).rgb), d=L(texture2D(t,vUv+px).rgb), l=L(m);
        float lo=min(l,min(min(a,b),min(c,d))), hi=max(l,max(max(a,b),max(c,d))); if(hi-lo<max(.045,hi*.11)){ gl_FragColor=vec4(m,1.); return; }
        vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.0078)),-8.,8.)*px;
        vec3 A=.5*(texture2D(t,vUv-g/6.).rgb+texture2D(t,vUv+g/6.).rgb), B=A*.5+.25*(texture2D(t,vUv-g*.5).rgb+texture2D(t,vUv+g*.5).rgb); float k=L(B); gl_FragColor=vec4(k<lo||k>hi?A:B,1.); }`, { t: t(), px: v2() });
    this.mOut = pass(`uniform sampler2D t; uniform sampler2D b; uniform vec2 res; uniform float time,bloom,expo,sharp,fade,grain;
      // ACES fit by Stephen Hill
      vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537, d=c*(.983729*c+.4329510)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/d),0.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 px=1./res;
        vec3 c=vec3(texture2D(t,vUv+q*r2*.0035).r, texture2D(t,vUv).g, texture2D(t,vUv-q*r2*.0035).b);
        vec3 n=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*.25;
        c=max(c+(c-n)*sharp*step(max(n.r,n.g),4.),0.);
        c+=texture2D(b,vUv).rgb*bloom; c*=expo*(1.-r2*.85);
        c=aces(c);
        c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11));
        c=mix(c,c*c*(3.-2.*c),.22); c=mix(vec3(l),c,1.06); c+=mix(vec3(.004,.010,.014),vec3(.014,.006,-.008),smoothstep(.1,.7,l));
        c+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*grain*(1.-l*.6);
        gl_FragColor=vec4(c*fade,1.); }`,
      { t: t(), b: t(), res: v2(), time: { value: 0 }, bloom: { value: 0.09 }, expo: { value: 1 }, sharp: { value: 0.1 }, fade: { value: 1 }, grain: { value: 0.022 } });
  }
  setSize(w, h) {
    this.ldr.setSize(w, h);
    this.scene.setSize(w, h); this.blur?.setSize(w, h);
    let a = Math.max(2, w >> 1), b = Math.max(2, h >> 1);
    for (const [x, y] of this.mips) { x.setSize(a, b); y.setSize(a, b); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
    this.w = w; this.h = h;
  }
  #draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.cam); }
  render(scene, camera, time, focus) {
    const { r } = this;
    r.setRenderTarget(this.scene); r.render(scene, camera);
    let src = this.scene.texture;
    if (this.dof) {
      const u = this.mDof.uniforms; u.t.value = src; u.d.value = this.scene.depthTexture; u.px.value.set(1 / this.w, 1 / this.h);
      u.near.value = camera.near; u.far.value = camera.far; u.focus.value = focus; u.amount.value = this.h * 0.045; this.#draw(this.mDof, this.blur); src = this.blur.texture;
    }
    let prev = src, pw = this.w, ph = this.h; const d = this.mDown.uniforms;
    this.mips.forEach(([x], i) => { d.t.value = prev; d.px.value.set(1 / pw, 1 / ph); d.cut.value = i ? 0 : 1.3; this.#draw(this.mDown, x); prev = x.texture; pw = x.width; ph = x.height; });
    let up = this.mips[4][0]; const m = this.mUp.uniforms;
    for (let i = 3; i >= 0; i--) { const [x, y] = this.mips[i]; m.t.value = x.texture; m.b.value = up.texture; m.px.value.set(1 / up.width, 1 / up.height); this.#draw(this.mUp, y); up = y; }
    const o = this.mOut.uniforms; o.t.value = src; o.b.value = up.texture; o.res.value.set(this.w, this.h); o.time.value = time; this.#draw(this.mOut, this.ldr);
    const e = this.mAa.uniforms; e.t.value = this.ldr.texture; e.px.value.set(1 / this.w, 1 / this.h); this.#draw(this.mAa, null);
  }
}
