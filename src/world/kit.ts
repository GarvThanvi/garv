import * as THREE from "three";

/** Tools for building the world's models out of simple shapes. Everything is made in code; there are no model files. */

export type Spot = [number, number, number];

/** A fixed run of random numbers, so the forest is the same on every visit. */
export const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The short way round from one heading to another. */
export const turnTo = (from: number, to: number) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

type Put = {
  at?: Spot;
  turn?: Spot;
  size?: number | Spot;
  top?: string; // fades to this colour toward the top
  vary?: number; // how much brightness differs from face to face
  soft?: boolean; // rounded shading instead of flat faces
  shine?: number;
};

const spin = new THREE.Euler();
const quat = new THREE.Quaternion();
const from = new THREE.Vector3();
const grow = new THREE.Vector3();
const roll = dice(77);

/** Gathers shapes into one mesh, colour and all, so a whole hut is drawn in one go. */
export class Builder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private shine: number[] = [];
  private frame = new THREE.Matrix4();

  /** Everything added inside `make` is placed relative to this spot. */
  within(at: Spot, turn: Spot, make: () => void, size = 1) {
    const before = this.frame.clone();
    this.frame.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(size, size, size)));
    make();
    this.frame = before;
    return this;
  }

  add(shape: THREE.BufferGeometry, color: string, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, top, vary = 0.08, soft = false, shine = 0 }: Put = {}) {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    const m = new THREE.Matrix4().compose(from.set(...at), quat.setFromEuler(spin.set(...turn)), typeof size === "number" ? grow.setScalar(size) : grow.set(...size)).premultiply(this.frame);
    const p = geo.getAttribute("position");
    const n = geo.getAttribute("normal");
    const base = new THREE.Color(color);
    const tip = top ? new THREE.Color(top) : base;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < p.count; i++) {
      low = Math.min(low, p.getY(i));
      high = Math.max(high, p.getY(i));
    }
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const w = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const shade = 1 + (roll() - 0.5) * 2 * vary;
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, i + k).applyMatrix4(m);
      if (!soft) w.copy(v[1]).sub(v[0]).cross(grow.copy(v[2]).sub(v[0])).normalize();
      for (let k = 0; k < 3; k++) {
        if (soft) w.fromBufferAttribute(n, i + k).applyMatrix3(nm).normalize();
        const t = high > low ? (p.getY(i + k) - low) / (high - low) : 0;
        c.copy(base).lerp(tip, t).multiplyScalar(shade);
        this.pos.push(v[k].x, v[k].y, v[k].z);
        this.nor.push(w.x, w.y, w.z);
        this.col.push(c.r, c.g, c.b);
        this.shine.push(shine);
      }
    }
    return this;
  }

  get size() { return this.pos.length; }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute("shine", new THREE.Float32BufferAttribute(this.shine, 1));
    return geo;
  }
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (top: number, bottom: number, h: number, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const ball = (r: number, sides = 8, rows = 6) => new THREE.SphereGeometry(r, sides, rows);
export const gem = (r: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail);
export const ring = (r: number, thick: number, sides = 12, around = 5, arc = Math.PI * 2) => new THREE.TorusGeometry(r, thick, around, sides, arc);

/** A box whose top is narrower (or wider) than its base. */
export function block(w: number, h: number, d: number, tx = 1, tz = tx) {
  const geo = box(w, h, d);
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * tx, p.getY(i), p.getZ(i) * tz);
  return geo;
}

/** A lump of rock, or a clump of leaves. */
export function lump(r: number, rough: number, seed: number, detail = 1) {
  const geo = gem(r, detail);
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const n = Math.sin(x * 12.9 / r + seed) * Math.cos(y * 9.7 / r + seed * 2) + Math.sin(z * 11.3 / r + seed * 3);
    const k = 1 + n * 0.5 * rough;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return geo;
}

/** The triangular end of a house under its roof. */
export function gable(w: number, h: number, d: number) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

/** Values every material shares, changed once per frame. */
export const shared = {
  uTime: { value: 0 },
  uFocus: { value: new THREE.Vector3() }, // the knight, as the camera sees him
  uWalker: { value: new THREE.Vector3() }, // and where he is standing
  uGlow: { value: 1 }, // how brightly the windows are lit
  uReach: { value: 40 }, // how far away the grass stops
  uSun: { value: new THREE.Vector3() }, // toward the sun or moon, and up, as the camera sees them
  uUp: { value: new THREE.Vector3(0, 1, 0) },
  uSunTint: { value: new THREE.Color() },
  uSky: { value: new THREE.Color() },
};

