/* The hero's pipeline scene: four isometric stations (Web Development, AI Engineering, GenAI, Output) joined by one
   glowing line, drawn as plain SVG. This file only draws; what is lit when, and where the light streaks ride, is decided
   at run time (lib/pipeline.ts, components/hero/pipeline).

   Colours are the site's own (dark palette: teal and sand with a peach accent). All ids are prefixed `sx-`.

   Two rules keep it working in every browser:
   - blurs are SVG <filter>s with a tight, explicit region (CSS filter functions on SVG children are not reliable
     everywhere, and the default region clips the blur on thin shapes);
   - nothing here relies on CSS `calc()` for geometry. The few things that move (gears, the output screen's text
     lines, the packets) carry a `data-*` hook and the run time writes plain numbers. */

import {
  attrs, bbox, circle, clipX, ellipse, f, hull, P, path, planeFrontLeft, planeFrontRight, planeGround,
  pline, poly, ptsAttr, rect, resample, rounded, rrect,
} from "./geometry.mjs"

// ---------- palette ----------
const TEAL = "oklch(0.72 0.09 190)"
const PEACH = "oklch(0.84 0.10 65)"
const PEACH_L = "oklch(0.93 0.06 70)"
const CREAM = "oklch(0.87 0.02 92)"
const M_TOP = "oklch(0.44 0.045 190)"
const M_L = "oklch(0.34 0.04 190)"
const M_R = "oklch(0.24 0.035 190)"
const M_EDGE = "oklch(0.62 0.06 190)"
const DARKER = "oklch(0.12 0.025 190)"

const url = (id) => `url(#sx-${id})`

// ---------- layout ----------
/** Platform half-size, deck thickness and leg height. */
const H = 78
const T = 14
const LEG = 20
const FLOOR = -(T + LEG)
const H4 = 70

/** Station centres in world space: a signal goes web -> AI engineering -> GenAI -> output. */
const STATIONS = [
  [0, 0],
  [0, -360],
  [-340, -360],
  [-340, -740],
]

/** The one line, in world space: it starts at the web station, runs through AI engineering and GenAI and ends at the
    output. Corners are rounded with radius CORNER and it runs at z = PZ. A station swallows the line for a stretch (it
    runs under what stands on the deck), so what shows is a run between each pair of stations.
    Was: three separate pipes, one per hop, each with its own fill. */
const ROUTE = [
  [34, -20], // web: under the browser window
  [34, -150],
  [-34, -150],
  [-34, -310], // AI engineering: in under the pedestal's front edge
  [-34, -380],
  [-110, -380], // ... and out of its back-left edge
  [-110, -330],
  [-292, -330], // GenAI: in at the edge of the cluster
  [-322, -330],
  [-322, -540], // ... and out behind it
  [-360, -540],
  [-360, -704], // output: under the pedestal
]
/** The waypoints (indices into ROUTE) where the line meets a station: the station lights as the glowing head gets there. */
const PORTS = [0, 3, 7, ROUTE.length - 1]
const PZ = 9
const CORNER = 26

/** The scene is drawn in a 780 x 780 box: this is how the drawing is moved and scaled to sit in it. */
export const FRAME = { size: 780, x: 22, y: 30, k: 0.94 }

// ---------- gear / sparkle outlines ----------
function gearD(ro, ri, teeth, hole) {
  const w = (2 * Math.PI) / teeth
  const pts = []
  for (let i = 0; i < teeth; i++) {
    const a = w * i
    for (const [ang, rad] of [[a - 0.3 * w, ri], [a - 0.17 * w, ro], [a + 0.17 * w, ro], [a + 0.3 * w, ri]]) {
      pts.push([rad * Math.cos(ang), rad * Math.sin(ang)])
    }
  }
  const h = f(hole)
  return `${pline(pts, true)} M${h} 0 A${h} ${h} 0 1 0 ${f(-hole)} 0 A${h} ${h} 0 1 0 ${h} 0 Z`
}

/** A four-point sparkle, the same family as the site's Ask glyph. */
function sparkD(r) {
  const k = r * 0.16
  return `M0 ${f(-r)} Q${f(k)} ${f(-k)} ${f(r)} 0 Q${f(k)} ${f(k)} 0 ${f(r)} Q${f(-k)} ${f(k)} ${f(-r)} 0 Q${f(-k)} ${f(-k)} 0 ${f(-r)} Z`
}

/** The light streaks that run along the lit line, drawn as dashes of the route, longest and faintest first. They
    share one head, so together they make a comet: wide and bright at the front, a thin fading tail behind. */
export const STREAK_LAYERS = [
  { len: 96, width: 2.2, opacity: 0.45, color: "oklch(0.74 0.16 48)" },
  { len: 60, width: 3.6, opacity: 0.7, color: "oklch(0.79 0.16 54)" },
  { len: 34, width: 5, opacity: 0.92, color: "oklch(0.86 0.13 62)" },
  { len: 12, width: 5.6, opacity: 1, color: "oklch(0.97 0.05 85)" },
  { len: 52, width: 16, opacity: 0.2, color: "oklch(0.78 0.16 50)" },
]

