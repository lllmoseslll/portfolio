'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

/**
 * The smoke: a real fluid, drawn behind the whole page (D9).
 *
 * A grid solver for the incompressible Navier-Stokes equations, run on the GPU
 * in WebGL2 (Stam, "Stable Fluids", SIGGRAPH 1999; Harris, GPU Gems ch. 38;
 * Fedkiw, Stam and Jensen, "Visual Simulation of Smoke", SIGGRAPH 2001). Each
 * frame: curl, then vorticity confinement and buoyancy, then a pressure
 * projection (Jacobi), then advect the velocity, then advect the smoke. The
 * solver is ported from the version D design's `source/fx_smoke.js` with its
 * passes and shaders unchanged, and `SLOW`, `ABSORB` and `TINT` too; `MAXA` is
 * lower, and the dye is smaller, for the reasons at `MAXA` and `DYE_WIDTH`.
 * The swirl (D40) adds two vortices to the force pass, turns the smoke
 * sources near them to blow along them, and lowers the wind from 34 to 10.
 * What changed is where it gets its inputs: the canvas is fixed to the
 * viewport, so the simulation is sized to the window rather than to a root
 * element, the scroll offset comes from `window.scrollY`, the pointer from a
 * `pointermove` listener on `window`, and the colours from the `dark` class on
 * `<html>`. The helper that the design called `use` is `bindProgram`, because
 * ESLint reads a function called `use` as a hook.
 *
 * It is decoration, so it costs nothing it does not have to. It is never in
 * the server HTML (`SmokeMount.tsx`), it creates no context at all while any
 * switch-off holds, and every switch-off is published on the canvas so a test
 * reads state rather than pixels (the context has no `preserveDrawingBuffer`,
 * so `toDataURL()` after a frame returns a blank image):
 *
 *   `data-smoke="running"`, or `"off"` with `data-smoke-reason` one of
 *   `reduced-motion`, `save-data`, `paused` (the Pause motion switch, D35),
 *   `hidden` (the tab is in the background) or, once a context was asked for,
 *   `no-webgl2` and `no-float`; `starting` is the short wait for the page to
 *   load and the browser to be idle before a context is asked for.
 *   `data-smoke-frames` counts frames, written on
 *   the first and then every 30th so the count is not a DOM write per frame.
 *
 * The smoke goes round (D40): see `SWIRL_*` below. A test reads it by putting
 * the attribute `data-smoke-probe` on the canvas, after which `data-smoke-spin`
 * (written with the frame count) holds three numbers: how fast the flow turns
 * round the first and the second centre (left and right, or top and bottom on
 * a tall screen), in turns a minute (counter-clockwise is
 * positive), and the mean smoke density. Without the attribute nothing is read
 * back from the GPU.
 *
 * On `/studio` nothing is rendered at all.
 */

type Reason =
  | 'reduced-motion'
  | 'save-data'
  | 'paused'
  | 'hidden'
  | 'starting'
  | 'no-webgl2'
  | 'no-float'

type NavigatorWithConnection = Navigator & {
  connection?: { saveData?: boolean }
}

/** What the pointer did last, written by the listener and read once a frame. */
interface Pointer {
  x: number
  y: number
  /** Counts moves, so the solver can tell a new one from the last it saw. */
  n: number
  /** Set when the pointer leaves the window; the solver forgets its trail. */
  left: boolean
}

interface Target {
  t: WebGLTexture
  f: WebGLFramebuffer
  w: number
  h: number
}

interface Pair {
  a: Target
  b: Target
  w: number
  h: number
}

interface Program {
  p: WebGLProgram
  u: Record<string, WebGLUniformLocation | null>
}

interface Emitter {
  x: number
  y: number
  d: number
  a: number
  s: number
  f1: number
  p1: number
  f2: number
  p2: number
  v: number
}

interface Solver {
  /**
   * Draws one frame (`now` is the `requestAnimationFrame` timestamp), or says
   * `false` when a re-allocation left a render target incomplete.
   */
  frame: (now: number) => boolean
  /** Forgets the last frame's time, so a long pause is not one huge step. */
  resume: () => void
  setDark: (dark: boolean) => void
  /** Reads the flow and the smoke back (slow; tests only): first centre's spin, second centre's spin, mean density. */
  probe: () => number[]
  dispose: () => void
}

