"use client";

import { useEffect, useRef } from "react";

type Props = {
  src: string;
  alt: string;
  /** How much fabric a pinch gathers, 0 (a point) to 1 (a fistful). */
  gather?: number;
  /** How strong the satin's sheen is, 0 (matte cotton) to 1. */
  sheen?: number;
  className?: string;
};

// The cloth: a grid of points, each joined to its neighbours by sticks that keep their length.
const COLS = 56;
const ROWS = 40;

const VERT = `#version 300 es
in vec2 aPos;
in vec2 aUv;
in vec3 aNormal;
in float aLift;
uniform vec2 uRes;
out vec2 vUv;
out vec3 vNormal;
out float vLift;
void main() {
  vUv = aUv;
  vNormal = aNormal;
  vLift = aLift;
  gl_Position = vec4(aPos / uRes * 2.0 - 1.0, 0.0, 1.0);
  gl_Position.y = -gl_Position.y;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vNormal;
in float vLift;
uniform sampler2D uImage;
uniform vec2 uSize;
uniform vec2 uSheet;
uniform float uSheen;
uniform float uShadow;
out vec4 outColor;
void main() {
  // The photo, cut to cover the sheet.
  float sa = uSheet.x / uSheet.y, ia = uSize.x / max(uSize.y, 1.0);
  vec2 s = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
  vec3 col = texture(uImage, (vUv - 0.5) * s + 0.5).rgb;
  if (uShadow > 0.5) { outColor = vec4(0.0, 0.0, 0.0, 0.22 * clamp(vLift / 60.0, 0.0, 1.0) + 0.08); return; }
  vec3 n = normalize(vNormal);
  vec3 l = normalize(vec3(-0.45, -0.55, 0.7));
  float flat_ = l.z;
  float diffuse = max(0.0, dot(n, l));
  // Soft light, as on fabric: folds shade gently and never go black.
  float shade = clamp(0.74 + 0.3 * diffuse / flat_, 0.5, 1.18);
  // Satin: a broad soft highlight that slides along the folds, plus a cool rim where the cloth turns away.
  vec3 h = normalize(l + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(0.0, dot(n, h)), 18.0);
  float base = pow(h.z, 18.0);
  float sheen = max(0.0, spec - base * 0.98) * 1.3 + pow(1.0 - n.z, 3.0) * 0.3;
  vec3 c = col * shade + vec3(1.0, 0.97, 0.93) * sheen * uSheen;
  outColor = vec4(c, 1.0);
}`;

/**
 * A photo printed on satin. Press and hold anywhere to pinch the fabric: it gathers toward your fingers and
 * lifts, the cloth around it folding into ridges that catch the light. Drag to pull it about; let go and it
 * drops back and settles flat, the last ripples running out to the edges.
 */
