import { fragmentSource, VERTEX } from "./glsl";
import type { Look } from "../types";

/**
 * Uniform values by name. A number sets a float, two numbers a vec2,
 * and twelve numbers a vec3[4] (the four palette colors).
 */
export type Uniforms = Record<string, number | readonly number[]>;

export type TextureName = "u_mask" | "u_img";
const UNITS: Record<TextureName, number> = { u_mask: 0, u_img: 1 };

type Program = { program: WebGLProgram; locations: Map<string, WebGLUniformLocation | null> };

export type Precision = "lowp" | "mediump" | "highp";

/**
 * A small WebGL 2 renderer: one full-screen triangle, one fragment shader per
 * look. Programs are compiled once and cached, so changing a setting only
 * updates uniforms. It knows nothing about React or the interface.
 */
export class ShaderRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private programs = new Map<string, Program>();
  private vao: WebGLVertexArrayObject | null = null;
  private buffer: WebGLBuffer | null = null;
  private readonly preserve: boolean;
  /** Mask (text or shape) on unit 0 and the uploaded image on unit 1. */
  private textures: Record<TextureName, { tex: WebGLTexture | null; version: number; source: TexImageSource | null }> = {
    u_mask: { tex: null, version: -1, source: null },
    u_img: { tex: null, version: -1, source: null },
  };
  /** Textures kept on the GPU between draws, for a renderer shared by many cards. */
  private kept = new Map<string, WebGLTexture | null>();
  /** Set when WebGL 2 is unavailable or the context is lost and not yet back. */
  error: string | null = null;
  onRestore: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, opts: { preserveDrawingBuffer?: boolean } = {}) {
    this.canvas = canvas;
    this.preserve = !!opts.preserveDrawingBuffer;
    canvas.addEventListener("webglcontextlost", this.handleLost);
    canvas.addEventListener("webglcontextrestored", this.handleRestored);
    this.init();
  }

  get ready() {
    return !!this.gl && !this.error;
  }

  private init() {
    const gl = this.canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: this.preserve,
      powerPreference: "high-performance",
    });
    if (!gl) {
      this.error = "This browser can't run live shaders: WebGL 2 is turned off or not supported. Try a current version of Chrome, Safari, Firefox or Edge.";
      return;
    }
    this.gl = gl;
    this.error = null;
    this.programs.clear();
    this.kept.clear();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Re-upload textures after a context restore.
    (Object.keys(this.textures) as TextureName[]).forEach((n) => {
      const t = this.textures[n];
      t.tex = null;
      this.upload(n, t.source);
    });
  }

  private upload(name: TextureName, source: TexImageSource | null) {
    const gl = this.gl;
    if (!gl) return;
    const t = this.textures[name];
    if (!t.tex) t.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + UNITS[name]);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Set a texture's picture. Only re-uploads when the version changes. */
  setTexture(name: TextureName, source: TexImageSource | null, version: number) {
    const t = this.textures[name];
    t.source = source;
    if (t.version === version && t.tex) return;
    t.version = version;
    this.upload(name, source);
  }

  /**
   * Like setTexture, but keeps every version on the GPU, so cards that take
   * turns on one renderer don't upload their pictures again each frame.
   */
  keepTexture(name: TextureName, source: TexImageSource | null, version: number) {
    const t = this.textures[name];
    const key = `${name}:${version}`;
    t.source = source;
    t.version = version;
    const kept = this.kept.get(key);
    if (kept) {
      t.tex = kept;
      return;
    }
    t.tex = null;
    this.upload(name, source);
    if (t.tex) this.kept.set(key, t.tex);
  }

  /** Free a texture kept by keepTexture. */
  dropTexture(name: TextureName, version: number) {
    const key = `${name}:${version}`;
    const tex = this.kept.get(key);
    if (!tex) return;
    this.kept.delete(key);
    if (this.textures[name].tex === tex) this.textures[name] = { tex: null, version: -1, source: null };
    this.gl?.deleteTexture(tex);
  }

  private handleLost = (e: Event) => {
    e.preventDefault();
    this.error = "The graphics card reset. Restoring the preview…";
    this.gl = null;
    this.programs.clear();
  };

  private handleRestored = () => {
    this.init();
    this.onRestore?.();
  };

  private compile(gl: WebGL2RenderingContext, type: number, src: string) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`Shader didn't compile: ${log}`);
    }
    return sh;
  }

  private program(look: Look, precision: Precision): Program | null {
    const gl = this.gl;
    if (!gl) return null;
    const key = `${look}:${precision}`;
    const cached = this.programs.get(key);
    if (cached) return cached;
    const vs = this.compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = this.compile(gl, gl.FRAGMENT_SHADER, fragmentSource(look, precision));
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "a_pos");
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Shader didn't link: ${log}`);
    }
    const entry = { program, locations: new Map<string, WebGLUniformLocation | null>() };
    this.programs.set(key, entry);
    return entry;
  }

  /** Size the drawing buffer in device pixels. */
  resize(width: number, height: number) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  render(look: Look, precision: Precision, uniforms: Uniforms) {
    const gl = this.gl;
    if (!gl || this.error) return false;
    let p: Program | null;
    try {
      p = this.program(look, precision);
    } catch (err) {
      this.error = "This effect couldn't start on your graphics card.";
      console.error(err);
      return false;
    }
    if (!p) return false;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(p.program);
    gl.bindVertexArray(this.vao);
    (Object.keys(UNITS) as TextureName[]).forEach((n) => {
      if (!this.textures[n].tex) this.upload(n, this.textures[n].source);
      gl.activeTexture(gl.TEXTURE0 + UNITS[n]);
      gl.bindTexture(gl.TEXTURE_2D, this.textures[n].tex);
      let loc = p!.locations.get(n);
      if (loc === undefined) {
        loc = gl.getUniformLocation(p!.program, n);
        p!.locations.set(n, loc);
      }
      if (loc) gl.uniform1i(loc, UNITS[n]);
    });
    const all: Uniforms = { ...uniforms, u_res: [this.canvas.width, this.canvas.height] };
    for (const name in all) {
      let loc = p.locations.get(name);
      if (loc === undefined) {
        loc = gl.getUniformLocation(p.program, name);
        p.locations.set(name, loc);
      }
      if (!loc) continue;
      const v = all[name];
      if (typeof v === "number") gl.uniform1f(loc, v);
      else if (v.length === 2) gl.uniform2f(loc, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(loc, v[0], v[1], v[2]);
      else if (v.length === 4) gl.uniform4f(loc, v[0], v[1], v[2], v[3]);
      else gl.uniform3fv(loc, v as number[]);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  /** Free GPU memory. Pass releaseContext=false if the same canvas may be drawn into again. */
  dispose(releaseContext = true) {
    this.canvas.removeEventListener("webglcontextlost", this.handleLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleRestored);
    const gl = this.gl;
    if (gl) {
      this.kept.forEach((tex) => gl.deleteTexture(tex));
      this.kept.clear();
      this.programs.forEach((p) => gl.deleteProgram(p.program));
      (Object.keys(this.textures) as TextureName[]).forEach((n) => {
        if (this.textures[n].tex) gl.deleteTexture(this.textures[n].tex);
        this.textures[n].tex = null;
      });
      if (this.buffer) gl.deleteBuffer(this.buffer);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (releaseContext) gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    this.programs.clear();
    this.gl = null;
  }
}