// calm: the whole simulation runs in slow motion
const SLOW = 0.5
// The loop draws at most this often.
const FRAME_MS = 31
// Cost, not look. The design runs the dye at 704 wide, 16 Jacobi steps and 30
// warm-up steps in one go; the dye is half as wide here (it is upscaled and
// soft anyway, and the flow is solved on the 176-wide velocity grid, so the
// motion is the same), the pressure solve is 10 steps, and the warm-up is 12
// steps taken three to a frame so no single task is long.
const DYE_WIDTH = 352
const JACOBI = 10
const WARM_STEPS = 12
const WARM_PER_FRAME = 3
// The swirl (D40): two weak, steady vortices, one left of the middle and one
// right of it, turning in opposite directions (the left counter-clockwise), so
// the smoke is seen going round and the flow between them rises. On a screen
// taller than it is wide they are one above the middle and one below (the top
// counter-clockwise), because side by side they would have to be too small to
// hold against the smoke sources (on a phone, about as small as one source's
// puff). Each is a
// Gaussian vortex, a force added to the flow in the force pass (so it is
// divergence-free and the pressure solve leaves it alone), and its centre walks
// slowly round a small circle, so it is never the same picture twice.
// Seconds, in real time, for the flow to go once round at the radius where the
// swirl is fastest; nearer the centre it is a little quicker.
const SWIRL_PERIOD = 28
// Seconds for a centre to go once round its path.
const SWIRL_ORBIT = 48
// Most a vortex can be across, in viewport heights; it is also capped by the
// room it has, so the two do not overlap and neither runs off the screen.
const SWIRL_RHO = 0.3
// Radius of a centre's path, as a share of the vortex's size.
const SWIRL_PATH = 0.2
// How far each centre is from the middle: across the width (side by side) or
// down the height (stacked), as a share of it.
const SWIRL_OFF = 0.22
// Scales the push. At 1, with no wind and no sources, the test's probe reads
// about 1.3 turns a minute each way (its average over the disc, which is below
// the rate at the fastest radius). The wind and the sources would break that up,
// so the wind is 10 here, not 34, and the sources near a centre blow along the
// swirl (`SWIRL_STEER`).
const SWIRL_GAIN = 1
// How fast a smoke source near a centre turns to blow along the swirl, in
// radians a simulated second (its own wander is up to 0.9).
const SWIRL_STEER = 1.5

const VS =
  '#version 300 es\nin vec2 p; uniform vec2 px; out vec2 v, L, R, T, B; void main() { v = p * .5 + .5; L = v - vec2(px.x, 0.); R = v + vec2(px.x, 0.); T = v + vec2(0., px.y); B = v - vec2(0., px.y); gl_Position = vec4(p, 0., 1.); }'
const FH =
  '#version 300 es\nprecision highp float; precision highp sampler2D; in vec2 v, L, R, T, B; out vec4 o; float inb(vec2 c) { return step(0., c.x) * step(c.x, 1.) * step(0., c.y) * step(c.y, 1.); }\n'
// soft noise in page pixels (geo = width, height and top of the visible part), so smoke and wind exist everywhere on the page at once
const NZ =
  'uniform vec3 geo; uniform float tw; float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), f.x), f.y); } float fbm(vec2 p) { return .55 * vn(p) + .3 * vn(p * 2.03 + 7.1) + .15 * vn(p * 4.01 + 3.7); } vec2 pg() { return vec2(v.x * geo.x, geo.z + (1. - v.y) * geo.y); }\n'

