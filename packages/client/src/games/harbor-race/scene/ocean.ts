import * as THREE from 'three';
import { OCEAN_SWELL_GLSL } from '../../battleship/components/ocean/swell.js';

/** The same analytic Pacific swell used by the Battleship harbor, lit here through shallow turquoise water. */
export function makeOcean() {
  const uniforms = { seconds: { value: 0 }, motion: { value: 1 } };
  const geometry = new THREE.PlaneGeometry(15.42, 15.42, 48, 48).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float seconds,motion;varying vec2 chart;varying vec3 swell;
      ${OCEAN_SWELL_GLSL}
      void main(){ chart=position.xz; swell=oceanSwell(chart,seconds)*motion;
        vec3 p=position; p.y=-.054+.13*swell.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec2 chart;varying vec3 swell;uniform float seconds,motion;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);vec2 i=floor(p);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        vec2 p=chart;float t=seconds*motion;float bank=noise(p*.33)+.27*noise(p*.91);
        vec3 sea=mix(vec3(.035,.39,.43),vec3(.30,.74,.69),smoothstep(.18,1.12,bank));
        vec2 berth=abs(abs(p)-vec2(4.55,4.55));float shallows=1.-smoothstep(1.65,3.05,max(berth.x,berth.y));
        vec3 sand=p.x<0.?(p.y<0.?vec3(.66,.59,.54):vec3(.12,.38,.56)):(p.y<0.?vec3(.20,.65,.46):vec3(.73,.65,.37));
        sea=mix(sea,sand,.23*shallows);
        float wave=sin(p.y*16.+p.x*4.1+2.7*noise(p*1.7)+t*.72)+.45*sin(p.x*9.-p.y*8.-t*.58);
        float rim=pow(max(0.,wave*.69),5.)*(.35+.65*noise(p*2.));
        float reef=1.-smoothstep(.015,.13,abs(sin(3.6*p.x+noise(p*.9)*3.)+cos(4.4*p.y+noise(p)*4.)));
        sea+=vec3(.028,.043,.029)*reef+vec3(.105,.122,.092)*rim+(swell.y*.09+swell.z*.04);
        gl_FragColor=vec4(sea,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Daylight Pacific water';
  return { mesh, uniforms };
}