export function Satin({ src, alt, gather = 0.6, sheen = 0.8, className = "" }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const settings = useRef({ gather, sheen });
  useEffect(() => {
    settings.current = { gather, sheen };
  });

  useEffect(() => {
    const el = canvas.current!;
    const gl = el.getContext("webgl2", { antialias: true, premultipliedAlpha: false });
    if (!gl) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const compile = (type: number, s: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const N = COLS * ROWS;
    // Positions (x, y, lift toward the viewer), last positions for Verlet, and rest positions.
    const px = new Float32Array(N);
    const py = new Float32Array(N);
    const pz = new Float32Array(N);
    const ox = new Float32Array(N);
    const oy = new Float32Array(N);
    const oz = new Float32Array(N);
    const rx = new Float32Array(N);
    const ry = new Float32Array(N);
    const grip = new Float32Array(N);
    const gx = new Float32Array(N);
    const gy = new Float32Array(N);
    // Sticks: neighbours across, down, and both diagonals, with their rest lengths.
    const sa: number[] = [];
    const sb: number[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        const join = (j: number) => {
          sa.push(i);
          sb.push(j);
        };
        if (x < COLS - 1) join(i + 1);
        if (y < ROWS - 1) join(i + COLS);
        if (x < COLS - 1 && y < ROWS - 1) join(i + COLS + 1);
        if (x > 0 && y < ROWS - 1) join(i + COLS - 1);
      }
    const A = Int32Array.from(sa);
    const B = Int32Array.from(sb);
    const L = new Float32Array(A.length);
    // Bending: looser sticks that skip a point, across and down. They resist sharp creases, so the cloth drapes
    // in rounded folds the way satin does, instead of crumpling like foil.
    const ba: number[] = [];
    const bb: number[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        if (x < COLS - 2) {
          ba.push(i);
          bb.push(i + 2);
        }
        if (y < ROWS - 2) {
          ba.push(i);
          bb.push(i + COLS * 2);
        }
      }
    const BA = Int32Array.from(ba);
    const BB = Int32Array.from(bb);
    const BL = new Float32Array(BA.length);

    // GPU buffers: screen position, texture coordinate, normal and lift per point; triangles between them.
    const pos = new Float32Array(N * 2);
    const shadow = new Float32Array(N * 2);
    const nor = new Float32Array(N * 3);
    const lift = new Float32Array(N);
    const uv = new Float32Array(N * 2);
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        uv[(y * COLS + x) * 2] = x / (COLS - 1);
        uv[(y * COLS + x) * 2 + 1] = y / (ROWS - 1);
      }
    const idx: number[] = [];
    for (let y = 0; y < ROWS - 1; y++)
      for (let x = 0; x < COLS - 1; x++) {
        const i = y * COLS + x;
        idx.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS);
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const attr = (name: string, data: Float32Array, size: number, usage: number) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };
    const bPos = attr("aPos", pos, 2, gl.DYNAMIC_DRAW);
    const uvBuf = attr("aUv", uv, 2, gl.STATIC_DRAW);
    const bNor = attr("aNormal", nor, 3, gl.DYNAMIC_DRAW);
    const bLift = attr("aLift", lift, 1, gl.DYNAMIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    const tex = gl.createTexture();
    const size = { w: 1, h: 1 };
    let ready = false;
    // React's dev double mount frees this texture before the photo arrives, so the late callback checks first.
    let disposed = false;
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => {
      if (disposed) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      size.w = im.naturalWidth;
      size.h = im.naturalHeight;
      ready = true;
      wake();
    };
    im.src = src;

    let w = 0;
    let h = 0;
    let dpr = 1;
    // Until the cloth has started moving, every layout puts it back in the air for the drop.
    let begun = false;
    let sheet = { x: 0, y: 0, w: 0, h: 0 };
    const layout = () => {
      w = el.clientWidth;
      h = el.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      gl.viewport(0, 0, el.width, el.height);
      // The sheet sits inside the canvas with room round it for folds to rise into.
      const m = Math.min(w, h) * 0.1;
      sheet = { x: m, y: m, w: w - m * 2, h: h - m * 2 };
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const i = y * COLS + x;
          rx[i] = sheet.x + (x / (COLS - 1)) * sheet.w;
          ry[i] = sheet.y + (y / (ROWS - 1)) * sheet.h;
          px[i] = ox[i] = rx[i];
          py[i] = oy[i] = ry[i];
          pz[i] = oz[i] = 0;
        }
      for (let k = 0; k < A.length; k++) L[k] = Math.hypot(rx[A[k]] - rx[B[k]], ry[A[k]] - ry[B[k]]);
      for (let k = 0; k < BA.length; k++) BL[k] = Math.hypot(rx[BA[k]] - rx[BB[k]], ry[BA[k]] - ry[BB[k]]);
      drop();
      // Resizing clears the canvas and lays the cloth flat again, so draw it again.
      if (ready) wake();
    };
    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(el);

    const hold = { on: false, x: 0, y: 0, sx: 0, sy: 0, cx: 0, cy: 0, lift: 0 };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const b = el.getBoundingClientRect();
      const x = e.clientX - b.left;
      const y = e.clientY - b.top;
      if (x < sheet.x - 20 || x > sheet.x + sheet.w + 20 || y < sheet.y - 20 || y > sheet.y + sheet.h + 20) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      hold.on = true;
      hold.x = hold.cx = hold.sx = x;
      hold.y = hold.cy = hold.sy = y;
      wake();
      // The fabric caught in the pinch: near points, the nearest held hardest, remembering where they were.
      const radius = Math.min(sheet.w, sheet.h) * (0.12 + settings.current.gather * 0.22);
      for (let i = 0; i < N; i++) {
        const d = Math.hypot(px[i] - x, py[i] - y);
        grip[i] = d < radius ? Math.exp(-((d / radius) ** 2) * 3.2) * (1 - d / radius) ** 0.5 : 0;
        // The hem isn't gripped directly: it's carried up by the cloth instead of squeezed until it folds over.
        const gxI = i % COLS;
        const gyI = (i / COLS) | 0;
        const hem = Math.min(gxI, gyI, COLS - 1 - gxI, ROWS - 1 - gyI);
        grip[i] *= Math.min(1, (hem + 0.5) / 5);
        gx[i] = px[i] - x;
        gy[i] = py[i] - y;
      }
    };
    // Pulling gets harder the further you go, like a rubber band: the cloth follows, but never tears.
    const onMove = (e: PointerEvent) => {
      if (!hold.on) return;
      const b = el.getBoundingClientRect();
      const dx = e.clientX - b.left - hold.sx;
      const dy = e.clientY - b.top - hold.sy;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(sheet.w, sheet.h) * 0.22;
      const k = reach / (reach + d);
      hold.x = hold.sx + dx * k * 1.6;
      hold.y = hold.sy + dy * k * 1.6;
    };
    const onUp = () => {
      hold.on = false;
      grip.fill(0);
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);

    // Time since the cloth started moving: on the way down it floats, gravity building as the air lets go.
    let age = 0;
    const step = (dt: number) => {
      age += dt;
      const gravity = 900 * Math.min(1, 0.32 + age * 0.45);
      // The pinch closes and lifts over a moment, and follows the pointer with a little lag.
      hold.lift += ((hold.on ? 1 : 0) - hold.lift) * (1 - Math.exp(-dt * (hold.on ? 5 : 8)));
      hold.cx += (hold.x - hold.cx) * (1 - Math.exp(-dt * 14));
      hold.cy += (hold.y - hold.cy) * (1 - Math.exp(-dt * 14));
      const squeeze = 1 - hold.lift * 0.38;
      const dt2 = dt * dt;
      for (let i = 0; i < N; i++) {
        // Verlet: keep moving as before, with drag; the table pulls the cloth down, and each point is drawn
        // softly back to where it lies, which is what flattens it out again after a pinch.
        const vx = (px[i] - ox[i]) * 0.96;
        const vy = (py[i] - oy[i]) * 0.96;
        const vz = (pz[i] - oz[i]) * 0.96;
        ox[i] = px[i];
        oy[i] = py[i];
        oz[i] = pz[i];
        const home = hold.on ? 1.4 : 3.2;
        px[i] += vx + (rx[i] - px[i]) * home * dt2 * 10;
        py[i] += vy + (ry[i] - py[i]) * home * dt2 * 10;
        pz[i] += vz - gravity * dt2 - pz[i] * 6 * dt2;
        // A whisper of noise lets compressed cloth choose which way to buckle.
        pz[i] += (Math.random() - 0.5) * 0.02;
      }
      for (let it = 0; it < 6; it++) {
        for (let k = 0; k < BA.length; k++) {
          const a = BA[k];
          const b = BB[k];
          const dx = px[b] - px[a];
          const dy = py[b] - py[a];
          const dz = pz[b] - pz[a];
          const d = Math.hypot(dx, dy, dz) || 1;
          const diff = ((d - BL[k]) / d) * 0.2;
          px[a] += dx * diff;
          py[a] += dy * diff;
          pz[a] += dz * diff;
          px[b] -= dx * diff;
          py[b] -= dy * diff;
          pz[b] -= dz * diff;
        }
        for (let k = 0; k < A.length; k++) {
          const a = A[k];
          const b = B[k];
          const dx = px[b] - px[a];
          const dy = py[b] - py[a];
          const dz = pz[b] - pz[a];
          const d = Math.hypot(dx, dy, dz) || 1;
          const diff = ((d - L[k]) / d) * 0.5;
          px[a] += dx * diff;
          py[a] += dy * diff;
          pz[a] += dz * diff;
          px[b] -= dx * diff;
          py[b] -= dy * diff;
          pz[b] -= dz * diff;
        }
        // The pinched points go where the fingers hold them: gathered in toward the pinch and lifted.
        if (hold.lift > 0.001 && hold.on) {
          for (let i = 0; i < N; i++) {
            const g = grip[i];
            if (!g) continue;
            const t = g * hold.lift;
            px[i] += (hold.cx + gx[i] * squeeze - px[i]) * t;
            py[i] += (hold.cy + gy[i] * squeeze - py[i]) * t;
            pz[i] += (g * 170 * hold.lift - pz[i]) * t;
          }
        }
        // The table: cloth can't go through it.
        for (let i = 0; i < N; i++) if (pz[i] < 0) pz[i] = 0;
      }
    };

    const draw = () => {
      // Lifted cloth comes toward you, so it spreads out a little from the middle.
      const cx = w / 2;
      const cy = h / 2;
      for (let i = 0; i < N; i++) {
        const f = 900 / (900 - Math.min(400, pz[i]));
        pos[i * 2] = (cx + (px[i] - cx) * f) * dpr;
        pos[i * 2 + 1] = (cy + (py[i] - cy) * f) * dpr;
        lift[i] = pz[i];
      }
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const i = y * COLS + x;
          const l = y * COLS + Math.max(0, x - 1);
          const r = y * COLS + Math.min(COLS - 1, x + 1);
          const t = Math.max(0, y - 1) * COLS + x;
          const b = Math.min(ROWS - 1, y + 1) * COLS + x;
          // The surface's slope across and down, crossed into a normal.
          const ax = px[r] - px[l];
          const ay = py[r] - py[l];
          const az = pz[r] - pz[l];
          const bx = px[b] - px[t];
          const by = py[b] - py[t];
          const bz = pz[b] - pz[t];
          let nx = ay * bz - az * by;
          let ny = az * bx - ax * bz;
          let nz = ax * by - ay * bx;
          const m = Math.hypot(nx, ny, nz) || 1;
          nx /= m;
          ny /= m;
          nz /= m;
          if (nz < 0) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          nor[i * 3] = nx;
          nor[i * 3 + 1] = ny;
          nor[i * 3 + 2] = nz;
        }
      gl.bindBuffer(gl.ARRAY_BUFFER, bNor);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, nor);
      gl.bindBuffer(gl.ARRAY_BUFFER, bLift);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, lift);
      gl.uniform2f(u("uRes"), el.width, el.height);
      gl.uniform2f(u("uSize"), size.w, size.h);
      gl.uniform2f(u("uSheet"), sheet.w, sheet.h);
      gl.uniform1f(u("uSheen"), settings.current.sheen);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      // First the shadow, the cloth laid flat and nudged down and right by how high it is.
      for (let i = 0; i < N; i++) {
        shadow[i * 2] = (px[i] + pz[i] * 0.25 + 4) * dpr;
        shadow[i * 2 + 1] = (py[i] + pz[i] * 0.4 + 8) * dpr;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, shadow);
      gl.uniform1f(u("uShadow"), 1);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.uniform1f(u("uShadow"), 0);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };

    // How far the cloth is from lying flat and still: the furthest any point is from its place, and the fastest
    // any point is moving.
    const unsettled = () => {
      let most = 0;
      for (let i = 0; i < N; i++) {
        const off = Math.abs(px[i] - rx[i]) + Math.abs(py[i] - ry[i]) + pz[i];
        const moving = Math.abs(px[i] - ox[i]) + Math.abs(py[i] - oy[i]) + Math.abs(pz[i] - oz[i]);
        if (off > most) most = off;
        if (moving * 4 > most) most = moving * 4;
      }
      return most;
    };
    // The entrance: the sheet starts in the air, its far corner highest and a loose wave across it, and falls
    // to the table, landing corner first so ripples run across as it settles. Not with reduced motion.
    function drop() {
      if (reduced || begun) return;
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++) {
          const i = y * COLS + x;
          const u = x / (COLS - 1);
          const v = y / (ROWS - 1);
          pz[i] = oz[i] = 90 + 150 * (1 - v) * (0.6 + 0.4 * u) + 26 * Math.sin(u * 5.2 + v * 3.1);
        }
    }
    // Lay the cloth exactly flat, so it can rest.
    const flatten = () => {
      for (let i = 0; i < N; i++) {
        px[i] = ox[i] = rx[i];
        py[i] = oy[i] = ry[i];
        pz[i] = oz[i] = 0;
      }
    };

    // Frames run only while the cloth is on screen and moving. Once it has dropped back flat it's laid exactly
    // flat and the loop rests until the next pinch or resize. With reduced motion the photo is drawn once, flat.
    let raf = 0;
    let then = performance.now();
    let seen = true;
    let running = false;
    let still = 0;
    const frame = () => {
      if (!seen || disposed) {
        running = false;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.1, (now - then) / 1000);
      then = now;
      const n = Math.max(1, Math.ceil(dt / 0.017));
      for (let i = 0; i < n; i++) step(dt / n);
      if (!hold.on && hold.lift < 0.002 && unsettled() < 1) still++;
      else still = 0;
      if (still > 10) {
        hold.lift = 0;
        flatten();
        draw();
        running = false;
        return;
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    function wake() {
      if (running || !seen || !ready || disposed) return;
      if (reduced) {
        draw();
        return;
      }
      running = true;
      begun = true;
      still = 0;
      then = performance.now();
      raf = requestAnimationFrame(frame);
    }
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      wake();
    });
    io.observe(el);
    return () => {
      disposed = true;
      im.onload = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      gl.deleteTexture(tex);
      [bPos, bNor, bLift, uvBuf, ibo].forEach((b) => gl.deleteBuffer(b));
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
  }, [src]);

  return <canvas ref={canvas} role="img" aria-label={`${alt}. Press and hold to pinch the fabric.`} className={`block size-full cursor-grab touch-none select-none active:cursor-grabbing ${className}`} />;
}

export default Satin;