const FRAGMENTS = {
  // add a soft round puff of velocity, smoke or heat
  splat:
    'uniform sampler2D s; uniform vec2 pt; uniform vec3 val; uniform float rad, asp; void main() { vec2 d = v - pt; d.x *= asp; o = vec4(texture(s, v).xyz + exp(-dot(d, d) / rad) * val, 1.); }',
  // carry a field along the flow (semi-Lagrangian), with a little decay; nothing flows in from outside
  adv: 'uniform sampler2D vel, src; uniform vec2 tpx; uniform float dt; uniform vec3 dis; void main() { vec2 c = v - dt * texture(vel, v).xy * tpx; o = vec4(texture(src, c).xyz / (1. + dis * dt) * inb(c), 1.); }',
  // how much the flow spins at each cell
  curl: 'uniform sampler2D vel; void main() { float l = texture(vel, L).y, r = texture(vel, R).y, t = texture(vel, T).x, b = texture(vel, B).x; o = vec4(.5 * (r - l - t + b), 0., 0., 1.); }',
  // vorticity confinement keeps the curls alive; buoyancy makes warm smoke rise and heavy smoke sink
  // plus a gentle wind that changes direction from place to place and over time (curl of a noise field, so it never piles smoke up)
  force:
    NZ +
    'uniform sampler2D vel, crl, dye; uniform float dt, eps, buoy, wgt, wind, swl, sar, srho; uniform vec4 sc; vec2 sv(vec2 c, float s) { vec2 d = v - c; d.x *= sar; return s * swl * vec2(-d.y, d.x) / srho * exp(-dot(d, d) / (srho * srho)); } float psi(vec2 p) { return fbm(p / 520. + vec2(-tw * .017, tw * .021) + 31.7); } void main() { vec2 g = pg(); vec2 wf = vec2(psi(g + vec2(0., 24.)) - psi(g - vec2(0., 24.)), psi(g + vec2(24., 0.)) - psi(g - vec2(24., 0.))) * 10.8 * wind; float l = texture(crl, L).x, r = texture(crl, R).x, t = texture(crl, T).x, b = texture(crl, B).x, c = texture(crl, v).x; vec2 f = .5 * vec2(abs(t) - abs(b), abs(r) - abs(l)); f /= length(f) + 1e-4; f *= eps * c; f.y *= -1.; vec3 d = texture(dye, v).xyz; vec2 u = texture(vel, v).xy + dt * (f + wf + sv(sc.xy, 1.) + sv(sc.zw, -1.) + vec2(0., buoy * d.y - wgt * d.x)); o = vec4(clamp(u, -900., 900.), 0., 1.); }',
  div: 'uniform sampler2D vel; void main() { float l = texture(vel, L).x, r = texture(vel, R).x, t = texture(vel, T).y, b = texture(vel, B).y; o = vec4(.5 * (r - l + t - b), 0., 0., 1.); }',
  // one Jacobi step of the pressure solve; open edges (pressure 0 outside) so smoke can leave the screen
  prs: 'uniform sampler2D prs, dvg; void main() { float l = texture(prs, L).x * inb(L), r = texture(prs, R).x * inb(R), t = texture(prs, T).x * inb(T), b = texture(prs, B).x * inb(B); o = vec4((l + r + b + t - texture(dvg, v).x) * .25, 0., 0., 1.); }',
  // remove the part of the flow that would squeeze or stretch the air
  grad: 'uniform sampler2D prs, vel; void main() { float l = texture(prs, L).x * inb(L), r = texture(prs, R).x * inb(R), t = texture(prs, T).x * inb(T), b = texture(prs, B).x * inb(B); o = vec4(texture(vel, v).xy - vec2(r - l, t - b), 0., 1.); }',
  mul: 'uniform sampler2D s; uniform float k; void main() { o = k * texture(s, v); }',
  // smoke seeps in everywhere, in slowly drifting patches: used once to fill the page, then a little every frame to keep it filled
  src:
    NZ +
    'uniform sampler2D s; uniform float amt, keep; void main() { float n = fbm(pg() / 380. + vec2(tw * .02, -tw * .013)); o = vec4(texture(s, v).xyz * keep + vec3(amt * smoothstep(.47, .74, n), 0., 0.), 1.); }',
  // slide a field when the page scrolls, so the smoke stays with the page; the part that scrolls into view is filled
  // with a mirror image of the smoke beside it, so there is never an empty area waiting to fill
  shift:
    'uniform sampler2D s; uniform vec2 off; uniform float flip; void main() { vec2 c = v + off; vec2 m = 1. - abs(1. - mod(c, 2.)); float f = mod(floor(c.y), 2.); o = texture(s, m); o.y *= 1. - 2. * f * flip; }',
  // light absorbed by smoke (Beer-Lambert): thin smoke is see-through, thick smoke is dark
  show: 'uniform sampler2D dye; uniform vec3 col, col2; uniform float ab, mx, tm, bk; void main() { vec3 q = max(texture(dye, v).xyz, 0.); float t = 1. - exp(-1.3 * q.z); float a = min(1. - exp(-ab * q.x * (1. + 2.6 * bk * t)), mx); vec3 c = mix(col, col2, tm * t); o = vec4(c * a, a); }',
} as const

type ProgramName = keyof typeof FRAGMENTS

/**
 * Builds the solver on `cv`, or says why it cannot: `no-webgl2` when there is
 * no context or a shader does not build, `no-float` when the float render
 * targets are missing or incomplete. Nothing is left allocated on failure.
 */
