import * as THREE from "three";
import { lookAt } from "@/components/daylight";
import { burn, FLAME_H, FLAME_W } from "@/components/flame";
import { noise } from "@/components/noise";
import { clamp, mix, shared, smooth } from "./kit";
import { type Land, SIZE, WATER } from "./land";

/** Sky, light, water, fire, and everything that drifts. The colours of the sky are the banner's own (see daylight.ts). */

const DOTS = `float dots(vec2 p){ivec2 i=ivec2(mod(p,4.));int n=i.y*4+i.x;
const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (b[n]+.5)/16.;}`;
const NOISE = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;

const rgb = (into: THREE.Color, c: number[], k = 1) => into.setRGB((c[0] / 255) * k, (c[1] / 255) * k, (c[2] / 255) * k, THREE.SRGBColorSpace);

const DUST = new THREE.Color("#c99a72");

export class Sky {
  readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  readonly fill = new THREE.HemisphereLight(0xffffff, 0x3a3a2a, 1);
  readonly fog = new THREE.FogExp2(0x000000, 0.012);
  /** 0 by day, 1 at night. */
  night = 0;
  private low = new THREE.Color();
  private hills: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private dome: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private mist: { sprite: THREE.Sprite; x: number; z: number; y: number; at: number }[] = [];
  private mistPaint: THREE.SpriteMaterial;

  /** Toward the sun or moon. */
  readonly toward = new THREE.Vector3();
  private grid = 1536;

