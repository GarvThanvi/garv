import * as THREE from "three";

/** What happens between the drawn world and the screen: glow, sun shafts, soft contact shadows, dark edges, and the banner's dots. */

const vertexShader = "void main(){ gl_Position = vec4(position.xy, 0., 1.); }";
const SOFT = 0.25; // the glow is worked out at a quarter of the size

export class Lens {
  readonly target: THREE.WebGLRenderTarget;
  private soft: THREE.WebGLRenderTarget[];
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sheet = new THREE.PlaneGeometry(2, 2);
  private bright: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private smear: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private last: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private spot = new THREE.Vector3();

  constructor(private renderer: THREE.WebGLRenderer, near: number, far: number) {
    // Some phones can't draw into anything finer than ordinary colour
    const gl = renderer.getContext();
    const fine = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    const type = fine ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4) });
    this.soft = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }));
    const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) => new THREE.Mesh(this.sheet, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader, fragmentShader }));
    const color = { value: this.target.texture };
    const depth = { value: this.target.depthTexture };

    // The brightest parts, and in the alpha how much open sky there is around the sun
    this.bright = pass({ color, depth, sun: { value: new THREE.Vector2() }, aspect: { value: 1 }, shafts: { value: 0 } }, `uniform sampler2D color, depth; uniform vec2 sun; uniform float aspect, shafts;
      void main(){
        ivec2 size = textureSize(color, 0), p = ivec2(gl_FragCoord.xy * ${(1 / SOFT).toFixed(1)});
        vec3 c = vec3(0.); float open = 0.;
        for (int i = 0; i < 4; i++) {
          ivec2 q = min(p + ivec2(i & 1, i >> 1) * 2 - 1, size - 1);
          vec3 k = min(texelFetch(color, q, 0).rgb, vec3(4.));
          float m = max(k.r, max(k.g, k.b));
          c += k * max(0., m - .85) / (m + 1e-4);
          open += step(.99999, texelFetch(depth, q, 0).r);
        }
        vec2 away = (vec2(p) / vec2(size) - sun) * vec2(aspect, 1.);
        gl_FragColor = vec4(c * .25, open * .25 * exp(-dot(away, away) * 7.) * shafts);
      }`);
    // Colour is blurred along one line, then the other. The open sky is drawn out away from the sun, twice.
    this.smear = pass({ from: { value: null }, way: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector2() }, pull: { value: 0 } }, `uniform sampler2D from; uniform vec2 way, sun; uniform float pull;
      void main(){
        vec2 px = 1. / vec2(textureSize(from, 0)), at = gl_FragCoord.xy * px;
        vec3 c = texture2D(from, at).rgb * .2;
        for (int i = 0; i < 3; i++) {
          vec2 o = way * px * (float(i) * 2.1 + 1.4);
          c += (texture2D(from, at + o).rgb + texture2D(from, at - o).rgb) * (i == 0 ? .2 : i == 1 ? .13 : .07);
        }
        float a = 0.; vec2 step1 = (sun - at) * pull / 8.;
        for (int i = 0; i < 8; i++) a += texture2D(from, at + step1 * float(i)).a;
        gl_FragColor = vec4(c, a / 8.);
      }`);
    this.last = pass({ color, depth, soft: { value: this.soft[0].texture }, near: { value: near }, far: { value: far }, tint: { value: new THREE.Color() }, rich: { value: 1 } }, `uniform sampler2D color, depth, soft; uniform float near, far, rich; uniform vec3 tint;
      const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
      ivec2 size;
      // One over the distance. Flat surfaces are straight lines in this, whichever way they face.
      float inv(ivec2 p){ float d = texelFetch(depth, clamp(p, ivec2(0), size - 1), 0).r; return (far - d * (far - near)) / (near * far); }
      float hollow(ivec2 p, ivec2 o, float w){ float x = ((inv(p + o) + inv(p - o)) * .5 - w) / w; return smoothstep(.002, .03, x) * smoothstep(.16, .05, x); }
      void main(){
        size = textureSize(depth, 0);
        ivec2 p = ivec2(gl_FragCoord.xy);
        vec3 c = texelFetch(color, p, 0).rgb;
        float w = inv(p), d = 1. / w, e = 0.;
        e = max(e, 1. / inv(p + ivec2(1, 0)) - d); e = max(e, 1. / inv(p - ivec2(1, 0)) - d);
        e = max(e, 1. / inv(p + ivec2(0, 1)) - d); e = max(e, 1. / inv(p - ivec2(0, 1)) - d);
        c *= 1. - .42 * smoothstep(.05, .2, e * w) * smoothstep(45., 8., d);
        if (rich > 0.) {
          int r = int(clamp(float(size.y) * .16 * w, 2., 14.)), q = max(1, r * 7 / 10);
          float dark = hollow(p, ivec2(r, 0), w) + hollow(p, ivec2(0, r), w) + hollow(p, ivec2(q, q), w) + hollow(p, ivec2(q, -q), w);
          c *= 1. - .13 * dark * smoothstep(40., 12., d);
          vec2 at = gl_FragCoord.xy / vec2(size);
          vec4 g = texture2D(soft, at);
          c += g.rgb * .55 + tint * g.a;
          vec2 off = at - .5;
          c *= 1. - dot(off, off) * .3;
        }
        float m = max(c.r, max(c.g, c.b)) + 1e-5;
        c *= (m < .62 ? m : .62 + .38 * (1. - exp(-(m - .62) / .38))) / m;
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
        c = mix(c, c * c * (3. - 2. * c), .07);
        float v = max(c.r, max(c.g, c.b)) + 1e-4;
        float s = v * 34.;
        float t = b[(p.y & 3) * 4 + (p.x & 3)];
        c *= (floor(s) + step((t + .5) / 16., fract(s))) / s;
        gl_FragColor = vec4(c, 1.);
      }`);
  }

  size(w: number, h: number, samples: number) {
    if (this.target.samples !== samples) { this.target.dispose(); this.target.samples = samples; }
    this.target.setSize(w, h);
    for (const s of this.soft) s.setSize(Math.max(1, Math.ceil(w * SOFT)), Math.max(1, Math.ceil(h * SOFT)));
    this.bright.material.uniforms.aspect.value = w / h;
  }

  /** Puts what was drawn into `target` on the screen. */
  show(rich: boolean, camera: THREE.PerspectiveCamera, toward: THREE.Vector3, tint: THREE.Color, night: number) {
    const { renderer: r, soft } = this;
    const u = this.last.material.uniforms;
    u.rich.value = rich ? 1 : 0;
    if (rich) {
      const spot = this.spot.copy(toward).transformDirection(camera.matrixWorldInverse);
      const ahead = -spot.z;
      spot.copy(toward).multiplyScalar(100).add(camera.position).project(camera);
      const sun = this.bright.material.uniforms.sun.value.set(spot.x * 0.5 + 0.5, spot.y * 0.5 + 0.5);
      const shafts = THREE.MathUtils.smoothstep(ahead, 0.25, 0.75);
      this.bright.material.uniforms.shafts.value = shafts;
      u.tint.value.copy(tint).multiplyScalar(night > 0.5 ? 0.9 : 0.42);
      this.draw(this.bright, soft[0]);
      const s = this.smear.material.uniforms;
      s.sun.value.copy(sun);
      s.from.value = soft[0].texture;
      s.way.value.set(1, 0);
      s.pull.value = shafts > 0 ? 0.85 : 0;
      this.draw(this.smear, soft[1]);
      s.from.value = soft[1].texture;
      s.way.value.set(0, 1);
      s.pull.value = shafts > 0 ? 0.11 : 0;
      this.draw(this.smear, soft[0]);
    }
    this.draw(this.last, null);
    r.setRenderTarget(null);
  }
  private draw(what: THREE.Object3D, to: THREE.WebGLRenderTarget | null) {
    this.renderer.setRenderTarget(to);
    this.renderer.render(what, this.flat);
  }

  close() {
    for (const t of [this.target, ...this.soft]) t.dispose();
    this.target.depthTexture?.dispose();
    for (const m of [this.bright, this.smear, this.last]) m.material.dispose();
    this.sheet.dispose();
  }
}
