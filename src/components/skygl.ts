import { glare, lookAt, middle, PAGE_STARS } from "./daylight";
import { BAYER, STEPS } from "./dither";
import type { Body } from "./orbit";

/**
 * The page's sky, drawn by the graphics chip. It matches paintPageSky and dither exactly, but costs the processor next
 * to nothing, so it keeps up with a 120 Hz phone. Everything is in the canvas's own large pixels, from the top left.
 */

const HEAD = "#version 300 es\nprecision highp float;\n";
const COVER = `${HEAD}void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;

const AIR = `${HEAD}uniform vec2 size;uniform vec3 top,mid,low;out vec4 o;
void main(){float y=1.-gl_FragCoord.y/size.y;o=vec4(y<.45?mix(top,mid,y/.45):mix(mid,low,(y-.45)/.55),1);}`;

// Each star is one instance: first as a dot (bright ones get four arms), then as the arc it has just swept
const STAR = `${HEAD}uniform vec2 size;uniform float turned,smear,strength;uniform bool arcs;in vec4 star;out vec4 tint;
void main(){
vec2 pole=vec2(size.x*.5,size.y*1.05);float radius=star.y*length(pole);float a=star.x+turned;bool swept=smear*radius>1.5;
vec2 p=floor(pole+vec2(cos(a),sin(a))*radius+.5);float height=min(1.,(1.-p.y/size.y)*2.5);
float alpha=(.16+star.z*.84)*strength*height;vec3 c=star.w>.5?vec3(1,.886,.769):vec3(.808,.863,1);
bool hide=height<=0.||p.y<0.||swept!=arcs;
if(arcs){float s=float((gl_VertexID+1)/2)/6.;alpha*=.65;float b=a-smear*(1.-s);p=pole+vec2(cos(b),sin(b))*radius;}
else{if(gl_VertexID>0){vec2 arm[4]=vec2[4](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1));p+=arm[gl_VertexID-1];alpha=.22*strength*height;hide=hide||star.z<=.75;}p+=.5;}
gl_PointSize=1.;vec2 q=p/size*2.-1.;gl_Position=hide?vec4(2,2,2,1):vec4(q.x,-q.y,0,1);tint=vec4(c*alpha,alpha);}`;
const TINT = `${HEAD}in vec4 tint;out vec4 o;void main(){o=tint;}`;

const HALO = `${HEAD}uniform vec2 size;uniform vec3 at;uniform vec4 color;uniform vec3 fall;out vec4 o;
void main(){float d=distance(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),at.xy);float t=clamp((d-at.z*.45)/(fall.z-at.z*.45),0.,1.);
float a=(t<.35?mix(fall.x,fall.y,t/.35):mix(fall.y,0.,(t-.35)/.65))*color.a;o=vec4(color.rgb*a,a);}`;

const list = (values: number[]) => values.map((v) => v.toFixed(5)).join();
const DITHER = `${HEAD}uniform sampler2D sky;uniform vec2 size;out vec4 o;
const float B[16]=float[16](${list(BAYER)});const float S[12]=float[12](${list(STEPS)});
void main(){ivec2 at=ivec2(gl_FragCoord.xy);int y=int(size.y)-1-at.y;vec3 c=texelFetch(sky,at,0).rgb;
float v=floor(max(c.r,max(c.g,c.b))*255.+.5);if(v<1.){o=vec4(0,0,0,1);return;}
int k=1;for(;k<11;k++)if(S[k]>=v)break;
float between=(v-S[k-1])/(S[k]-S[k-1]);o=vec4(c*(between>B[(y&3)*4+(at.x&3)]?S[k]:S[k-1])/v,1);}`;

export type PageSky = (hour: number, trail: number, up: Body[]) => void;

/** Sets the sky up ahead of time, so the first press doesn't stutter. Null where the graphics chip can't be used. */
export function glSky(canvas: HTMLCanvasElement): PageSky | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  const program = (vertex: string, fragment: string) => {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, "star");
    gl.linkProgram(made);
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
      return places.get(name)!;
    };
    return { made, at };
  };
  const air = program(COVER, AIR);
  const star = program(STAR, TINT);
  const halo = program(COVER, HALO);
  const finish = program(COVER, DITHER);

  if ([air, star, halo, finish].some(({ made }) => !gl.getProgramParameter(made, gl.LINK_STATUS))) return null;

  const stars = gl.createVertexArray();
  gl.bindVertexArray(stars);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(PAGE_STARS.flatMap((s) => [s.angle, s.radius, s.bright, s.warm ? 1 : 0])), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(0, 1);
  const none = gl.createVertexArray();

  // The sky is painted here first, then dithered onto the canvas
  const picture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, picture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const easel = gl.createFramebuffer();
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let w = 0;
  let h = 0;

  return (hour, trail, up) => {
    if (w !== canvas.width || h !== canvas.height) {
      w = canvas.width;
      h = canvas.height;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, easel);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      gl.viewport(0, 0, w, h);
    }
    const look = lookAt(hour);
    const use = (p: typeof air) => {
      gl.useProgram(p.made);
      gl.uniform2f(p.at("size"), w, h);
    };
    const color = (place: WebGLUniformLocation, [r, g, b]: number[]) => gl.uniform3f(place, r / 255, g / 255, b / 255);

    gl.bindFramebuffer(gl.FRAMEBUFFER, easel);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(none);
    use(air);
    color(air.at("top"), look.top);
    color(air.at("mid"), middle(look));
    color(air.at("low"), look.low);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    if (look.stars > 0) {
      use(star);
      gl.bindVertexArray(stars);
      gl.uniform1f(star.at("turned"), (hour / 24) * Math.PI * 2);
      gl.uniform1f(star.at("smear"), (trail / 24) * Math.PI * 2);
      gl.uniform1f(star.at("strength"), look.stars);
      gl.uniform1i(star.at("arcs"), 0);
      gl.drawArraysInstanced(gl.POINTS, 0, 5, PAGE_STARS.length);
      gl.uniform1i(star.at("arcs"), 1);
      gl.drawArraysInstanced(gl.LINES, 0, 12, PAGE_STARS.length);
      gl.bindVertexArray(none);
    }
    for (const body of up) {
      if (!body.lifted) continue; // while it's in the banner, so is its glow
      const [r, g, b] = glare(body);
      use(halo);
      gl.uniform3f(halo.at("at"), body.x, body.y, body.r);
      gl.uniform4f(halo.at("color"), r / 255, g / 255, b / 255, body.lifted);
      gl.uniform3f(halo.at("fall"), body.sun ? 0.6 : 0.26, body.sun ? 0.18 : 0.08, body.r * (body.sun ? 7.8 : 5.75));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    use(finish);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