const DOTS = `float dots(vec2 p){ivec2 i=ivec2(mod(p,4.));int n=i.y*4+i.x;
const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (b[n]+.5)/16.;}`;

type Dress = { sway?: number; tread?: boolean; cut?: boolean; shiny?: boolean; glow?: boolean };

/** Adds the world's own touches to a standard material: wind, trodden grass, and seeing the knight through whatever is in the way. */
export function dress<M extends THREE.Material>(material: M, { sway = 0, tread, cut, shiny, glow }: Dress) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
      uniform float uTime, uReach; uniform vec3 uWalker; ${shiny ? "attribute float shine; varying float vShine;" : ""}`);
    s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      ${shiny ? "vShine = shine;" : ""}
      ${sway ? `
      #ifdef USE_INSTANCING
        vec3 root = instanceMatrix[3].xyz;
      #else
        vec3 root = vec3(0.);
      #endif
      float gust = sin(uTime * 1.3 + root.x * .21 + root.z * .13) + .5 * sin(uTime * 2.9 + root.x * .7 + position.y);
      transformed.x += gust * position.y * position.y * ${sway.toFixed(5)};
      transformed.z += cos(uTime * 1.1 + root.z * .3) * position.y * position.y * ${(sway * 0.6).toFixed(5)};
      ${tread ? "transformed.y *= mix(.3, 1., smoothstep(.25, .85, distance(root.xz, uWalker.xz) + abs(root.y - uWalker.y) * .5)) * smoothstep(uReach, uReach * .7, distance(root.xz, cameraPosition.xz));" : ""}` : ""}`);
    if (cut || shiny || glow || sway) s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      uniform vec3 uFocus, uSun, uUp, uSunTint, uSky; uniform float uGlow; ${shiny ? "varying float vShine;" : ""} ${DOTS}`);
    if (cut) s.fragmentShader = s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (uFocus.z < 0.) {
        vec3 seen = -vViewPosition;
        float along = seen.z / uFocus.z;
        if (along < .86) {
          float off = length(seen.xy - uFocus.xy * along) / mix(.5, 1.5, along);
          float keep = min(mix(.1, 1., smoothstep(.55, 1.05, off)), smoothstep(.7, 2.4, -seen.z));
          if (dots(gl_FragCoord.xy) > keep) discard;
        }
      }`);
    if (shiny) s.fragmentShader = s.fragmentShader.replace("#include <specularmap_fragment>", "float specularStrength = vShine;");
    // Leaves and grass light up when the sun is behind them. Steel carries the sky above it and the ground below.
    if (sway) s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
      float behind = max(0., dot(-normalize(vViewPosition), uSun));
      outgoingLight += diffuseColor.rgb * uSunTint * behind * behind * behind * .34;
      #include <opaque_fragment>`);
    if (shiny) s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 eye = normalize(vViewPosition);
      float rim = pow(1. - clamp(dot(normal, eye), 0., 1.), 3.);
      float over = dot(reflect(-eye, normal), uUp);
      vec3 around = mix(uSky * vec3(.3, .28, .2), uSky, smoothstep(-.12, .22, over)) + uSunTint * .25 * smoothstep(.75, 1., dot(reflect(-eye, normal), uSun));
      outgoingLight += around * (min(vShine, 1.) * (.16 + .5 * rim) + rim * .16);
      #include <opaque_fragment>`);
    if (glow) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= uGlow;");
  };
  material.customProgramCacheKey = () => JSON.stringify([sway, tread, cut, shiny, glow]);
  return material;
}

export const paints = () => ({
  still: dress(new THREE.MeshLambertMaterial({ vertexColors: true }), { cut: true }),
  tree: dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { cut: true, sway: 0.0011 }),
  grass: dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.16, tread: true }),
  folk: dress(new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xc9d4e6, shininess: 26 }), { shiny: true }),
  glow: dress(new THREE.MeshBasicMaterial({ vertexColors: true }), { glow: true }),
});
export type Paints = ReturnType<typeof paints>;

export function mesh(geo: THREE.BufferGeometry, material: THREE.Material, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
