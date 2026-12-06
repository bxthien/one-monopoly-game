import * as T from 'three';

// Broad bands follow the depth of the channel. Two crossing swells break their reflections
// into small glints, with a separate local wake that follows the pilot tug.
export function harborWater() {
  const uniforms = {
    clock: { value: 0 },
    tug: { value: new T.Vector3() },
    shallow: { value: new T.Color('#8dd5c4') },
    deep: { value: new T.Color('#398fa5') },
    light: { value: new T.Color('#daeee1') },
  };
  const geometry = new T.PlaneGeometry(210, 210);
  geometry.rotateX(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 chart;
      void main(){
        chart=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 chart;
      uniform float clock;
      uniform vec3 tug,shallow,deep,light;
      float ripple(vec2 p){
        return sin(p.y*10.+1.7*sin(p.x*1.45+p.y+clock*.36)-clock*1.1)
              +.57*sin(p.y*15.-p.x*2.2+clock*1.7+.8*sin(p.x*2.9));
      }
      void main(){
        vec2 p=chart;
        float shore=length(max(abs(p)-vec2(4.35,2.95),0.));
        float depth=clamp(1.-exp(-shore*.34)+.09*sin(p.x*.6+p.y*.2),0.,1.);
        vec3 col=mix(shallow,deep,depth*.88);
        float swell=ripple(p);
        col+=vec3(.008,.014,.014)*swell;
        float fleck=smoothstep(1.18,1.53,swell)*smoothstep(.06,.87,sin(p.x*3.+.5*cos(p.y*4.)));
        col=mix(col,light,fleck*.34);
        float shoreFoam=exp(-shore*2.3)*smoothstep(.58,1.,sin(shore*24.-clock*1.3+.7*swell));
        vec2 delta=p-tug.xy;
        vec2 local=vec2(dot(delta,vec2(cos(tug.z),-sin(tug.z))),dot(delta,vec2(sin(tug.z),cos(tug.z))));
        float trail=max(0.,-local.x);
        float wake=exp(-3.8*abs(abs(local.y)-(.31+.23*trail)))*exp(-trail*.62)*smoothstep(.2,.95,trail);
        col=mix(col,light,.20*shoreFoam+wake*(.45+.17*swell));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.position.y = -0.72;
  return {
    mesh,
    uniforms,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
