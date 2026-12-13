/**
 * The runtime that ships inside exported code. Plain browser JavaScript, no
 * dependencies, mirroring the app's renderer (ShaderCanvas + mask.ts) so an
 * export looks exactly like the preview. Kept free of backticks and dollar-brace
 * so it can live in a template string.
 */
export const RUNTIME = String.raw`function mountShader(target, config) {
  var canvas = document.createElement("canvas");
  canvas.style.cssText = "display:block;width:100%;height:100%";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", config.label || "Animated shader");
  target.appendChild(canvas);

  var gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) {
    // No WebGL 2: show a still gradient in the same colors instead.
    target.style.background = config.fallback;
    return { play: function () {}, pause: function () {}, destroy: function () { canvas.remove(); } };
  }

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader didn't compile");
    return s;
  }
  var program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, config.vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, config.fragment));
  gl.bindAttribLocation(program, 0, "a_pos");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Shader didn't link");
  gl.useProgram(program);

  // One triangle that covers the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  var locations = {};
  function set(name, v) {
    if (!(name in locations)) locations[name] = gl.getUniformLocation(program, name);
    var l = locations[name];
    if (!l) return;
    if (typeof v === "number") gl.uniform1f(l, v);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else if (v.length === 4) gl.uniform4f(l, v[0], v[1], v[2], v[3]);
    else gl.uniform3fv(l, v);
  }
  for (var k in config.uniforms) set(k, config.uniforms[k]);

  // Textures: 0 is the text or shape mask, 1 is the image.
  function texture(unit, name) {
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    return t;
  }
  function upload(unit, t, source) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }
  var maskTex = texture(0, "u_mask");
  var imageTex = texture(1, "u_img");
  var maskCanvas = document.createElement("canvas");

  function drawMask() {
    var m = config.mask;
    if (!m) return;
    var w = canvas.width, h = canvas.height;
    maskCanvas.width = w;
    maskCanvas.height = h;
    var ctx = maskCanvas.getContext("2d");
    ctx.fillStyle = "#fff";
    if (m.kind === "type") {
      var lines = (m.text || " ").split("\n");
      var px = (m.size / 100) * h;
      var spacing = m.letterSpacing / 1000;
      ctx.font = m.weight + " " + px + "px " + m.stack;
      var widest = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width + spacing * px * Math.max(0, l.length - 1); }));
      if (widest > w * 0.9) px *= (w * 0.9) / widest; // long words shrink to fit
      ctx.font = m.weight + " " + px + "px " + m.stack;
      ctx.textAlign = m.align;
      ctx.textBaseline = "middle";
      if ("letterSpacing" in ctx) ctx.letterSpacing = spacing * px + "px";
      var lead = (m.lineHeight / 100) * px;
      var y0 = (m.y / 100) * h - ((lines.length - 1) * lead) / 2;
      lines.forEach(function (l, i) { ctx.fillText(l, (m.x / 100) * w, y0 + i * lead); });
    } else {
      var base = (Math.min(w, h) * m.size) / 200;
      var ratio = Math.max(0.2, m.proportion / 100);
      var rw = base * Math.sqrt(ratio), rh = base / Math.sqrt(ratio);
      var soft = (base * m.softness) / 100;
      var shift = soft > 0 ? w * 4 : 0; // soft edges come from a blurred shadow
      if (soft > 0) { ctx.shadowColor = "#fff"; ctx.shadowBlur = soft * 2; ctx.shadowOffsetX = shift; }
      ctx.translate((m.x / 100) * w - shift, (m.y / 100) * h);
      ctx.rotate((m.rotation * Math.PI) / 180);
      ctx.beginPath();
      shapePath(ctx, m.shape, rw, rh, m);
      ctx.fill("evenodd");
    }
    upload(0, maskTex, maskCanvas);
  }

  function shapePath(ctx, kind, rw, rh, o) {
    var r = (Math.min(rw, rh) * o.radius) / 100;
    function poly(pts) {
      var n = pts.length, a = pts[n - 1], b = pts[0];
      ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      for (var i = 0; i < n; i++) { var p = pts[i], q = pts[(i + 1) % n]; ctx.arcTo(p[0], p[1], q[0], q[1], r * 0.6); }
      ctx.closePath();
    }
    function ring(n, k) {
      var pts = [];
      for (var i = 0; i < n; i++) { var a = (i / n) * Math.PI * 2 - Math.PI / 2, s = k(i); pts.push([Math.cos(a) * rw * s, Math.sin(a) * rh * s]); }
      return pts;
    }
    var sides = Math.max(3, Math.round(o.sides));
    if (kind === "rectangle") ctx.rect(-rw, -rh, rw * 2, rh * 2);
    else if (kind === "rounded") ctx.roundRect(-rw, -rh, rw * 2, rh * 2, Math.max(r, Math.min(rw, rh) * 0.05));
    else if (kind === "circle") ctx.arc(0, 0, Math.min(rw, rh), 0, Math.PI * 2);
    else if (kind === "ellipse") ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
    else if (kind === "triangle") poly([[0, -rh], [rw, rh], [-rw, rh]]);
    else if (kind === "polygon") poly(ring(sides, function () { return 1; }));
    else if (kind === "star") poly(ring(sides * 2, function (i) { return i % 2 ? Math.max(0.1, o.inner / 100) : 1; }));
    else if (kind === "ring") {
      var k = Math.max(0.05, Math.min(0.95, o.inner / 100));
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, rw * k, rh * k, 0, Math.PI * 2, 0, true);
    } else if (kind === "blob") {
      var n = 8;
      var at = function (i) {
        var a = (i / n) * Math.PI * 2, s = 1 + 0.2 * Math.sin(i * 2.3 + 0.6) + 0.12 * Math.cos(i * 3.7);
        return [Math.cos(a) * rw * s, Math.sin(a) * rh * s];
      };
      var f = at(0), l = at(n - 1);
      ctx.moveTo((f[0] + l[0]) / 2, (f[1] + l[1]) / 2);
      for (var i = 0; i < n; i++) { var p = at(i), q = at((i + 1) % n); ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
      ctx.closePath();
    }
  }

  // Image: fitted the same way as in Shader Palette.
  var image = null;
  function imageRect() {
    var s = config.image, ia = image.width / image.height, ca = canvas.width / canvas.height, w = 1, h = 1;
    if (s.fit === "cover") { if (ia > ca) w = ia / ca; else h = ca / ia; }
    else if (s.fit === "contain") { if (ia > ca) h = ca / ia; else w = ia / ca; }
    w *= s.zoom; h *= s.zoom;
    return [0.5 - w / 2 + s.x / 100, 0.5 - h / 2 - s.y / 100, w, h];
  }
  if (config.image && config.image.src) {
    var img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function () { image = img; upload(1, imageTex, img); set("u_imgOn", 1); draw(); };
    img.src = config.image.src;
  }

  // Motion. Seamless loops wrap, so the last frame flows into the first.
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var playing = config.animate && !reduce;
  var elapsed = 0, last = 0, visible = true, pointer = null, raf = 0;
  function phase() {
    if (!config.animate) return 0.12;
    var p = elapsed / config.loopSeconds;
    return config.seamless ? p - Math.floor(p) : p % 1000;
  }
  function draw() {
    var w = canvas.width, h = canvas.height, min = Math.max(1, Math.min(w, h));
    gl.viewport(0, 0, w, h);
    set("u_res", [w, h]);
    set("u_phase", phase());
    set("u_mouseOn", config.mouse && pointer ? 1 : 0);
    set("u_mouse", pointer ? [((pointer[0] - 0.5) * w * 2) / min, ((0.5 - pointer[1]) * h * 2) / min] : [0, 0]);
    if (image) set("u_imgRect", imageRect());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    if (playing && visible && !document.hidden) { elapsed += dt; draw(); }
  }
  raf = requestAnimationFrame(frame);

  var resize = new ResizeObserver(function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    drawMask();
    draw();
  });
  resize.observe(canvas);
  var seen = new IntersectionObserver(function (e) { visible = e[0].isIntersecting; });
  seen.observe(canvas);
  if (config.mask && config.mask.kind === "type" && document.fonts) {
    document.fonts.load(config.mask.weight + " 64px '" + config.mask.font + "'").then(function () { drawMask(); draw(); }, function () {});
  }
  function move(e) {
    var r = canvas.getBoundingClientRect();
    pointer = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    if (!playing) draw();
  }
  function leave() { pointer = null; if (!playing) draw(); }
  if (config.mouse) { canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerleave", leave); }

  return {
    play: function () { if (config.animate) playing = true; },
    pause: function () { playing = false; },
    destroy: function () {
      cancelAnimationFrame(raf);
      resize.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      var lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      canvas.remove();
    },
  };
}`;