function createSolver(
  cv: HTMLCanvasElement,
  ptr: Pointer
): Solver | 'no-webgl2' | 'no-float' {
  let gl: WebGL2RenderingContext | null = null
  try {
    gl = cv.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    })
  } catch {
    gl = null
  }
  if (!gl) return 'no-webgl2'
  const g = gl
  const lose = () => g.getExtension('WEBGL_lose_context')?.loseContext()
  if (
    !g.getExtension('EXT_color_buffer_float') &&
    !g.getExtension('EXT_color_buffer_half_float')
  ) {
    lose()
    return 'no-float'
  }

  let COL = [0.043, 0.043, 0.039]
  let ABSORB = 0.72
  // The densest the smoke may ever be: 0.211 over `--ground` in light and 0.264
  // in dark (D39 first set 0.16 and 0.20; the owner then asked for 10% more, 0.176
  // and 0.22, and 20% more again, 0.211 and 0.264), and smoke the pointer has
  // marked never goes past that: the show shader's cap is `mx` for marked and
  // unmarked smoke alike (it was `min(.18, mx)` for marks, which at 0.211 would
  // thin a mark below the smoke around it). `--letter-muted` stays at 4.5:1 or
  // better in both themes, measured by e2e/smoke.spec.ts with the pointer
  // stirring the smoke. To hold it the pattern was first turned down to .02
  // (light) and 0 (dark), which hid it; D41 brought it back to .4 and .1 and
  // made room by moving `--letter-muted` from the kit's olive and sage to
  // #3c4202 and #d0d8b4 (globals.css), so more smoke or more pattern now needs
  // that test re-run.
  // The smoke is faint by construction and no text colour depends on where it
  // has drifted. The design ran 0.42 and 0.26, which measured 2.6:1 in light.
  let MAXA = 0.211
  // smoke the cursor touches is marked; the mark drifts and fades with the smoke.
  // dark mode: marked smoke picks up a little of the brand lime. light mode: marked smoke thickens to black.
  let TINT = 0
  let BLACK = 1
  const COL2 = [0.894, 1.0, 0.0]
  const setDark = (d: boolean) => {
    COL = d ? [0.953, 0.969, 0.831] : [0.043, 0.043, 0.039]
    ABSORB = d ? 0.42 : 0.72
    MAXA = d ? 0.264 : 0.211
    TINT = d ? 0.72 : 0
    BLACK = d ? 0 : 1
  }
  setDark(false)

  let built = true // false once a shader or program fails to build
  let complete = true // false once a render target is incomplete

  const shader = (type: number, src: string) => {
    const s = g.createShader(type)
    if (!s) {
      built = false
      return null
    }
    g.shaderSource(s, src)
    g.compileShader(s)
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) {
      built = false
      console.warn(g.getShaderInfoLog(s))
    }
    return s
  }
  const vs = shader(g.VERTEX_SHADER, VS)
  const program = (fs: string): Program => {
    const p = g.createProgram()
    const f = shader(g.FRAGMENT_SHADER, FH + fs)
    const u: Record<string, WebGLUniformLocation | null> = {}
    if (!vs || !f) {
      built = false
      return { p, u }
    }
    g.attachShader(p, vs)
    g.attachShader(p, f)
    g.bindAttribLocation(p, 0, 'p')
    g.linkProgram(p)
    if (!g.getProgramParameter(p, g.LINK_STATUS)) built = false
    const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) || 0
    for (let i = 0; i < n; i++) {
      const name = g.getActiveUniform(p, i)?.name
      if (name) u[name] = g.getUniformLocation(p, name)
    }
    return { p, u }
  }
  const P = {} as Record<ProgramName, Program>
  for (const name of Object.keys(FRAGMENTS) as ProgramName[]) {
    P[name] = program(FRAGMENTS[name])
  }
  if (!built) {
    lose()
    return 'no-webgl2'
  }

  const quad = g.createBuffer()
  g.bindBuffer(g.ARRAY_BUFFER, quad)
  g.bufferData(
    g.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    g.STATIC_DRAW
  )
  g.enableVertexAttribArray(0)
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
  g.disable(g.BLEND)

  const fbo = (
    w: number,
    h: number,
    ifmt: number,
    fmt: number,
    filt: number
  ): Target => {
    const t = g.createTexture()
    g.bindTexture(g.TEXTURE_2D, t)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, filt)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, filt)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE)
    g.texImage2D(g.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, g.HALF_FLOAT, null)
    const f = g.createFramebuffer()
    g.bindFramebuffer(g.FRAMEBUFFER, f)
    g.framebufferTexture2D(
      g.FRAMEBUFFER,
      g.COLOR_ATTACHMENT0,
      g.TEXTURE_2D,
      t,
      0
    )
    if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) {
      complete = false
    }
    g.viewport(0, 0, w, h)
    g.clearColor(0, 0, 0, 0)
    g.clear(g.COLOR_BUFFER_BIT)
    return { t, f, w, h }
  }
  const dbl = (
    w: number,
    h: number,
    ifmt: number,
    fmt: number,
    filt: number
  ): Pair => ({
    a: fbo(w, h, ifmt, fmt, filt),
    b: fbo(w, h, ifmt, fmt, filt),
    w,
    h,
  })
  const swap = (d: Pair) => {
    const t = d.a
    d.a = d.b
    d.b = t
  }
  const kill = (x: Pair | Target | undefined) => {
    if (!x) return
    for (const l of 'a' in x ? [x.a, x.b] : [x]) {
      g.deleteTexture(l.t)
      g.deleteFramebuffer(l.f)
    }
  }
  const bindProgram = (pr: Program, ref: { w: number; h: number }) => {
    g.useProgram(pr.p)
    g.uniform2f(pr.u.px, 1 / ref.w, 1 / ref.h)
  }
  const tex = (pr: Program, name: string, t: Target, unit: number) => {
    g.activeTexture(g.TEXTURE0 + unit)
    g.bindTexture(g.TEXTURE_2D, t.t)
    g.uniform1i(pr.u[name], unit)
  }
  const draw = (target: Target | null) => {
    g.bindFramebuffer(g.FRAMEBUFFER, target ? target.f : null)
    g.viewport(0, 0, target ? target.w : cv.width, target ? target.h : cv.height)
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
  }

  let vel!: Pair
  let dye!: Pair
  let prs!: Pair
  let dvg!: Target
  let crl!: Target
  let W = 0
  let H = 0
  let TOP = 0
  let em: Emitter[] = []
  let allocated = false
  const alloc = (w: number, h: number) => {
    if (allocated) {
      kill(vel)
      kill(dye)
      kill(prs)
      kill(dvg)
      kill(crl)
    }
    allocated = true
    const mxt = Math.min(g.getParameter(g.MAX_TEXTURE_SIZE) || 2048, 3600)
    const sw = 176
    const shh = Math.max(48, Math.min(900, Math.round((sw * h) / w)))
    const dw = DYE_WIDTH
    const dh = Math.max(160, Math.min(mxt, Math.round((dw * h) / w)))
    vel = dbl(sw, shh, g.RG16F, g.RG, g.LINEAR)
    dye = dbl(dw, dh, g.RGBA16F, g.RGBA, g.LINEAR)
    prs = dbl(sw, shh, g.R16F, g.RED, g.NEAREST)
    dvg = fbo(sw, shh, g.R16F, g.RED, g.NEAREST)
    crl = fbo(sw, shh, g.R16F, g.RED, g.NEAREST)
    cv.width = dw
    cv.height = dh
    W = w
    H = h
    // smoke sources, more of them on a taller view; each wanders and blows in its own slowly turning direction
    const n = Math.max(4, Math.min(16, Math.round((w * h) / 260000)))
    em = []
    for (let i = 0; i < n; i++) {
      em.push({
        x: 0.08 + 0.84 * Math.random(),
        y: (i + 0.2 + 0.6 * Math.random()) / n,
        d: Math.random() * 6.283,
        a: Math.random() * 6.283,
        s: (Math.random() - 0.5) * 0.5,
        f1: 0.2 + Math.random() * 0.35,
        p1: Math.random() * 6.283,
        f2: 0.25 + Math.random() * 0.4,
        p2: Math.random() * 6.283,
        v: 14 + Math.random() * 22,
      })
    }
  }
  const splat = (
    d: Pair,
    x: number,
    y: number,
    a: number,
    b: number,
    c: number,
    rpx: number
  ) => {
    bindProgram(P.splat, d)
    tex(P.splat, 's', d.a, 0)
    g.uniform2f(P.splat.u.pt, x, y)
    g.uniform3f(P.splat.u.val, a, b, c)
    g.uniform1f(P.splat.u.rad, (rpx / H) * (rpx / H))
    g.uniform1f(P.splat.u.asp, W / H)
    draw(d.b)
    swap(d)
  }
  let clock = 0
  // where the swirl is now: two centres (x, y in 0..1) and the size, set each step
  const sc = [0.5 - SWIRL_OFF, 0.5, 0.5 + SWIRL_OFF, 0.5]
  let rho = SWIRL_RHO
  const emit = (dt: number) => {
    clock += dt
    for (const e of em) {
      e.a += (Math.sin(clock * e.f1 + e.p1) * 0.9 + e.s) * dt
      // near a swirl centre, the source turns to blow along the swirl (D40),
      // so its push drives the turn instead of breaking it up; far from both,
      // it wanders as before
      const d0 = ((e.x - sc[0]) * W) / H
      const d2 = ((e.x - sc[2]) * W) / H
      const j = d0 * d0 + (e.y - sc[1]) ** 2 < d2 * d2 + (e.y - sc[3]) ** 2 ? 0 : 1
      const dx = j === 0 ? d0 : d2
      const dy = e.y - sc[2 * j + 1]
      const along = j === 0 ? Math.atan2(dx, -dy) : Math.atan2(-dx, dy)
      const near = Math.exp(-(dx * dx + dy * dy) / (2.25 * rho * rho))
      e.a += SWIRL_STEER * near * Math.sin(along - e.a) * dt
      e.x += (Math.cos(e.d) * e.v * dt) / W
      e.y += (Math.sin(e.d) * e.v * dt) / H
      if (e.x < 0.05 || e.x > 0.95) {
        e.d = 3.1416 - e.d
        e.x = Math.max(0.05, Math.min(0.95, e.x))
      }
      if (e.y < 0.06 || e.y > 0.94) {
        e.d = -e.d
        e.y = Math.max(0.06, Math.min(0.94, e.y))
      }
      const puff = 0.55 + 0.45 * Math.sin(clock * e.f2 + e.p2)
      splat(vel, e.x, e.y, Math.cos(e.a) * 85 * dt, Math.sin(e.a) * 85 * dt, 0, 84)
      splat(dye, e.x, e.y, 0.7 * puff * dt, 0.8 * puff * dt, 0, 70)
    }
  }
  const fill = (amt: number, keep: number) => {
    bindProgram(P.src, dye)
    tex(P.src, 's', dye.a, 0)
    g.uniform3f(P.src.u.geo, W, H, TOP)
    g.uniform1f(P.src.u.tw, clock)
    g.uniform1f(P.src.u.amt, amt)
    g.uniform1f(P.src.u.keep, keep)
    draw(dye.b)
    swap(dye)
  }
  const step = (dt: number) => {
    bindProgram(P.curl, vel)
    tex(P.curl, 'vel', vel.a, 0)
    draw(crl)
    // the swirl: where the centres are, and how hard they push. The flow is
    // damped at 0.3 a second (the dissipation in the velocity advection), so a
    // push of 0.3 times the speed wanted keeps that speed; the speed wanted is
    // the turn rate times the radius, and the Gaussian is at its fastest turn at
    // 0.607 of its centre rate.
    const asp = W / H
    const stacked = asp < 1
    rho = stacked
      ? Math.min(SWIRL_RHO, SWIRL_OFF, 0.45 * asp)
      : Math.min(SWIRL_RHO, SWIRL_OFF * asp)
    const orbit = (6.2832 * clock) / (SWIRL_ORBIT * SLOW)
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1
      sc[2 * i] = (stacked ? 0.5 : 0.5 + side * SWIRL_OFF) + (SWIRL_PATH * rho * Math.cos(orbit + i * 3.1416)) / asp
      sc[2 * i + 1] = (stacked ? 0.5 - side * SWIRL_OFF : 0.5) + SWIRL_PATH * rho * Math.sin(orbit + i * 3.1416)
    }
    const turn = 6.2832 / (SWIRL_PERIOD * SLOW)
    const push = 0.3 * ((turn * rho) / 0.607) * vel.h * SWIRL_GAIN
    bindProgram(P.force, vel)
    g.uniform4f(P.force.u.sc, sc[0], sc[1], sc[2], sc[3])
    g.uniform1f(P.force.u.swl, push)
    g.uniform1f(P.force.u.sar, asp)
    g.uniform1f(P.force.u.srho, rho)
    tex(P.force, 'vel', vel.a, 0)
    tex(P.force, 'crl', crl, 1)
    tex(P.force, 'dye', dye.a, 2)
    g.uniform3f(P.force.u.geo, W, H, TOP)
    g.uniform1f(P.force.u.tw, clock)
    g.uniform1f(P.force.u.wind, 10)
    g.uniform1f(P.force.u.dt, dt)
    g.uniform1f(P.force.u.eps, 4.5)
    g.uniform1f(P.force.u.buoy, 9)
    g.uniform1f(P.force.u.wgt, 1.2)
    draw(vel.b)
    swap(vel)
    bindProgram(P.div, vel)
    tex(P.div, 'vel', vel.a, 0)
    draw(dvg)
    bindProgram(P.mul, prs)
    tex(P.mul, 's', prs.a, 0)
    g.uniform1f(P.mul.u.k, 0.8)
    draw(prs.b)
    swap(prs)
    bindProgram(P.prs, prs)
    tex(P.prs, 'dvg', dvg, 1)
    for (let i = 0; i < JACOBI; i++) {
      tex(P.prs, 'prs', prs.a, 0)
      draw(prs.b)
      swap(prs)
    }
    bindProgram(P.grad, vel)
    tex(P.grad, 'prs', prs.a, 0)
    tex(P.grad, 'vel', vel.a, 1)
    draw(vel.b)
    swap(vel)
    bindProgram(P.adv, vel)
    g.uniform2f(P.adv.u.tpx, 1 / vel.w, 1 / vel.h)
    g.uniform1f(P.adv.u.dt, dt)
    tex(P.adv, 'vel', vel.a, 0)
    tex(P.adv, 'src', vel.a, 1)
    g.uniform3f(P.adv.u.dis, 0.3, 0.3, 0.3)
    draw(vel.b)
    swap(vel)
    tex(P.adv, 'vel', vel.a, 0)
    tex(P.adv, 'src', dye.a, 1)
    g.uniform3f(P.adv.u.dis, 0.2, 0.9, 0.75)
    draw(dye.b)
    swap(dye)
    fill(0.13 * dt, 1)
  }
  const slide = (d: Pair, off: number, flip: number) => {
    bindProgram(P.shift, d)
    tex(P.shift, 's', d.a, 0)
    g.uniform2f(P.shift.u.off, 0, off)
    g.uniform1f(P.shift.u.flip, flip)
    draw(d.b)
    swap(d)
  }

  // The first allocation happens here, so a device that cannot render to a
  // float target is found out before anything is shown.
  const w0 = window.innerWidth || 1
  const h0 = window.innerHeight || 1
  alloc(w0, h0)
  if (!complete) {
    lose()
    return 'no-float'
  }

  // Reads a float field back from the GPU (the context has no
  // `preserveDrawingBuffer`, but a framebuffer of ours can be read at any time).
  const readBack = (d: Pair): Float32Array => {
    const out = new Float32Array(d.w * d.h * 4)
    g.bindFramebuffer(g.FRAMEBUFFER, d.a.f)
    g.readPixels(0, 0, d.w, d.h, g.RGBA, g.FLOAT, out)
    return out
  }
  const probe = (): number[] => {
    const u = readBack(vel)
    const out: number[] = []
    for (let i = 0; i < 2; i++) {
      const cx = sc[2 * i] * vel.w
      const cy = sc[2 * i + 1] * vel.h
      const reach = 1.2 * rho * vel.h
      let num = 0
      let den = 0
      for (let y = 0; y < vel.h; y++) {
        for (let x = 0; x < vel.w; x++) {
          const rx = x + 0.5 - cx
          const ry = y + 0.5 - cy
          const r2 = rx * rx + ry * ry
          if (r2 > reach * reach) continue
          const k = (y * vel.w + x) * 4
          num += rx * u[k + 1] - ry * u[k]
          den += r2
        }
      }
      // rad per simulated second, to turns a minute of real time
      out.push(den ? (((num / den) * SLOW) / 6.2832) * 60 : 0)
    }
    const c = readBack(dye)
    let sum = 0
    for (let k = 0; k < c.length; k += 4) sum += c[k]
    out.push(sum / (dye.w * dye.h))
    return out
  }

  let last = 0
  let asp0 = 0
  let top0 = 0
  let mn = 0
  let had = false
  let lx = 0
  let ly = 0
  let primed = false
  let warm = 0
  const frame = (now: number): boolean => {
    const ow = window.innerWidth
    const h = window.innerHeight
    if (!ow || h < 40) {
      last = now
      return true
    }
    const top = window.scrollY
    TOP = top
    const asp = ow / h
    let fresh = false
    if (!primed || !asp0 || Math.abs(asp - asp0) / asp0 > 0.06) {
      if (asp0) {
        complete = true
        alloc(ow, h)
        if (!complete) return false
      }
      asp0 = asp
      top0 = top
      fresh = true
      primed = true
      W = ow
      H = h
      // run the simulation ahead before the first picture, so the smoke is already there when the page opens
      fill(0.62, 0)
      warm = WARM_STEPS
    }
    W = ow
    H = h
    if (warm > 0) {
      for (let i = 0; i < WARM_PER_FRAME && warm > 0; i++, warm--) {
        emit(0.1)
        step(0.1)
      }
      last = now
      return true
    }
    const dt = Math.min((now - last) / 1000 || 0.016, 0.033)
    last = now
    if (top !== top0 && !fresh) {
      const off = -(top - top0) / h
      slide(vel, off, 1)
      slide(dye, off, 0)
    }
    top0 = top
    if (ptr.left) {
      ptr.left = false
      had = false
    }
    if (ptr.n && ptr.n !== mn) {
      mn = ptr.n
      const cx = ptr.x
      const cy = ptr.y
      if (had) {
        const dx = cx - lx
        const dy = cy - ly
        const sp = Math.sqrt(dx * dx + dy * dy)
        if (sp > 0.5) {
          const ux = (dx / (ow / vel.w) / dt) * 0.16
          const uy = (-dy / (h / vel.h) / dt) * 0.16
          const m = Math.sqrt(ux * ux + uy * uy)
          const q = m > 170 ? 170 / m : 1
          splat(vel, cx / ow, 1 - cy / h, ux * q, uy * q, 0, 48)
          const k = Math.min(sp / 50, 1)
          splat(dye, cx / ow, 1 - cy / h, 0.03 * k, 0.015 * k, 0, 34)
        }
      }
      lx = cx
      ly = cy
      had = true
    }
    if (had) splat(dye, ptr.x / ow, 1 - ptr.y / h, 0, 0, 3.2 * dt, 84)
    emit(dt * SLOW)
    step(dt * SLOW)
    bindProgram(P.show, dye)
    tex(P.show, 'dye', dye.a, 0)
    g.uniform3f(P.show.u.col, COL[0], COL[1], COL[2])
    g.uniform3f(P.show.u.col2, COL2[0], COL2[1], COL2[2])
    g.uniform1f(P.show.u.tm, TINT)
    g.uniform1f(P.show.u.bk, BLACK)
    g.uniform1f(P.show.u.ab, ABSORB)
    g.uniform1f(P.show.u.mx, MAXA)
    draw(null)
    return true
  }

  return {
    frame,
    resume: () => {
      last = 0
      had = false
    },
    setDark,
    probe,
    dispose: lose,
  }
}

