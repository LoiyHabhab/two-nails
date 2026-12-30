// Small helpers for extending three's own physically based shaders.
import * as THREE from 'three';

export const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+7.1; a*=.5; } return s; }
`;

/** map: {chunkName: glsl appended after the chunk} or {'=chunkName': replacement}. */
export function patch(mat, { uniforms = {}, vertex = {}, fragment = {}, vertexHead = '', fragmentHead = '', key }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const apply = (src, map) => {
      for (const [name, code] of Object.entries(map)) {
        const replace = name[0] === '=';
        const inc = `#include <${replace ? name.slice(1) : name}>`;
        if (!src.includes(inc)) throw new Error('missing chunk ' + name);
        src = src.replace(inc, () => (replace ? code : `${inc}\n${code}`));
      }
      return src;
    };
    sh.vertexShader = vertexHead + '\n' + apply(sh.vertexShader, vertex);
    sh.fragmentShader = NOISE + fragmentHead + '\n' + apply(sh.fragmentShader, fragment);
  };
  mat.customProgramCacheKey = () => key ?? mat.uuid;
  return mat;
}

/** Two-channel normal map: blue is free to carry something else (nmap.b). */
export const NORMAL_RG = /* glsl */`
vec4 nmap = texture2D( normalMap, vNormalMapUv );
vec3 mapN = vec3( ( nmap.xy * 2. - 1. ) * normalScale, 0. );
mapN.z = sqrt( max( .05, 1. - dot( mapN.xy, mapN.xy ) ) );
normal = normalize( tbn * mapN );
`;

/**
 * Contact-hardening shadows. The key light is a window, so a string touching the
 * wall has a crisp shadow and a frame edge further out a soft one.
 */
export function installSoftShadows({ blockers = 10, taps = 18, near, far, size }) {
  const c = THREE.ShaderChunk;
  if (!c._shadowOriginal) c._shadowOriginal = c.shadowmap_pars_fragment;
  const src = c._shadowOriginal;
  const start = src.lastIndexOf('float getShadow( sampler2D shadowMap');
  const end = src.indexOf('#endif', src.indexOf('return mix( 1.0, shadow, shadowIntensity );', start));
  const f = (n) => Number(n).toFixed(5);
  c.shadowmap_pars_fragment = src.slice(0, start) + /* glsl */`
    float shLin(float d){ return ${f(near * far)} / ( ${f(far)} - d * ${f(far - near)} ); }
    vec2 shVogel(int i, float n, float phi){ float r=sqrt((float(i)+.5)/n), t=float(i)*2.39996323+phi; return vec2(cos(t),sin(t))*r; }
    float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      shadowCoord.xyz /= shadowCoord.w;
      vec2 uv = shadowCoord.xy;
      if ( uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1. || shadowCoord.z > 1. ) return 1.;
      float zr = shLin( shadowCoord.z );
      float phi = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
      float search = ${f(size)} * .055 , sum = 0., cnt = 0.;
      for ( int i = 0; i < ${blockers}; i ++ ) {
        float z = shLin( texture2D( shadowMap, uv + shVogel( i, ${f(blockers)}, phi ) * search ).r );
        if ( z < zr - .05 ) { sum += z; cnt += 1.; }
      }
      if ( cnt < .5 ) return 1.;
      float zb = sum / cnt;
      float w = clamp( ${f(size)} * ( zr - zb ) / zb, 1.3 / shadowMapSize.x, search );
      float bias = .018 + w * 5.;
      float lit = 0.;
      for ( int i = 0; i < ${taps}; i ++ ) {
        vec2 o = shVogel( i, ${f(taps)}, phi + 1.7 ) * w;
        vec2 p = ( uv + o ) * shadowMapSize - .5, fr = fract( p ); vec2 b = ( floor( p ) + .5 ) / shadowMapSize, t = 1. / shadowMapSize;
        vec4 d = vec4( texture2D( shadowMap, b ).r, texture2D( shadowMap, b + vec2( t.x, 0. ) ).r, texture2D( shadowMap, b + vec2( 0., t.y ) ).r, texture2D( shadowMap, b + t ).r );
        vec4 s = vec4( shLin( d.x ), shLin( d.y ), shLin( d.z ), shLin( d.w ) );
        s = step( vec4( zr - bias ), s );
        lit += mix( mix( s.x, s.y, fr.x ), mix( s.z, s.w, fr.x ), fr.y );
      }
      return mix( 1., lit / ${f(taps)}, shadowIntensity );
    }
  ` + src.slice(end);
}
