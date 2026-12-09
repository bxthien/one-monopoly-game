import * as T from 'three';

// The compact harbor keeps the original paint, signs and geometry. Its lighting is
// evaluated at vertices, which avoids bump/environment lookups in every software pixel.
export function createCompactHarbor(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  scenery: readonly T.Object3D[],
) {
  const materials = new Map<T.MeshStandardMaterial, T.MeshBasicMaterial>();
  const painted = new WeakMap<T.Mesh, T.Material | T.Material[]>();
  function paint(root: T.Object3D) {
    root.traverse((obj) => {
      if (
        !(obj instanceof T.Mesh) ||
        painted.has(obj) ||
        !(obj.material instanceof T.MeshStandardMaterial)
      )
        return;
      const original = obj.material;
      let material = materials.get(original);
      if (!material) {
        material = new T.MeshBasicMaterial({
          map: original.map,
          color: original.color,
          vertexColors: original.vertexColors,
          alphaTest: original.alphaTest,
          side: original.side,
          transparent: original.transparent,
          opacity: original.opacity,
          depthWrite: original.depthWrite,
        });
        material.onBeforeCompile = (shader) => {
          shader.vertexShader = 'varying vec3 daylight;\n' + shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vec3 n=normal;
            #ifdef USE_INSTANCING
              n=mat3(instanceMatrix)*n;
            #endif
            n=normalize(mat3(modelMatrix)*n);
            float sun=max(0.,dot(n,vec3(.39,.82,-.43)));
            float rim=max(0.,dot(n,vec3(-.62,.35,.69)));
            daylight=mix(vec3(.37,.47,.52),vec3(.77,.81,.79),.5+.5*n.y)+sun*vec3(.55,.49,.40)+rim*.13;`,
          );
          shader.fragmentShader = 'varying vec3 daylight;\n' + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n diffuseColor.rgb*=daylight;',
          );
        };
        materials.set(original, material);
      }
      painted.set(obj, original);
      obj.material = material;
    });
  }
  const cachedLayer = 3;
  for (const item of scenery) item.traverse((node) => node.layers.set(cachedLayer));
  const target = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    stencilBuffer: false,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: false,
  });
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  target.texture.colorSpace = T.SRGBColorSpace;
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { paint: { value: target.texture }, depth: { value: target.depthTexture } },
      depthFunc: T.AlwaysDepth,
      depthTest: true,
      depthWrite: true,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `uniform sampler2D paint,depth;varying vec2 st;void main(){gl_FragColor=texture2D(paint,st);gl_FragDepth=texture2D(depth,st).x;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
    }),
  );
  quad.frustumCulled = false;
  const plate = new T.Scene();
  plate.add(quad);
  const screen = new T.Camera();
  const lastTransform = new T.Matrix4(),
    current = new T.Matrix4(),
    previousObjects = scenery.map(() => new T.Vector3(Infinity, Infinity, Infinity));
  const coords = new T.Vector3(),
    size = new T.Vector2();
  const settled = new Map<T.Object3D, { position: T.Vector3; rotation: T.Quaternion; radius: number }>();
  const rotation = new T.Quaternion();
  function deck(hull: T.Mesh, loads: ReadonlyMap<number, T.Group>, stable: boolean) {
    const members = new Set<T.Object3D>(stable ? [hull, ...loads.values()] : []);
    for (const item of settled.keys())
      if (!members.has(item)) {
        item.traverse((obj) => obj.layers.set(0));
        settled.delete(item);
        valid = false;
      }
    for (const item of members)
      if (!settled.has(item)) {
        const shape = item instanceof T.Mesh ? item : (item.children[0] as T.Mesh);
        if (!shape.geometry.boundingSphere) shape.geometry.computeBoundingSphere();
        item.traverse((obj) => obj.layers.set(cachedLayer));
        settled.set(item, {
          position: new T.Vector3(),
          rotation: new T.Quaternion(),
          radius: shape.geometry.boundingSphere!.radius,
        });
        valid = false;
      }
  }
  // Reuse the previously projected geometry only until the furthest point on that
  // object moves a fraction of a physical screen pixel. Cargo in motion is always live.
  function deckChanged(camera: T.Camera) {
    for (const [item, saved] of settled) {
      item.getWorldPosition(coords);
      item.getWorldQuaternion(rotation);
      const cosine = Math.min(1, Math.abs(rotation.dot(saved.rotation)));
      const displacement =
        coords.distanceTo(saved.position) + 2 * saved.radius * Math.sqrt(1 - cosine * cosine);
      const nearest = Math.max(1, coords.distanceTo(camera.position) - saved.radius);
      if ((displacement * size.y * camera.projectionMatrix.elements[5]) / (2 * nearest) > 0.38)
        return true;
    }
    return false;
  }
  let valid = false;
  function render(camera: T.Camera) {
    renderer.getDrawingBufferSize(size);
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
      valid = false;
    }
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const cameraChanged = current.elements.some(
      (v, i) => Math.abs(v - lastTransform.elements[i]) > 0.00018,
    );
    const moved = scenery.some(
      (o, i) => o.getWorldPosition(coords).distanceToSquared(previousObjects[i]) > 0.000025,
    );
    const previousMask = camera.layers.mask,
      background = scene.background,
      autoClear = renderer.autoClear;
    if (cameraChanged || moved) {
      // Draw the current physical poses directly while orbiting or traversing the crane.
      // The background is cached again once both the camera and structural parts are stationary.
      valid = false;
      lastTransform.copy(current);
      scenery.forEach((o, i) => o.getWorldPosition(previousObjects[i]));
      camera.layers.enable(cachedLayer);
      renderer.render(scene, camera);
      camera.layers.mask = previousMask;
      return;
    }
    renderer.info.autoReset = false;
    renderer.info.reset();
    renderer.autoClear = false;
    if (!valid || deckChanged(camera)) {
      // Retain color AND depth, so the moving ship, spray and ropes can still pass in front of or behind each quay feature.
      camera.layers.set(cachedLayer);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      lastTransform.copy(current);
      scenery.forEach((o, i) => o.getWorldPosition(previousObjects[i]));
      for (const [item, saved] of settled) {
        item.getWorldPosition(saved.position);
        item.getWorldQuaternion(saved.rotation);
      }
      valid = true;
    }
    renderer.clear();
    renderer.render(plate, screen);
    camera.layers.mask = previousMask;
    scene.background = null;
    renderer.render(scene, camera);
    scene.background = background;
    renderer.autoClear = autoClear;
    renderer.info.autoReset = true;
  }
  return {
    paint,
    render,
    deck,
    invalidate() {
      for (const o of scenery) o.traverse((n) => n.layers.set(cachedLayer));
      valid = false;
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          const original = painted.get(obj);
          if (original) obj.material = original;
        }
      });
      for (const material of materials.values()) material.dispose();
      for (const item of scenery) item.traverse((node) => node.layers.set(0));
      quad.geometry.dispose();
      quad.material.dispose();
      target.dispose();
    },
  };
}