/**
 * The smoke layer. One canvas fixed to the viewport at `z-index: -1`, made
 * here rather than rendered by React: a canvas whose context has been lost
 * cannot be given a new one, and React's development double-mount runs the
 * cleanup (which loses the context) and then the effect again on the same
 * element. Making the canvas in the effect gives every run a fresh one.
 */
export default function Smoke() {
  const pathname = usePathname()
  const studio = (pathname ?? '').startsWith('/studio')
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = host.current
    if (studio || !mount) return

    const html = document.documentElement
    const cv = document.createElement('canvas')
    cv.className = 'smoke'
    cv.setAttribute('aria-hidden', 'true')
    cv.dataset.smoke = 'off'
    cv.dataset.smokeFrames = '0'
    mount.appendChild(cv)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const saveData = !!(navigator as NavigatorWithConnection).connection
      ?.saveData
    const ptr: Pointer = { x: 0, y: 0, n: 0, left: false }

    let solver: Solver | null = null
    // Set once a context was asked for and could not be had: it holds for the
    // rest of this page view, whatever else changes.
    let unsupported: Reason | null = null
    let raf = 0
    let frames = 0
    let lastDraw = 0
    // The solver is not made until the page has loaded and the browser is idle,
    // so its warm-up never competes with the first paint.
    let ready = false
    let scheduled = false
    let idleHandle = 0
    let timerHandle = 0

    const publish = (running: boolean, reason: Reason | null) => {
      cv.dataset.smoke = running ? 'running' : 'off'
      if (running || !reason) delete cv.dataset.smokeReason
      else cv.dataset.smokeReason = reason
    }

    const onPointerMove = (event: PointerEvent) => {
      ptr.x = event.clientX
      ptr.y = event.clientY
      ptr.n += 1
    }
    const onPointerLeave = () => {
      ptr.left = true
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      // 30 frames a second is plenty for smoke that moves at half speed.
      if (now - lastDraw < FRAME_MS) return
      lastDraw = now
      if (solver && !solver.frame(now)) {
        // A render target came back incomplete after a resize.
        unsupported = 'no-float'
        stop()
        solver.dispose()
        solver = null
        publish(false, 'no-float')
        return
      }
      frames += 1
      if (frames === 1 || frames % 30 === 0) {
        cv.dataset.smokeFrames = String(frames)
        if (solver && cv.hasAttribute('data-smoke-probe')) {
          cv.dataset.smokeSpin = solver
            .probe()
            .map(n => n.toFixed(4))
            .join(' ')
        }
      }
    }

    const stop = () => {
      if (!raf) return
      cancelAnimationFrame(raf)
      raf = 0
      window.removeEventListener('pointermove', onPointerMove)
      html.removeEventListener('pointerleave', onPointerLeave)
    }

    const schedule = () => {
      if (scheduled) return
      scheduled = true
      const go = () => {
        ready = true
        sync()
      }
      const afterLoad = () => {
        if (typeof window.requestIdleCallback === 'function') {
          idleHandle = window.requestIdleCallback(go, { timeout: 3000 })
        } else {
          timerHandle = window.setTimeout(go, 500)
        }
      }
      if (document.readyState === 'complete') afterLoad()
      else window.addEventListener('load', afterLoad, { once: true })
    }

    /**
     * The one place that decides. Every switch-off lands here: the preference,
     * Save-Data, the Pause motion switch, the tab being hidden. A context is
     * only asked for when none of them holds.
     */
    const sync = () => {
      const reason: Reason | null = reducedMotion.matches
        ? 'reduced-motion'
        : saveData
          ? 'save-data'
          : html.classList.contains('motion-paused')
            ? 'paused'
            : document.hidden
              ? 'hidden'
              : unsupported
      if (reason) {
        stop()
        publish(false, reason)
        return
      }
      if (!solver) {
        if (!ready) {
          schedule()
          publish(false, 'starting')
          return
        }
        const made = createSolver(cv, ptr)
        if (typeof made === 'string') {
          unsupported = made
          publish(false, made)
          return
        }
        solver = made
        solver.setDark(html.classList.contains('dark'))
      }
      if (!raf) {
        solver.resume()
        window.addEventListener('pointermove', onPointerMove, {
          passive: true,
        })
        html.addEventListener('pointerleave', onPointerLeave)
        raf = requestAnimationFrame(loop)
      }
      publish(true, null)
    }

    // The colours follow the theme class, and the pause switch is a class too.
    const observer = new MutationObserver(() => {
      solver?.setDark(html.classList.contains('dark'))
      sync()
    })
    observer.observe(html, { attributes: true, attributeFilter: ['class'] })
    document.addEventListener('visibilitychange', sync)
    reducedMotion.addEventListener('change', sync)

    sync()

    return () => {
      stop()
      if (idleHandle) window.cancelIdleCallback(idleHandle)
      window.clearTimeout(timerHandle)
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reducedMotion.removeEventListener('change', sync)
      solver?.dispose()
      cv.remove()
    }
  }, [studio])

  if (studio) return null
  return <div ref={host} aria-hidden='true' className='smoke-host' />
}
