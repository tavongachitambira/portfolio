/* Isometric helpers for the hero's pipeline scene (see scene.mjs). Everything is computed in screen space,
   so the output is plain SVG: no transforms to resolve at run time.

   World axes: u runs down-right, v runs down-left, z is up. P() turns a world point into a screen point. */

export const C = Math.sqrt(3) / 2
export const S = 0.5
/** Screen position of world (0, 0, 0). */
export const OX = 190
export const OY = 664

export const P = (u, v, z = 0) => [OX + (u - v) * C, OY + (u + v) * S - z]

/** A number as short SVG text: two decimals, trailing zeros dropped, never "-0". */
export function f(n) {
  const s = n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
  return s === "-0" || s === "" ? "0" : s
}

/** An attribute list from an object. `cls` is `class`, and underscores become hyphens (`stroke_width`). */
export function attrs(d) {
  const out = Object.entries(d).map(([k, v]) => `${k === "cls" ? "class" : k.replace(/_/g, "-")}="${v}"`)
  return out.length ? ` ${out.join(" ")}` : ""
}

export const ptsAttr = (pts) => pts.map(([x, y]) => `${f(x)},${f(y)}`).join(" ")

export const poly = (pts, a = {}) => `<polygon points="${ptsAttr(pts)}"${attrs(a)}/>`
export const path = (d, a = {}) => `<path d="${d}"${attrs(a)}/>`
export const pline = (pts, close = false) =>
  "M" + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L") + (close ? " Z" : "")
export const ellipse = (cx, cy, rx, ry, a = {}) =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}"${attrs(a)}/>`
export const circle = (cx, cy, r, a = {}) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"${attrs(a)}/>`
export const rect = (x, y, w, h, rx = 0, a = {}) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${rx ? ` rx="${f(rx)}"` : ""}${attrs(a)}/>`
export const group = (inner, a = {}) => `<g${attrs(a)}>${Array.isArray(inner) ? inner.join("") : inner}</g>`

/** The bounding box [minX, minY, maxX, maxY] of a list of [x, y] points. */
export function bbox(pts) {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

// ---------- geometry ----------

/** Convex hull (Andrew's monotone chain). */
export function hull(points) {
  const key = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`
  const seen = new Map()
  for (const [x, y] of points) {
    const p = [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]
    seen.set(key(p), p)
  }
  const pts = [...seen.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (pts.length <= 2) return pts
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo = []
  for (const p of pts) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop()
    lo.push(p)
  }
  const up = []
  for (const p of [...pts].reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop()
    up.push(p)
  }
  return [...lo.slice(0, -1), ...up.slice(0, -1)]
}

/** Sutherland-Hodgman clip of a polygon against the vertical line x = x0, keeping the left or the right side. */
export function clipX(polyPts, x0, keepLeft) {
  const inside = (p) => (keepLeft ? p[0] <= x0 : p[0] >= x0)
  const out = []
  const n = polyPts.length
  for (let i = 0; i < n; i++) {
    const a = polyPts[i]
    const b = polyPts[(i + 1) % n]
    const ia = inside(a)
    const ib = inside(b)
    if (ia) out.push(a)
    if (ia !== ib) {
      const t = (x0 - a[0]) / (b[0] - a[0])
      out.push([x0, a[1] + t * (b[1] - a[1])])
    }
  }
  return out
}

/** A rounded rectangle in (u, v) as a polyline: `n` segments per corner. */
export function rrect(u0, v0, u1, v1, r, n = 5) {
  const pts = []
  const corners = [
    [u0 + r, v0 + r, Math.PI, 1.5 * Math.PI],
    [u1 - r, v0 + r, 1.5 * Math.PI, 2 * Math.PI],
    [u1 - r, v1 - r, 0, 0.5 * Math.PI],
    [u0 + r, v1 - r, 0.5 * Math.PI, Math.PI],
  ]
  for (const [cu, cv, a0, a1] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n
      pts.push([cu + r * Math.cos(a), cv + r * Math.sin(a)])
    }
  }
  return pts
}

/** A waypoint route with its corners rounded by quadratic curves (radius at most R, and never more than half a leg). */
export function rounded(way, R, n = 7) {
  const out = [way[0]]
  const unit = (p, q) => {
    const dx = p[0] - q[0]
    const dy = p[1] - q[1]
    const l = Math.hypot(dx, dy)
    return [dx / l, dy / l, l]
  }
  for (let i = 1; i < way.length - 1; i++) {
    const a = way[i - 1]
    const b = way[i]
    const c = way[i + 1]
    const [ux, uy, la] = unit(a, b)
    const [wx, wy, lc] = unit(c, b)
    const r = Math.min(R, la / 2, lc / 2)
    const p1 = [b[0] + ux * r, b[1] + uy * r]
    const p2 = [b[0] + wx * r, b[1] + wy * r]
    for (let k = 0; k <= n; k++) {
      const t = k / n
      out.push([
        (1 - t) ** 2 * p1[0] + 2 * (1 - t) * t * b[0] + t * t * p2[0],
        (1 - t) ** 2 * p1[1] + 2 * (1 - t) * t * b[1] + t * t * p2[1],
      ])
    }
  }
  out.push(way[way.length - 1])
  return out
}

/** Points at uniform arc length along a screen polyline: [x, y, angle in degrees, arc length so far], and the total length. */
export function resample(pts, step) {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  }
  const total = cum[cum.length - 1]
  const n = Math.max(2, Math.floor(total / step) + 1)
  const out = []
  let j = 1
  for (let k = 0; k <= n; k++) {
    const s = Math.min(total, (k * total) / n)
    while (j < pts.length - 1 && cum[j] < s) j++
    const seg = cum[j] - cum[j - 1] || 1
    const t = (s - cum[j - 1]) / seg
    const x = pts[j - 1][0] + t * (pts[j][0] - pts[j - 1][0])
    const y = pts[j - 1][1] + t * (pts[j][1] - pts[j - 1][1])
    const angle = (Math.atan2(pts[j][1] - pts[j - 1][1], pts[j][0] - pts[j - 1][0]) * 180) / Math.PI
    out.push([x, y, angle, s])
  }
  return { samples: out, total }
}

// ---------- planes: a matrix that lays flat 2D art onto an isometric plane ----------
// (ox, oy) is the screen position the art's local origin lands on, i.e. P(u, v, z) of its corner. The matrices keep
// three decimals so the art stays on its face to a fraction of a pixel.

const m = (n) => n.toFixed(3).replace(/0+$/, "").replace(/\.$/, "")

/** The face that looks toward +v: local x runs along +u, local y is up. */
export const planeFrontLeft = (ox, oy) => `matrix(${m(C)} ${m(S)} 0 -1 ${f(ox)} ${f(oy)})`

/** The face that looks toward +u: local x runs along -v, local y is up. */
export const planeFrontRight = (ox, oy) => `matrix(${m(C)} ${m(-S)} 0 -1 ${f(ox)} ${f(oy)})`

/** A horizontal plane: local x runs along +u, local y along +v. */
export const planeGround = (ox, oy) => `matrix(${m(C)} ${m(S)} ${m(-C)} ${m(S)} ${f(ox)} ${f(oy)})`