  constructor(scene: THREE.Scene, land: Land, lite: boolean) {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: this.low }, body: { value: new THREE.Vector3() }, glare: { value: new THREE.Color() }, isSun: { value: 1 }, stars: { value: 0 }, turn: { value: 0 }, uTime: shared.uTime },
      vertexShader: "varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 dir; uniform vec3 top, low, body, glare; uniform float isSun, stars, turn, uTime; ${NOISE}
        void main(){
          vec3 d = normalize(dir);
          float up = max(0., d.y);
          vec3 c = mix(low, top, smoothstep(0., .62, pow(up, .72)));
          if (stars > 0. && d.y > .02) {
            float s = sin(turn), k = cos(turn);
            vec3 q = vec3(d.x * k - d.y * s, d.x * s + d.y * k, d.z);
            vec3 a = abs(q); vec2 uv = a.x > a.y && a.x > a.z ? q.yz / a.x + 3. : a.y > a.z ? q.xz / a.y + 7. : q.xy / a.z + 11.;
            vec2 g = uv * 46.; vec2 cell = floor(g); float h = hash(cell);
            vec2 at = fract(g) - .5 - (vec2(hash(cell + 3.), hash(cell + 9.)) - .5) * .7;
            float lit = step(.8, h) * step(length(at), .06 + .07 * hash(cell + 5.));
            float twinkle = .65 + .35 * sin(uTime * (1. + h * 3.) + h * 90.);
            c += vec3(.72, .8, 1.) * lit * (.25 + .9 * pow(hash(cell + 1.), 3.)) * twinkle * stars * smoothstep(.02, .3, d.y);
          }
          float near = dot(d, body);
          vec2 sheet = d.xz / (d.y + .16) * 1.5 + vec2(uTime * .006, 0.);
          float cloud = smoothstep(.5, .86, soft(sheet * 1.4) * .6 + soft(sheet * 3.7 + 4.) * .28 + soft(sheet * 9.) * .12) * smoothstep(.03, .3, d.y);
          c = mix(c, mix(low, glare, .35) * mix(.75, 1.12, isSun), cloud * .5);
          float disc = isSun > .5 ? .9986 : .9984;
          c += glare * (pow(max(0., near), isSun > .5 ? 60. : 220.) * (isSun > .5 ? .3 : .16) + pow(max(0., near), 900.) * .25);
          if (near > disc) {
            vec3 face = glare * (isSun > .5 ? 1.6 : 1.05);
            if (isSun < .5) face *= .72 + .38 * soft(d.xy * 75. + 3.);
            c = mix(face, c, cloud * .4);
          }
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    // Hills beyond the forest, one behind another
    for (const [r, tall, seed] of [[165, 34, 3], [125, 19, 40]]) {
      const pos: number[] = [];
      const n = 120;
      const at = (i: number) => {
        const a = (i / n) * Math.PI * 2;
        const blend = (k: number) => noise(Math.cos(a) * k + seed, Math.sin(a) * k + seed);
        return [Math.cos(a) * r, 2 + tall * (0.2 + blend(3) * 0.62 + blend(9) * 0.24), Math.sin(a) * r];
      };
      for (let i = 0; i < n; i++) {
        const [a, b] = [at(i), at(i + 1)];
        pos.push(...a, a[0], -8, a[2], ...b, ...b, a[0], -8, a[2], b[0], -8, b[2]);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const hill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide, depthWrite: false }));
      hill.renderOrder = -9 + this.hills.length;
      this.hills.push(hill);
      scene.add(hill);
    }

    this.sun.castShadow = true;
    if (lite) this.grid = 1024;
    this.sun.shadow.mapSize.set(this.grid, this.grid);
    Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.intensity = 0.85;
    scene.add(this.sun, this.sun.target, this.fill);
    scene.fog = this.fog;

    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 48;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(128, 48);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 128; x++) {
      const dx = (x - 64) / 64;
      const dy = (y - 28) / 24;
      const shape = clamp(1 - dx * dx - dy * dy, 0, 1);
      const o = (y * 128 + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = 255 * clamp((noise(x * 0.06, y * 0.13) * 0.7 + noise(x * 0.17, y * 0.3 + 9) * 0.4 - 0.25) * 1.5, 0, 1) * shape ** 1.2;
    }
    ctx.putImageData(img, 0, 0);
    this.mistPaint = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthWrite: false, transparent: true });
    for (let i = 0; i < 20; i++) {
      const a = i * 2.399;
      const r = 13 + Math.sqrt(i / 20) * 42;
      const sprite = new THREE.Sprite(this.mistPaint);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      sprite.scale.set(17 + (i % 4) * 4, 3.4 + (i % 3) * 0.8, 1);
      this.mist.push({ sprite, x, z, y: land.soil(x, z) + 1.1, at: i * 1.7 });
      scene.add(sprite);
    }
  }

  /** Sets the whole world to an hour of the day, lit around where the knight stands. */
  set(hour: number, eye: THREE.Vector3, walker: THREE.Vector3, water: Water) {
    const look = lookAt(hour);
    this.night = smooth(0.55, 0.28, look.light[0]);
    const isSun = hour > 5.9 && hour < 19.3;
    const along = isSun ? (hour - 5.6) / 13.3 : (((hour + 12) % 24) - 6.9) / 10.7;
    const dir = new THREE.Vector3(-Math.cos(along * Math.PI), Math.sin(along * Math.PI) * 0.8 + 0.06, isSun ? 0.5 : -0.62).normalize();
    const u = this.dome.material.uniforms;
    const low = 1 - Math.min(1, dir.y * 2.2);
    rgb(u.top.value, look.top);
    rgb(this.low, look.low);
    u.body.value.copy(dir);
    if (isSun) u.glare.value.setRGB(1, mix(0.9, 0.5, low), mix(0.72, 0.22, low));
    else u.glare.value.setRGB(0.68, 0.76, 0.95);
    u.isSun.value = isSun ? 1 : 0;
    u.stars.value = look.stars;
    u.turn.value = (hour / 24) * Math.PI * 2;
    this.dome.position.copy(eye);

    this.fog.color.copy(this.low).lerp(u.top.value, 0.28);
    // An evening's haze is dusty gold, not the full red of the horizon
    const dusk = isSun ? smooth(0.35, 0.9, low) * (1 - this.night) : 0;
    this.fog.color.lerp(DUST, dusk * 0.55);
    this.fog.density = 0.0062 + look.thick * 0.0062;
    shared.uSky.value.copy(this.low).lerp(u.top.value, 0.4);
    shared.uSunTint.value.copy(u.glare.value).multiplyScalar(mix(1.5, 0.22, this.night));
    this.hills.forEach((h, i) => {
      h.position.set(eye.x * 0.6, 0, eye.z * 0.6);
      h.material.color.copy(this.low).lerp(u.top.value, 0.22 + i * 0.3).multiplyScalar(0.92 - i * 0.14);
    });

    // Low sun would throw endless shadows, so the light never quite touches the horizon
    const beam = dir.clone();
    beam.y = Math.max(0.42, beam.y);
    this.toward.copy(dir);
    const step = 52 / this.grid;
    const x = Math.round(walker.x / step) * step;
    const z = Math.round(walker.z / step) * step;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).addScaledVector(beam.normalize(), 55);
    const fade = smooth(0, 0.12, Math.min(along, 1 - along));
    if (isSun) this.sun.color.setRGB(1, mix(0.94, 0.62, low), mix(0.82, 0.34, low));
    else this.sun.color.setRGB(0.55, 0.68, 1);
    this.sun.intensity = (isSun ? mix(4.5, 4.4, low) : 2) * mix(0.25, 1, fade);
    rgb(this.fill.color, look.mist);
    this.fill.color.lerp(u.top.value, 0.25);
    this.fill.groundColor.setRGB(0.2, 0.19, 0.11).multiplyScalar(mix(1, 0.4, this.night));
    this.fill.color.lerp(DUST, dusk * 0.35);
    this.fill.intensity = mix(1.75, 2.1, this.night) + dusk * 0.6;

    this.mistPaint.color.copy(rgb(this.mistPaint.color, look.mist)).lerp(this.low, 0.35);
    this.mistPaint.opacity = 0.13 + (look.thick - 0.8) * 0.45;
    for (const m of this.mist) m.sprite.position.set(m.x + Math.sin(shared.uTime.value * 0.05 + m.at) * 5, m.y, m.z + Math.cos(shared.uTime.value * 0.04 + m.at) * 3);

    water.tint(this.low, u.top.value, u.glare.value, dir, this.fog, this.night);
    shared.uGlow.value = mix(0.4, 1.7, this.night);
  }
}

