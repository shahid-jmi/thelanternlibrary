import {
  CHINAR_MAIN_VEINS,
  CHINAR_OUTLINE,
  CHINAR_SIDE_VEINS,
  CHINAR_STALK,
} from '@/app/lib/chinar';

export interface LeafPose {
  x: number;
  y: number;
  /** Half the leaf's width, in px. */
  size: number;
  /** 0 is rust, 1 is gold. */
  tint: number;
  rotation: [number, number, number];
}

export interface LeafRenderer {
  draw: (width: number, height: number, leaves: LeafPose[]) => void;
  dispose: () => void;
}

const TEXTURE_SIZE = 512;
const GRID = 20;

// Bends a flat grid into a curled leaf, then turns it and places it in px.
const VERTEX = `#version 300 es
in vec2 corner;
uniform vec2 canvasSize, position;
uniform vec3 rotation;
uniform float size;
out vec2 uv;
out vec3 surface;
void main() {
  uv = corner * .5 + .5;
  vec3 v = vec3(corner.x, -corner.y, 0.);
  v.z = 1.3 * (.34 * corner.x * corner.x - .22 * corner.y * corner.y)
    + .07 * sin(corner.x * 5. + corner.y * 3.) * length(corner);
  vec3 c = cos(rotation), s = sin(rotation);
  v = vec3(v.x, c.x * v.y - s.x * v.z, s.x * v.y + c.x * v.z);
  v = vec3(c.y * v.x + s.y * v.z, v.y, -s.y * v.x + c.y * v.z);
  v = vec3(c.z * v.x - s.z * v.y, s.z * v.x + c.z * v.y, v.z);
  surface = v;
  vec2 p = position + vec2(v.x, -v.y) * size / (1. - v.z * .22);
  gl_Position = vec4(p.x / canvasSize.x * 2. - 1., 1. - p.y / canvasSize.y * 2., -v.z * .3, 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 surface;
uniform sampler2D leaf;
uniform float tint;
out vec4 color;
void main() {
  vec4 c = texture(leaf, uv);
  float edge = clamp((c.a - .45) / max(fwidth(c.a), .02) + .5, 0., 1.);
  vec3 n = normalize(cross(dFdx(surface), dFdy(surface)));
  if (edge < .02) discard;
  if (n.z < 0.) n = -n;
  float light = max(dot(n, normalize(vec3(-.5, .65, .75))), 0.);
  float shine = pow(max(dot(n, normalize(vec3(-.25, .35, 1.))), 0.), 24.);
  vec3 rgb = mix(c.rgb / c.a, vec3(.80, .53, .17), tint);
  if (!gl_FrontFacing) rgb = mix(rgb, vec3(.72, .5, .3), .35);
  rgb = rgb * (.5 + .72 * light) + vec3(1., .8, .5) * shine * .13;
  color = vec4(rgb * edge, edge);
}`;

/** The leaf's autumn colours and veins, painted once and wrapped onto every leaf. */
function paintLeaf(): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const half = TEXTURE_SIZE / 2;
  ctx.setTransform(half * 0.86, 0, 0, half * 0.86, half, half * 0.93);
  ctx.lineCap = 'round';

  ctx.strokeStyle = '#8a4a20';
  ctx.lineWidth = 0.03;
  ctx.stroke(new Path2D(CHINAR_STALK));

  const blade = new Path2D(CHINAR_OUTLINE);
  const autumn = ctx.createRadialGradient(0, 0.42, 0.05, 0, 0.2, 1.15);
  autumn.addColorStop(0, '#d99a35');
  autumn.addColorStop(0.4, '#c4602a');
  autumn.addColorStop(0.75, '#9c3420');
  autumn.addColorStop(1, '#6e1f16');
  ctx.fillStyle = autumn;
  ctx.fill(blade);
  ctx.clip(blade);

  ctx.strokeStyle = 'rgba(245, 200, 120, 0.5)';
  ctx.lineWidth = 0.008;
  ctx.stroke(new Path2D(CHINAR_SIDE_VEINS));
  ctx.strokeStyle = 'rgba(248, 208, 130, 0.85)';
  ctx.lineWidth = 0.016;
  ctx.stroke(new Path2D(CHINAR_MAIN_VEINS));
  return canvas;
}

/** Two triangles per grid cell, as x,y pairs from -1 to 1. */
function gridVertices(): Float32Array {
  const points: number[] = [];
  const add = (i: number, j: number) => points.push((i / GRID) * 2 - 1, (j / GRID) * 2 - 1);
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      add(i, j);
      add(i + 1, j);
      add(i, j + 1);
      add(i + 1, j);
      add(i + 1, j + 1);
      add(i, j + 1);
    }
  }
  return new Float32Array(points);
}

/** Draws Chinar leaves onto a canvas. Returns null where WebGL2 isn't available. */
export function createLeafRenderer(canvas: HTMLCanvasElement): LeafRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return null;
  const dispose = () => gl.getExtension('WEBGL_lose_context')?.loseContext();

  const texture = paintLeaf();
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!texture || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }
  gl.useProgram(program);

  const vertices = gridVertices();
  const corner = gl.getAttribLocation(program, 'corner');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const canvasSize = uniform('canvasSize');
  const position = uniform('position');
  const rotation = uniform('rotation');
  const size = uniform('size');
  const tint = uniform('tint');

  return {
    dispose,
    draw(width, height, leaves) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      // Setting a canvas size reallocates it, so only do it on a real change.
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        gl.viewport(0, 0, pixelWidth, pixelHeight);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(canvasSize, width, height);
      for (const leaf of leaves) {
        gl.uniform2f(position, leaf.x, leaf.y);
        gl.uniform3f(rotation, ...leaf.rotation);
        gl.uniform1f(size, leaf.size);
        gl.uniform1f(tint, leaf.tint);
        gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 2);
      }
    },
  };
}