// ---------- the scene ----------
export function buildScene() {
  const defs = []
  let blurCount = 0

  const stops = (list) =>
    list
      .map(([offset, color, opacity]) => `<stop offset="${offset}" stop-color="${color}"${opacity === undefined ? "" : ` stop-opacity="${opacity}"`}/>`)
      .join("")
  const linear = (id, list, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
    defs.push(`<linearGradient id="sx-${id}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}">${stops(list)}</linearGradient>`)
  const radial = (id, list) => defs.push(`<radialGradient id="sx-${id}" cx="0.5" cy="0.5" r="0.5">${stops(list)}</radialGradient>`)
  /** A gradient in scene space (not relative to the shape): the line is coloured by where it is on the picture. */
  const linearScene = (id, list, x1, y1, x2, y2) =>
    defs.push(`<linearGradient id="sx-${id}" gradientUnits="userSpaceOnUse" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}">${stops(list)}</linearGradient>`)

  /** A Gaussian blur as an SVG filter whose region fits `pts` (plus 3 sigma, plus `grow` for a stroke's half width). */
  function blur(pts, std, grow = 0) {
    const [x0, y0, x1, y1] = bbox(pts)
    const m = std * 3 + grow
    const id = `sx-b${blurCount++}`
    defs.push(
      `<filter id="${id}" filterUnits="userSpaceOnUse" x="${f(x0 - m)}" y="${f(y0 - m)}" width="${f(x1 - x0 + 2 * m)}" height="${f(y1 - y0 + 2 * m)}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${std}"/></filter>`,
    )
    return `url(#${id})`
  }

  linear("gDeck", [[0, "oklch(0.52 0.055 190)"], [1, "oklch(0.36 0.045 190)"]], 0, 0, 1, 1)
  linear("gPad", [[0, "oklch(0.30 0.045 190)"], [1, "oklch(0.23 0.04 190)"]], 0, 0, 1, 1)
  linear("gSideL", [[0, "oklch(0.42 0.05 190)"], [1, "oklch(0.31 0.042 190)"]])
  linear("gSideR", [[0, "oklch(0.29 0.042 190)"], [1, "oklch(0.19 0.032 190)"]])
  linear("gCylW", [[0, "oklch(0.52 0.05 190)"], [0.45, "oklch(0.40 0.045 190)"], [1, "oklch(0.22 0.035 190)"]], 0, 0, 1, 0)
  linear("gCylTop", [[0, "oklch(0.58 0.05 190)"], [1, "oklch(0.44 0.045 190)"]], 0, 0, 1, 1)
  linear("gGlassL", [[0, "oklch(0.80 0.08 190)", 0.3], [1, "oklch(0.55 0.07 190)", 0.12]], 0, 0, 1, 1)
  linear("gGlassR", [[0, "oklch(0.70 0.08 190)", 0.2], [1, "oklch(0.40 0.06 190)", 0.12]], 0, 0, 1, 1)
  linear("gGlassT", [[0, "oklch(0.92 0.06 190)", 0.4], [1, "oklch(0.72 0.08 190)", 0.16]], 0, 0, 1, 1)
  linear("gScreen", [[0, "oklch(0.22 0.04 190)"], [1, "oklch(0.15 0.03 190)"]])
  radial("gSpark", [[0, "oklch(0.97 0.05 80)"], [0.5, PEACH], [1, PEACH, 0]])
  radial("gBead", [[0, "oklch(0.99 0.03 80)"], [0.45, PEACH_L], [1, PEACH, 0]])
  // the glowing line: teal at the web end, cooler and brighter toward the output (the picture's bottom to its top)
  linearScene("gLine", [[0, "oklch(0.80 0.11 186)"], [0.55, "oklch(0.86 0.10 197)"], [1, "oklch(0.91 0.09 176)"]], 0, 668, 0, 118)
  radial("gGlowT", [[0, TEAL, 0.55], [1, TEAL, 0]])
  radial("gGlowP", [[0, PEACH, 0.55], [1, PEACH, 0]])

  // ---------- primitives ----------
  function box(p, u0, v0, z0, u1, v1, z1, top, left, right, edge = null, sw = 1) {
    const t = [p(u0, v0, z1), p(u1, v0, z1), p(u1, v1, z1), p(u0, v1, z1)]
    const l = [p(u0, v1, z0), p(u1, v1, z0), p(u1, v1, z1), p(u0, v1, z1)]
    const r = [p(u1, v0, z0), p(u1, v1, z0), p(u1, v1, z1), p(u1, v0, z1)]
    const e = edge ? { stroke: edge, stroke_width: sw, stroke_linejoin: "round" } : {}
    return poly(l, { fill: left, ...e }) + poly(r, { fill: right, ...e }) + poly(t, { fill: top, ...e })
  }

  function cyl(p, u, v, z0, z1, r, o = {}) {
    const { side = url("gCylW"), top = url("gCylTop"), rings = [], ringCol = TEAL, edge = null, recess = null } = o
    const [cx, cy1] = p(u, v, z1)
    const [, cy0] = p(u, v, z0)
    const rx = r * 1.2247
    const ry = r * 0.7071
    const body = `M${f(cx - rx)} ${f(cy1)} L${f(cx - rx)} ${f(cy0)} A${f(rx)} ${f(ry)} 0 0 0 ${f(cx + rx)} ${f(cy0)} L${f(cx + rx)} ${f(cy1)} Z`
    const out = [path(body, { fill: side })]
    for (const zr of rings) {
      const [, cyr] = p(u, v, zr)
      out.push(path(`M${f(cx - rx)} ${f(cyr)} A${f(rx)} ${f(ry)} 0 0 0 ${f(cx + rx)} ${f(cyr)}`, {
        fill: "none", stroke: ringCol, stroke_width: 2.4, stroke_linecap: "round",
      }))
    }
    out.push(ellipse(cx, cy1, rx, ry, { fill: top, ...(edge ? { stroke: edge, stroke_width: 1 } : {}) }))
    if (recess) out.push(ellipse(cx, cy1, rx * 0.66, ry * 0.66, { fill: recess }))
    return out.join("")
  }

  /** A soft contact shadow on the floor under a platform. */
  function groundShadow(ptsUv, blurPx, op) {
    const pts = ptsUv.map(([u, v]) => P(u, v, FLOOR))
    return poly(pts, { fill: "#000", opacity: op, filter: blur(pts, blurPx) })
  }

  /** Flat 2D art laid on an isometric plane. */
  const onPlane = (matrix, inner, a = {}) => `<g transform="${matrix}"${attrs(a)}>${Array.isArray(inner) ? inner.join("") : inner}</g>`
  // `p` is a station's own projector (relative to its centre): the art's corner is wherever p puts (u, v, z)
  const planeLeft = (p, u, v, z = 0) => planeFrontLeft(...p(u, v, z))
  const planeRight = (p, u, v, z = 0) => planeFrontRight(...p(u, v, z))
  const planeFloor = (p, u, v, z = 0) => planeGround(...p(u, v, z))

  // ---------- platform ----------
  function platform(cu, cv, h, accent) {
    const p = (u, v, z = 0) => P(cu + u, cv + v, z)
    const rr = rrect(-h, -h, h, h, 18)
    const top = rr.map(([u, v]) => p(u, v, 0))
    const body = hull([...top, ...top.map(([x, y]) => [x, y + T])])
    const xb = p(h, h, 0)[0]
    const left = clipX(body, xb, true)
    const right = clipX(body, xb, false)
    const out = []
    // legs, back to front
    const legs = [[-h + 24, -h + 24], [h - 24, -h + 24], [-h + 24, h - 24], [h - 24, h - 24]].sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
    for (const [lu, lv] of legs) out.push(cyl(p, lu, lv, FLOOR, -T + 2, 5.5, { top: "oklch(0.40 0.045 190)" }))
    out.push(poly(left, { fill: url("gSideL") }))
    out.push(poly(right, { fill: url("gSideR") }))
    out.push(poly(top, { fill: url("gDeck"), stroke: M_EDGE, stroke_width: 1, stroke_opacity: 0.5, stroke_linejoin: "round" }))
    // etched grid on the deck
    const g = []
    for (let k = -h + 20; k <= h - 20 + 0.1; k += 26) {
      const [a, b] = [p(k, -h + 14, 0), p(k, h - 14, 0)]
      g.push(`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`)
      const [c, d] = [p(-h + 14, k, 0), p(h - 14, k, 0)]
      g.push(`M${f(c[0])} ${f(c[1])} L${f(d[0])} ${f(d[1])}`)
    }
    out.push(path(g.join(" "), { fill: "none", stroke: "#fff", stroke_width: 0.8, opacity: 0.07 }))
    // glowing front rim: the lower chain of the top outline, from the leftmost to the rightmost point
    const xs = top.map((q) => q[0])
    const il = xs.indexOf(Math.min(...xs))
    const ir = xs.indexOf(Math.max(...xs))
    const n = top.length
    const walk = (step) => {
      const chain = []
      let j = il
      for (;;) {
        chain.push(top[j])
        if (j === ir) break
        j = (j + step + n) % n
      }
      return chain
    }
    const [c1, c2] = [walk(1), walk(-1)]
    const chain = Math.max(...c1.map((q) => q[1])) > Math.max(...c2.map((q) => q[1])) ? c1 : c2
    const rim = pline(chain)
    out.push(path(rim, {
      fill: "none", stroke: accent, stroke_width: 6, opacity: 0.5, filter: blur(chain, 4, 3),
      style: "opacity:calc(0.15 + 0.5 * var(--lit,1))",
    }))
    out.push(path(rim, {
      fill: "none", stroke: accent, stroke_width: 1.8, stroke_linecap: "round",
      style: "opacity:calc(0.30 + 0.70 * var(--lit,1))",
    }))
    return { art: out.join(""), p, shadow: groundShadow(rr.map(([u, v]) => [cu + u, cv + v]), 8, 0.6) }
  }

  const pad = (p, hw, accent, r = 12) => {
    const pts = rrect(-hw, -hw, hw, hw, r).map(([u, v]) => p(u, v, 0.5))
    return poly(pts, { fill: url("gPad"), stroke: accent, stroke_width: 1.2, stroke_opacity: 0.55, stroke_linejoin: "round" })
  }

  // ---------- the line ----------
  const route = (() => {
    const world = rounded(ROUTE, CORNER)
    const screen = world.map(([u, v]) => P(u, v, PZ))
    const { samples, total } = resample(screen, 5)
    // how far along the line each station is met: the waypoint, projected onto the drawn polyline
    const reach = PORTS.map((i) => {
      const [tx, ty] = P(ROUTE[i][0], ROUTE[i][1], PZ)
      let best = Infinity
      let at = 0
      let run = 0
      for (let k = 1; k < screen.length; k++) {
        const [ax, ay] = screen[k - 1]
        const [bx, by] = screen[k]
        const dx = bx - ax
        const dy = by - ay
        const l2 = dx * dx + dy * dy
        const t = l2 ? Math.max(0, Math.min(1, ((tx - ax) * dx + (ty - ay) * dy) / l2)) : 0
        const d = Math.hypot(tx - (ax + t * dx), ty - (ay + t * dy))
        if (d < best) {
          best = d
          at = run + t * Math.sqrt(l2)
        }
        run += Math.sqrt(l2)
      }
      return Math.round((at / total) * 10000) / 10000
    })
    return { world, screen, d: pline(screen), samples, len: total, reach }
  })()

  const round = { fill: "none", stroke_linecap: "round", stroke_linejoin: "round" }

  /** The channel the line runs in, and its soft shadow on the floor. Always drawn: the line is dormant until the glow arrives. */
  function lineBase() {
    const shadowPts = route.world.map(([u, v]) => P(u, v, FLOOR + 6))
    return [
      path(pline(shadowPts), { ...round, stroke: "#000", stroke_width: 11, opacity: 0.4, filter: blur(shadowPts, 5, 5.5) }),
      // a rim, then the channel's dark floor, then the unpowered trace
      path(route.d, { ...round, stroke: "oklch(0.44 0.06 190)", stroke_width: 15, opacity: 0.85 }),
      path(route.d, { ...round, stroke: "oklch(0.11 0.025 190)", stroke_width: 12.5 }),
      path(route.d, { ...round, stroke: "oklch(0.40 0.06 190)", stroke_width: 2, opacity: 0.9 }),
    ].join("")
  }

  /** The glow. The run time wraps it in a group whose dash pattern is how far the line has been powered. */
  function lineLit() {
    const r = { fill: "none", stroke_linejoin: "round" }
    return [
      path(route.d, { ...r, stroke: TEAL, stroke_width: 24, opacity: 0.3, filter: blur(route.screen, 7, 12) }),
      path(route.d, { ...r, stroke: url("gLine"), stroke_width: 9, opacity: 0.55, filter: blur(route.screen, 2.4, 4.5) }),
      path(route.d, { ...r, stroke: url("gLine"), stroke_width: 4.2 }),
      path(route.d, { ...r, stroke: "oklch(0.97 0.04 190)", stroke_width: 1.5, opacity: 0.9 }),
    ].join("")
  }

  // ---------- S1: Web Development ----------
  function station1() {
    const [cu, cv] = STATIONS[0]
    const { art, p, shadow } = platform(cu, cv, H, TEAL)
    const o = [pad(p, 62, TEAL)]
    // a server rack (the API): three blades with status leds
    for (const [k, [z0, z1]] of [[0, 12], [14, 26], [28, 40]].entries()) {
      o.push(box(p, -64, -2, z0, -34, 30, z1, M_TOP, M_L, M_R, "oklch(0.55 0.05 190)", 0.8))
      o.push(onPlane(planeLeft(p, -64, 30, z0), [
        rect(3, 3.5, 14, 5, 2, { fill: DARKER }),
        circle(24, 6, 1.6, { fill: k !== 1 ? TEAL : PEACH }),
        circle(29, 6, 1.6, { fill: PEACH_L, opacity: 0.55 }),
      ]))
    }
    // a database
    o.push(cyl(p, -2, 44, 0, 30, 15, { rings: [10, 20], ringCol: TEAL, edge: "oklch(0.62 0.05 190)", recess: "oklch(0.28 0.04 190)" }))
    // a browser window (the interface), with a prompt field: this is the input
    o.push(box(p, -44, -54, 0, 42, -48, 68, M_TOP, "oklch(0.20 0.035 190)", M_R, "oklch(0.55 0.05 190)", 0.9))
    o.push(onPlane(planeLeft(p, -44, -48, 0), [
      rect(3, 3, 80, 62, 5, { fill: url("gScreen") }),
      rect(3, 55, 80, 10, 5, { fill: "oklch(0.30 0.045 190)" }),
      circle(9, 60, 1.8, { fill: PEACH }),
      circle(14.5, 60, 1.8, { fill: TEAL }),
      circle(20, 60, 1.8, { fill: CREAM, opacity: 0.7 }),
      rect(30, 57.5, 40, 5, 2.5, { fill: "oklch(0.18 0.03 190)" }),
      rect(10, 44, 34, 4, 2, { fill: TEAL, opacity: 0.95 }),
      rect(10, 37, 52, 3.4, 1.7, { fill: CREAM, opacity: 0.35 }),
      rect(10, 31, 44, 3.4, 1.7, { fill: CREAM, opacity: 0.35 }),
      rect(10, 9, 66, 15, 7.5, { fill: "oklch(0.13 0.03 190)", stroke: TEAL, stroke_width: 1, stroke_opacity: 0.8 }),
      rect(15, 14.6, 24, 3.6, 1.8, { fill: CREAM, opacity: 0.55 }),
      circle(68, 16.5, 5, { fill: PEACH }),
      path("M66.2 16.5 L69.8 16.5 M68.4 14.6 L70.3 16.5 L68.4 18.4", {
        fill: "none", stroke: "oklch(0.2 0.05 190)", stroke_width: 1.1, stroke_linecap: "round", stroke_linejoin: "round",
      }),
    ]))
    // a phone
    o.push(box(p, 46, 6, 0, 68, 12, 44, M_TOP, "oklch(0.20 0.035 190)", M_R, "oklch(0.55 0.05 190)", 0.8))
    o.push(onPlane(planeLeft(p, 46, 12, 0), [
      rect(2, 2, 20, 40, 3.5, { fill: url("gScreen") }),
      rect(5, 33, 14, 3, 1.5, { fill: CREAM, opacity: 0.4 }),
      rect(5, 6, 4, 14, 1.5, { fill: TEAL }),
      rect(10.5, 6, 4, 22, 1.5, { fill: PEACH }),
      rect(16, 6, 4, 9, 1.5, { fill: TEAL, opacity: 0.8 }),
    ]))
    // signal arcs above the phone
    const pc = P(cu + 57, cv + 9, 58)
    o.push([6, 11, 16].map((r, k) =>
      path(`M${f(pc[0] - r)} ${f(pc[1] + 4)} A${f(r)} ${f(r * 0.8)} 0 0 1 ${f(pc[0] + r)} ${f(pc[1] + 4)}`, {
        fill: "none", stroke: PEACH, stroke_width: 2, stroke_linecap: "round", opacity: 0.9 - 0.25 * k,
      })).join(""))
    return { platform: art, objects: o.join(""), shadow, anchors: { right: P(cu + 68, cv + 9, 22) } }
  }

  // ---------- S2: AI Engineering, the hub ----------
  function station2() {
    const [cu, cv] = STATIONS[1]
    const { art, p, shadow } = platform(cu, cv, H, PEACH)
    const o = [pad(p, 62, PEACH)]
    // a stacked pedestal
    o.push(box(p, -52, -52, 0, 52, 52, 9, "oklch(0.36 0.045 190)", M_L, M_R, M_EDGE, 0.9))
    o.push(poly([p(-52, -52, 9.2), p(52, -52, 9.2), p(52, 52, 9.2), p(-52, 52, 9.2)], {
      fill: "none", stroke: PEACH, stroke_width: 1.4, opacity: 0.8, style: "opacity:calc(0.25 + 0.75 * var(--lit,1))",
    }))
    o.push(box(p, -42, -42, 9, 42, 42, 18, "oklch(0.40 0.045 190)", M_L, M_R, M_EDGE, 0.9))
    // floating document cards (code panels)
    const cardLeft = [rect(0, 0, 30, 40, 3, { fill: "oklch(0.18 0.035 190)", stroke: TEAL, stroke_width: 0.9, stroke_opacity: 0.8 })]
    for (const [k, wd] of [20, 14, 22, 12, 18].entries()) {
      cardLeft.push(rect(4, 33 - k * 6.4, wd, 2.6, 1.3, { fill: k === 0 || k === 3 ? PEACH : TEAL, opacity: 0.85 }))
    }
    o.push(onPlane(planeLeft(p, -86, -30, 30), cardLeft))
    const cardRight = [rect(0, 0, 30, 40, 3, { fill: "oklch(0.18 0.035 190)", stroke: PEACH, stroke_width: 0.9, stroke_opacity: 0.8 })]
    for (const [k, wd] of [18, 22, 12, 20, 14].entries()) {
      cardRight.push(rect(4, 33 - k * 6.4, wd, 2.6, 1.3, { fill: k === 0 || k === 3 ? TEAL : PEACH, opacity: 0.85 }))
    }
    o.push(onPlane(planeRight(p, 66, 30, 26), cardRight))
    // the glass cube: things inside first
    const [cz0, cz1, cs] = [18, 86, 34]
    const spin = (n, inner) => `<g data-gear="${n}" style="transform-box:fill-box;transform-origin:center">${inner}</g>`
    const gearA = onPlane(planeFloor(p, 0, 0, cz0 + 4), spin(1, path(gearD(22, 17, 11, 6), {
      fill: "oklch(0.70 0.09 190)", fill_rule: "evenodd", stroke: "oklch(0.9 0.05 190)", stroke_width: 0.8, opacity: 0.95,
    })))
    // left face: two meshing gears; right face: a node graph. Both sit behind the glass skin.
    const leftIn = [
      `<g transform="translate(24,44)">${spin(2, path(gearD(17, 13.5, 10, 5), { fill: PEACH, fill_rule: "evenodd", opacity: 0.95 }))}</g>`,
      `<g transform="translate(47,26)">${spin(3, path(gearD(11.5, 9, 8, 3.6), { fill: TEAL, fill_rule: "evenodd", opacity: 0.95 }))}</g>`,
      rect(44, 48, 18, 14, 2, { fill: "oklch(0.15 0.03 190)", stroke: TEAL, stroke_width: 0.8, stroke_opacity: 0.7 }),
      path("M46 58 L50 54 L54 56 L59 51", { fill: "none", stroke: PEACH, stroke_width: 1.3, stroke_linecap: "round", stroke_linejoin: "round" }),
    ]
    const nodes = [[10, 50, PEACH], [10, 30, TEAL], [10, 12, PEACH], [34, 42, TEAL], [34, 20, PEACH], [56, 32, TEAL]]
    const edges = [[0, 3], [1, 3], [1, 4], [2, 4], [3, 5], [4, 5], [0, 4]]
    const rightIn = [
      ...edges.map(([a, b]) =>
        path(`M${f(nodes[a][0])} ${f(nodes[a][1])} L${f(nodes[b][0])} ${f(nodes[b][1])}`, {
          fill: "none", stroke: "oklch(0.85 0.05 190)", stroke_width: 1, opacity: 0.7,
        })),
      ...nodes.map(([x, y, c]) => circle(x, y, 4.6, { fill: c, stroke: "oklch(0.15 0.03 190)", stroke_width: 1 })),
    ]
    o.push(onPlane(planeLeft(p, -cs, cs, cz0), leftIn))
    o.push(onPlane(planeRight(p, cs, cs, cz0), rightIn))
    o.push(gearA)
    // the glass skin
    const tl = [p(-cs, -cs, cz1), p(cs, -cs, cz1), p(cs, cs, cz1), p(-cs, cs, cz1)]
    const lf = [p(-cs, cs, cz0), p(cs, cs, cz0), p(cs, cs, cz1), p(-cs, cs, cz1)]
    const rf = [p(cs, -cs, cz0), p(cs, cs, cz0), p(cs, cs, cz1), p(cs, -cs, cz1)]
    const edge = 'stroke="oklch(0.88 0.07 190)" stroke-width="1.3" stroke-linejoin="round"'
    o.push(`<polygon points="${ptsAttr(rf)}" fill="${url("gGlassR")}" ${edge} stroke-opacity="0.8"/>`)
    o.push(`<polygon points="${ptsAttr(lf)}" fill="${url("gGlassL")}" ${edge} stroke-opacity="0.9"/>`)
    o.push(`<polygon points="${ptsAttr(tl)}" fill="${url("gGlassT")}" ${edge} stroke-opacity="0.95"/>`)
    // a sheen
    o.push(poly([p(-cs, cs, cz0 + 6), p(-cs + 22, cs, cz0 + 6), p(-cs + 52, cs, cz1 - 6), p(-cs + 30, cs, cz1 - 6)], { fill: "#fff", opacity: 0.09 }))
    // the big gear floating above the lid
    o.push(onPlane(planeFloor(p, 0, 0, cz1 + 16), spin(4, path(gearD(28, 22.5, 12, 9.5), {
      fill: "oklch(0.70 0.06 190)", fill_rule: "evenodd", stroke: "oklch(0.92 0.04 190)", stroke_width: 1,
    }))))
    return { platform: art, objects: o.join(""), shadow, anchors: { left: P(cu - cs, cv + cs, 52) } }
  }

  // ---------- S3: GenAI (vector store + LLM) ----------
  function station3() {
    const [cu, cv] = STATIONS[2]
    const { art, p, shadow } = platform(cu, cv, H, PEACH)
    const o = [pad(p, 62, PEACH)]
    const cluster = [[-36, -6, 42], [0, -36, 50], [-14, 28, 38], [30, -10, 56], [26, 32, 46]].sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
    for (const [u, v, h] of cluster) {
      o.push(cyl(p, u, v, 0, h, 17, { rings: [h * 0.34, h * 0.68], ringCol: PEACH, edge: "oklch(0.64 0.05 190)", recess: "oklch(0.30 0.04 190)" }))
      // a small glowing dot on the lid
      const [cx, cy] = p(u, v, h)
      o.push(ellipse(cx, cy, 5.2, 3, { fill: PEACH, opacity: 0.85, style: "opacity:calc(0.2 + 0.7 * var(--lit,1))" }))
    }
    // a sparkle above the cluster: the model
    const [sx, sy] = p(2, 0, 112)
    o.push(circle(sx, sy, 34, { fill: url("gGlowP"), style: "opacity:calc(0.15 + 0.85 * var(--lit,1))" }))
    o.push(path(sparkD(21), { fill: url("gSpark"), transform: `translate(${f(sx)} ${f(sy)})`, stroke: PEACH_L, stroke_width: 0.8, stroke_linejoin: "round" }))
    o.push(path(sparkD(7), { fill: PEACH_L, transform: `translate(${f(sx + 25)} ${f(sy - 17)})`, opacity: 0.9 }))
    o.push(path(sparkD(5), { fill: PEACH_L, transform: `translate(${f(sx - 24)} ${f(sy + 14)})`, opacity: 0.8 }))
    return { platform: art, objects: o.join(""), shadow, anchors: { spark: P(cu - 22, cv, 112) } }
  }

  // ---------- S4: Output (the product) ----------
  /** The output screen's three text lines draw themselves in: their path, colour and length when fully drawn. */
  const SCREEN_LINES = [
    { len: 22, d: "M36 42 L58 42", color: CREAM, style: "opacity:calc(0.2 + 0.8 * var(--lit,1))" },
    { len: 34, d: "M26 35 L60 35", color: TEAL },
    { len: 24, d: "M26 29.5 L50 29.5", color: TEAL },
  ]
  function station4() {
    const [cu, cv] = STATIONS[3]
    const { art, p, shadow } = platform(cu, cv, H4, PEACH)
    const o = [pad(p, 54, PEACH)]
    o.push(box(p, -48, -38, 0, 48, 38, 9, "oklch(0.38 0.045 190)", M_L, M_R, M_EDGE, 0.9))
    o.push(poly([p(-48, -38, 9.2), p(48, -38, 9.2), p(48, 38, 9.2), p(-48, 38, 9.2)], {
      fill: "none", stroke: PEACH, stroke_width: 1.5, style: "opacity:calc(0.25 + 0.75 * var(--lit,1))",
    }))
    // a glow behind the screen
    const [gx, gy] = p(0, -6, 60)
    o.push(ellipse(gx, gy, 92, 66, { fill: url("gGlowP"), style: "opacity:calc(0.9 * var(--lit,1))" }))
    // foot, neck, monitor
    o.push(box(p, -20, -14, 9, 20, 10, 13, M_TOP, M_L, M_R, M_EDGE, 0.8))
    o.push(box(p, -5, -9, 13, 5, -3, 30, M_TOP, M_L, M_R))
    const [mw, mh] = [92, 62]
    const mu0 = -mw / 2
    o.push(box(p, mu0, -12, 28, mu0 + mw, -6, 28 + mh, M_TOP, "oklch(0.19 0.035 190)", M_R, "oklch(0.58 0.055 190)", 1))
    const screen = [
      // top bar
      rect(3, mh - 13, mw - 6, 10, 4, { fill: "oklch(0.28 0.045 190)" }),
      circle(9, mh - 8, 1.8, { fill: PEACH }),
      circle(14.5, mh - 8, 1.8, { fill: TEAL }),
      circle(20, mh - 8, 1.8, { fill: CREAM, opacity: 0.7 }),
      // left rail
      rect(7, 8, 9, mh - 24, 2.5, { fill: "oklch(0.26 0.04 190)" }),
      rect(9, mh - 22, 5, 3, 1.5, { fill: TEAL }),
      rect(9, mh - 28, 5, 3, 1.5, { fill: CREAM, opacity: 0.4 }),
      rect(9, mh - 34, 5, 3, 1.5, { fill: CREAM, opacity: 0.4 }),
      // the answer card
      rect(21, 24, 44, 25, 4, { fill: "oklch(0.24 0.04 190)", stroke: PEACH, stroke_width: 0.9, stroke_opacity: 0.8 }),
      path(sparkD(5.2), { fill: PEACH_L, transform: "translate(28 42)" }),
      ...SCREEN_LINES.map(({ len, d, color, style }, i) =>
        path(d, {
          stroke: color, stroke_width: 2.6, stroke_linecap: "round", fill: "none",
          "data-line": i + 1, "data-len": len,
          style: `stroke-dasharray:0px 99px${style ? `;${style}` : ""}`,
        })),
      // side widgets
      rect(70, 33, 17, 16, 3, { fill: "oklch(0.24 0.04 190)" }),
      rect(73, 36, 3.2, 6, 1, { fill: PEACH }),
      rect(78, 36, 3.2, 9, 1, { fill: TEAL }),
      rect(83, 36, 3.2, 4, 1, { fill: PEACH, opacity: 0.8 }),
      rect(70, 12, 17, 16, 3, { fill: "oklch(0.24 0.04 190)" }),
      circle(78.5, 20, 5.5, { fill: "none", stroke: TEAL, stroke_width: 2.2 }),
      path("M78.5 14.5 A5.5 5.5 0 0 1 84 20", { fill: "none", stroke: PEACH, stroke_width: 2.2, stroke_linecap: "round" }),
      rect(21, 10, 44, 9, 4.5, { fill: "oklch(0.15 0.03 190)", stroke: TEAL, stroke_width: 0.7, stroke_opacity: 0.6 }),
    ]
    // the screen is dark until the output arrives; --scr (set by the run time on the station) lights the content
    o.push(onPlane(planeLeft(p, mu0, -6, 28), [
      rect(3, 3, mw - 6, mh - 6, 4, { fill: url("gScreen") }),
      `<g style="opacity:var(--scr,0)">${screen.join("")}</g>`,
    ]))
    return { platform: art, objects: o.join(""), shadow, anchors: { left: P(cu - 46, cv - 9, 58) } }
  }

  const stations = [station1(), station2(), station3(), station4()]

  // ---------- the floor ----------
  const grid = []
  for (let k = -14; k < 6; k++) {
    const [a, b] = [P(k * 60, -900, FLOOR), P(k * 60, 200, FLOOR)]
    grid.push(`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`)
  }
  for (let k = -16; k < 4; k++) {
    const [a, b] = [P(-600, k * 60, FLOOR), P(200, k * 60, FLOOR)]
    grid.push(`M${f(a[0])} ${f(a[1])} L${f(b[0])} ${f(b[1])}`)
  }
  const floor = path(grid.join(" "), { fill: "none", stroke: "#fff", stroke_width: 0.8, opacity: 0.045 })

  // ---------- the packet ----------
  // The run time moves this: the bead that leads the glow as the line powers up.
  const bead = `<circle r="16" fill="${url("gBead")}" opacity="0.8"/><circle r="5.4" fill="oklch(0.98 0.03 80)"/>`

  // ---------- what the run time needs to know ----------
  // (draw everything that registers a filter before `defs` is read below)
  const lineArt = { base: lineBase(), lit: lineLit() }
  const toStage = ([x, y]) => [Math.round((FRAME.x + x * FRAME.k) * 10) / 10, Math.round((FRAME.y + y * FRAME.k) * 10) / 10]
  const centres = STATIONS.map(([u, v]) => P(u, v, 0))
  return {
    frame: FRAME,
    defs: defs.join(""), // keep this property after every call that can add a filter
    floor,
    /** Where each station sits on the floor, for the tint filter regions (scene units, before FRAME is applied). */
    stations: stations.map((st, i) => {
      const [cx, cy] = centres[i]
      const gid = i === 0 ? "gGlowT" : "gGlowP"
      return {
        shadow: st.shadow,
        glow: ellipse(...P(...STATIONS[i], FLOOR), 150, 86, { fill: url(gid) }),
        platform: st.platform,
        objects: st.objects,
        // the dimming filter must cover the whole station: the deck and legs, and everything standing on it
        region: { x: Math.round(cx - 175), y: Math.round(cy - 235), w: 350, h: 375 },
        anchors: Object.fromEntries(Object.entries(st.anchors).map(([k, v]) => [k, toStage(v)])),
      }
    }),
    route: {
      base: lineArt.base,
      lit: lineArt.lit,
      /** The path the glow and the streaks are drawn along, in scene units. */
      d: route.d,
      len: Math.round(route.len * 100) / 100,
      /** [x, y, angle in degrees, arc length] every ~5 units, in scene units */
      points: route.samples.map(([x, y, a, s]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(a * 10) / 10, Math.round(s * 10) / 10]),
      /** How far along the line (0 to 1) it meets each station: web, AI engineering, GenAI, output. */
      reach: route.reach,
    },
    streak: STREAK_LAYERS,
    bead,
    screenLines: SCREEN_LINES.map((l) => l.len),
  }
}