const RINGS = 8;

export class Water {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0));
  private next = 0;

  constructor(land: Land) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { bed: { value: land.depth }, low: { value: new THREE.Color() }, top: { value: new THREE.Color() }, glare: { value: new THREE.Color() }, body: { value: new THREE.Vector3() }, haze: { value: new THREE.Color() }, thick: { value: 0 }, night: { value: 0 }, rings: { value: this.rings }, uTime: shared.uTime },
      vertexShader: "varying vec3 at; void main(){ vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `varying vec3 at; uniform sampler2D bed; uniform vec3 low, top, glare, body, haze; uniform float thick, night, uTime; uniform vec4 rings[${RINGS}]; ${NOISE}
        void main(){
          float deep = ${WATER.toFixed(2)} - texture2D(bed, (at.xz + ${(SIZE / 2).toFixed(1)}) / ${SIZE.toFixed(1)} * ${(168 / 169).toFixed(5)} + ${(0.5 / 169).toFixed(5)}).r;
          if (deep < -.03) discard;
          vec2 p = at.xz;
          float a = soft(p * 1.1 + vec2(uTime * .35, uTime * .2)), b = soft(p * 1.7 - vec2(uTime * .25, -uTime * .3));
          float ring = 0.;
          for (int i = 0; i < ${RINGS}; i++) {
            float age = uTime - rings[i].z; if (age > 2.6) continue;
            float d = abs(distance(p, rings[i].xy) - age * 1.5);
            ring += smoothstep(.07, 0., d) * (1. - age / 2.6) * rings[i].w;
          }
          vec3 n = normalize(vec3((a - .5) * .13 + (b - .5) * .1, 1., (b - .5) * .13 - (a - .5) * .09));
          vec3 v = normalize(cameraPosition - at);
          float edge = .06 + .94 * pow(1. - max(0., dot(n, v)), 3.4);
          vec3 r = reflect(-v, n);
          vec3 sky = mix(low, top, smoothstep(0., .6, r.y));
          // The far bank stands on its head in it
          float bank = soft(vec2(atan(r.x, r.z) * 26., 1.)) * .13 + soft(vec2(atan(r.x, r.z) * 9., 5.)) * .16 + .1;
          sky = mix(sky, haze * vec3(.42, .5, .42), smoothstep(bank + .03, bank - .05, r.y) * .75);
          vec3 body2 = mix(vec3(.07, .15, .13), vec3(.012, .04, .055), smoothstep(.1, 1.5, deep)) * mix(1., .3, night);
          vec3 c = mix(body2, sky, clamp(edge, 0., .68));
          // The sun or moon breaks up on the ripples into a trail of glints
          float glint = soft(p * vec2(5., 5.) + vec2(uTime * .8, -uTime * .5)) * soft(p * 11. - uTime * .9);
          c += glare * pow(max(0., dot(r, body)), 60.) * smoothstep(.24, .5, glint) * mix(1.5, .5, night);
          c += glare * smoothstep(.035, 0., abs(a - b)) * smoothstep(.45, .8, soft(p * .4 + uTime * .1)) * mix(.16, .05, night);
          float foam = smoothstep(.13 + .07 * sin(uTime * .9 + a * 7.), .02, deep) + ring;
          c = mix(c, mix(low, vec3(1.), .4) * mix(.85, .5, night), clamp(foam, 0., 1.) * .55);
          float far = distance(cameraPosition, at) * thick;
          c = mix(haze, c, exp(-far * far));
          gl_FragColor = vec4(c, mix(.55, .93, smoothstep(0., .8, deep + foam * .5)));
        }`,
    }));
    this.mesh.position.y = WATER;
  }

  tint(low: THREE.Color, top: THREE.Color, glare: THREE.Color, body: THREE.Vector3, fog: THREE.FogExp2, night: number) {
    const u = this.mesh.material.uniforms;
    u.low.value.copy(low);
    u.top.value.copy(top);
    u.glare.value.copy(glare);
    u.body.value.copy(body);
    u.haze.value.copy(fog.color);
    u.thick.value = fog.density;
    u.night.value = night;
  }

  ripple(x: number, z: number, strong = 1) {
    this.rings[this.next++ % RINGS].set(x, z, shared.uTime.value, strong);
  }
}

type Mote = { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; size: number; grow?: number; life: number; color: string; fall?: number; drag?: number; wander?: number; alpha?: number; floor?: number };

/** Sparks, smoke, chips, splashes and fireflies. All of them are square dots that thin out as they fade. */
export class Motes {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private live: (Mote & { age: number; c: THREE.Color })[] = [];
  private pos: THREE.BufferAttribute;
  private col: THREE.BufferAttribute;
  private how: THREE.BufferAttribute;

  constructor(private max = 700) {
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
    this.how = new THREE.BufferAttribute(new Float32Array(max * 2), 2);
    geo.setAttribute("position", this.pos);
    geo.setAttribute("color", this.col);
    geo.setAttribute("how", this.how);
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { scale: { value: 400 }, haze: { value: new THREE.Color() }, thick: { value: 0 } },
      vertexShader: "attribute vec3 color; attribute vec2 how; varying vec3 c; varying float a, far, wide; uniform float scale; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); c = color; a = how.y; far = -m.z; wide = max(1., how.x * scale / -m.z); gl_PointSize = wide; gl_Position = projectionMatrix * m; }",
      fragmentShader: `varying vec3 c; varying float a, far, wide; uniform vec3 haze; uniform float thick; ${DOTS}
        void main(){ float r = wide > 4. ? length(gl_PointCoord - .5) * 2. : 0.; if (dots(gl_FragCoord.xy) > a * (1. - r * r)) discard; float f = far * thick; gl_FragColor = vec4(mix(haze, c, exp(-f * f)), 1.); }`,
    }));
    this.points.frustumCulled = false;
  }

  add(m: Mote) {
    if (this.live.length < this.max) this.live.push({ ...m, age: 0, c: new THREE.Color(m.color) });
  }

  step(dt: number, scale: number, fog: THREE.FogExp2) {
    const t = shared.uTime.value;
    let n = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i];
      m.age += dt;
      if (m.age >= m.life) { this.live[i] = this.live[this.live.length - 1]; this.live.pop(); continue; }
      const drag = Math.exp(-(m.drag ?? 0) * dt);
      m.vx = (m.vx ?? 0) * drag + (noise(m.y * 0.9 + t * 0.7, i * 0.37) - 0.5) * (m.wander ?? 0) * dt;
      m.vz = (m.vz ?? 0) * drag + (noise(m.y * 0.9 + t * 0.7, i * 0.37 + 50) - 0.5) * (m.wander ?? 0) * dt;
      m.vy = (m.vy ?? 0) * drag - (m.fall ?? 0) * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      if (m.floor !== undefined && m.y < m.floor) { m.y = m.floor; m.vx *= 0.4; m.vz *= 0.4; m.vy *= -0.3; }
    }
    for (const m of this.live) {
      const k = m.age / m.life;
      this.pos.setXYZ(n, m.x, m.y, m.z);
      this.col.setXYZ(n, m.c.r, m.c.g, m.c.b);
      this.how.setXY(n, m.size + (m.grow ?? 0) * k, (m.alpha ?? 1) * Math.min(1, k * 8) * Math.min(1, (1 - k) * 1.8));
      n++;
    }
    this.pos.needsUpdate = this.col.needsUpdate = this.how.needsUpdate = true;
    this.points.geometry.setDrawRange(0, n);
    const u = this.points.material.uniforms;
    u.scale.value = scale;
    u.haze.value.copy(fog.color);
    u.thick.value = fog.density;
  }
}

/** The banner's own flame, on a card that turns to face you. */
export class Flames {
  private canvas = document.createElement("canvas");
  private ctx: CanvasRenderingContext2D;
  private img: ImageData;
  private map: THREE.CanvasTexture;
  private paint: THREE.MeshBasicMaterial;
  private cards: THREE.Mesh[] = [];
  private last = 0;

  constructor(private scene: THREE.Scene) {
    this.canvas.width = FLAME_W;
    this.canvas.height = FLAME_H;
    this.ctx = this.canvas.getContext("2d")!;
    this.img = this.ctx.createImageData(FLAME_W, FLAME_H);
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.magFilter = this.map.minFilter = THREE.NearestFilter;
    this.map.generateMipmaps = false;
    this.paint = new THREE.MeshBasicMaterial({ map: this.map, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, fog: false });
    this.paint.color.setScalar(1.35);
  }

  add(x: number, y: number, z: number, tall: number) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(tall * (FLAME_W / FLAME_H), tall).translate(0, tall / 2, 0), this.paint);
    card.position.set(x, y, z);
    this.scene.add(card);
    this.cards.push(card);
    return card;
  }

  step(time: number, eye: THREE.Vector3) {
    for (const c of this.cards) c.rotation.y = Math.atan2(eye.x - c.position.x, eye.z - c.position.z);
    if (time - this.last < 0.06 && time > this.last) return;
    this.last = time;
    burn(this.img.data, time, 1);
    this.ctx.putImageData(this.img, 0, 0);
    this.map.needsUpdate = true;
  }
}

/** Soft light in the air around a flame or a lantern. */
export class Halos {
  private map: THREE.CanvasTexture;
  private all: { sprite: THREE.Sprite; power: number; day: number }[] = [];
  constructor(private scene: THREE.Scene) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgb(255 170 80 / 1)");
    for (let i = 1; i <= 12; i++) g.addColorStop(i / 12, `rgb(255 ${150 - i * 3} ${64 - i * 2} / ${((1 - i / 12) ** 3.2 * 0.75).toFixed(4)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
  }
  add(at: THREE.Vector3, size: number, power: number, day = 0.15) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sprite.position.copy(at);
    sprite.scale.setScalar(size);
    this.scene.add(sprite);
    const halo = { sprite, power, day };
    this.all.push(halo);
    return halo;
  }
  step(night: number, time: number) {
    this.all.forEach((h, i) => { h.sprite.material.opacity = h.power * mix(h.day, 1, night) * (0.88 + noise(time * 3, i * 7) * 0.24); });
  }
}
