import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute,
  Group, Matrix3, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three';

export type Point = [number, number, number];
type Finish = 'paint' | 'window' | 'metal';
interface Batch { positions: number[]; normals: number[]; colors: number[] }

const unitBox = new BoxGeometry().toNonIndexed();
const unitCylinder = new CylinderGeometry(1, 1, 1, 10).toNonIndexed();
const unitSphere = new SphereGeometry(1, 14, 8).toNonIndexed();
const yAxis = new Vector3(0, 1, 0);
const finishes = {
  paint: { roughness: .69, metalness: .09 },
  window: { roughness: .22, metalness: .53 },
  metal: { roughness: .36, metalness: .48 },
};

/** Batch the tiny fittings into three mesh draws per complete vessel. */
export class ShipGeometry {
  private batches = new Map<Finish, Batch>();
  private palette = new Map<string, Color>();
  private matrix = new Matrix4();
  private normalMatrix = new Matrix3();
  private vertex = new Vector3();
  private normal = new Vector3();

  constructor(private sunk: boolean) { }

  private batch(finish: Finish) {
    let batch = this.batches.get(finish);
    if (!batch) {
      batch = { positions: [], normals: [], colors: [] };
      this.batches.set(finish, batch);
    }
    return batch;
  }

  private color(hex: string) {
    let color = this.palette.get(hex);
    if (!color) {
      color = new Color(hex);
      if (this.sunk) {
        const grey = color.r * .22 + color.g * .68 + color.b * .10;
        color.setRGB(.031 + grey * .22, .055 + grey * .25, .074 + grey * .26);
      }
      this.palette.set(hex, color);
    }
    return color;
  }

  private solid(geometry: BufferGeometry, point: Point, scale: Point, rotation: Quaternion, hex: string, finish: Finish) {
    const batch = this.batch(finish);
    const color = this.color(hex);
    this.matrix.compose(new Vector3(...point), rotation, new Vector3(...scale));
    this.normalMatrix.getNormalMatrix(this.matrix);
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    for (let i = 0; i < positions.count; i++) {
      this.vertex.fromBufferAttribute(positions, i).applyMatrix4(this.matrix);
      this.normal.fromBufferAttribute(normals, i).applyNormalMatrix(this.normalMatrix);
      batch.positions.push(this.vertex.x, this.vertex.y, this.vertex.z);
      batch.normals.push(this.normal.x, this.normal.y, this.normal.z);
      batch.colors.push(color.r, color.g, color.b);
    }
  }

  box(point: Point, scale: Point, color: string, finish: Finish = 'paint', tilt: Point = [0, 0, 0]) {
    this.solid(unitBox, point, scale, new Quaternion().setFromEuler(new Euler(...tilt)), color, finish);
  }

  oval(point: Point, radii: Point, color: string, finish: Finish = 'paint') {
    this.solid(unitSphere, point, radii, new Quaternion(), color, finish);
  }

  rod(start: Point, end: Point, radius: number, color: string, finish: Finish = 'metal') {
    const a = new Vector3(...start);
    const b = new Vector3(...end);
    const axis = b.clone().sub(a);
    const length = axis.length();
    if (length < .0001) return;
    const center = a.add(b).multiplyScalar(.5).toArray();
    this.solid(unitCylinder, center, [radius, length, radius], new Quaternion().setFromUnitVectors(yAxis, axis.normalize()), color, finish);
  }

  quad(a: Point, b: Point, c: Point, d: Point, hex: string, finish: Finish = 'paint') {
    const batch = this.batch(finish);
    const color = this.color(hex);
    for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
      const normal = new Vector3(...q).sub(new Vector3(...p)).cross(new Vector3(...r).sub(new Vector3(...p))).normalize();
      for (const v of [p, q, r]) {
        batch.positions.push(...v);
        batch.normals.push(normal.x, normal.y, normal.z);
        batch.colors.push(color.r, color.g, color.b);
      }
    }
  }

  finish(): Group {
    const group = new Group();
    for (const [name, batch] of this.batches) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(batch.positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(batch.normals, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(batch.colors, 3));
      geometry.computeBoundingSphere();
      const material = new MeshStandardMaterial({ vertexColors: true, ...finishes[name] });
      material.name = name;
      const mesh = new Mesh(geometry, material);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
