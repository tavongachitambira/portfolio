import { scene } from "@/components/hero/pipeline/scene.generated"
import {
  beadPose,
  gearAngles,
  stationSink,
  stationTint,
  STREAKS,
  streakDash,
  streaks,
  timeline,
  type Route,
} from "@/lib/pipeline"

/* Draws one frame of the pipeline. PipelineStage renders the markup once, tagged with data attributes; this finds
   those nodes at mount and, for a given moment of the power-up, writes the attributes and custom properties that change
   with it. React is never asked to re-render while the picture plays.

   Every write goes through a setter that remembers the last value and only touches the DOM when it differs, so a frame
   that changes nothing costs nothing, and a frame inside one station's ramp does not disturb the others.

   Attributes the markup carries (see PipelineStage):
     data-st="i"            station wrapper (two per station: under and over the line): transform, --lit, --scr
     data-fx="i"            its filter (the dim, grey look) and data-tint="i", the filter's colour matrix
     data-glow="i"          the light on the floor around a station
     data-line-lit          the line's glow, revealed along the route with a dash
     data-streak="k"        the k-th light streak (opacity), data-streak-layer="k-j" its layers (dash offset)
     data-bead              the packet at the head of the glow
     data-gear="n"          the four turning gears;     data-line="n"   the three text lines on the output screen
     data-label="i" / data-leader="i"   words and lines, dimmed with their station
   Was also: data-pipe-*, data-arrow and data-pip (three pipes with their own fills, an arrow every 68 units, and the
   scroll dots that now live in the left aside's numbered nav). */

const route: Route = { len: scene.route.len, points: scene.route.points }

const r1 = (x: number) => String(Math.round(x * 10) / 10)
const r2 = (x: number) => String(Math.round(x * 100) / 100)
const r3 = (x: number) => String(Math.round(x * 1000) / 1000)

type Put = (value: string | null) => void
type Styled = HTMLElement | SVGElement

/** Sets an attribute on every node, but only when the value is not the one written last. null removes it. */
function attr(nodes: readonly Element[], name: string): Put {
  let last: string | null | undefined
  return (value) => {
    if (value === last) return
    last = value
    for (const node of nodes) {
      if (value === null) node.removeAttribute(name)
      else node.setAttribute(name, value)
    }
  }
}

/** The same for an inline style property or custom property. */
function css(nodes: readonly Styled[], name: string): Put {
  let last: string | null | undefined
  return (value) => {
    if (value === last) return
    last = value
    for (const node of nodes) {
      if (value === null) node.style.removeProperty(name)
      else node.style.setProperty(name, value)
    }
  }
}

export function createController(root: HTMLElement) {
  const all = <T extends Element = Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector))
  const each = (n: number) => Array.from({ length: n }, (_, i) => i)

  const stations = each(4).map((i) => {
    const wrappers = all<Styled>(`[data-st="${i}"]`)
    return {
      sink: attr(wrappers, "transform"),
      filter: attr(all(`[data-fx="${i}"]`), "filter"),
      tint: attr(all(`[data-tint="${i}"]`), "values"),
      glow: attr(all(`[data-glow="${i}"]`), "opacity"),
      lit: css(wrappers, "--lit"),
      scr: css(wrappers, "--scr"),
      label: css(all<Styled>(`[data-label="${i}"], [data-leader="${i}"]`), "--lit"),
    }
  })

  const glow = attr(all("[data-line-lit]"), "stroke-dasharray")

  const streak = each(STREAKS).map((k) => ({
    fade: attr(all(`[data-streak="${k}"]`), "opacity"),
    layers: scene.streak.map((layer, j) => ({ len: layer.len, put: attr(all(`[data-streak-layer="${k}-${j}"]`), "stroke-dashoffset") })),
  }))

  const bead = { move: attr(all("[data-bead]"), "transform"), fade: attr(all("[data-bead]"), "opacity") }

  const gears = each(4).map((n) => css(all<Styled>(`[data-gear="${n + 1}"]`), "transform"))
  const lines = each(3).map((n) => {
    const nodes = all<Styled>(`[data-line="${n + 1}"]`)
    return { len: scene.screenLines[n], dash: css(nodes, "stroke-dasharray") }
  })

  const fin = css([root], "--fin")

  /** `p` is how far the power-up has got (0 to 1), `ms` how long the picture has been running: the streaks and the
      gears go on with time after p reaches 1. With `motion` off (reduced motion) nothing moves: no streaks, gears at rest. */
  function draw(p: number, ms = 0, motion = true) {
    const tl = timeline(p, scene.route.reach)

    stations.forEach((s, i) => {
      const lit = tl.lit[i]
      const on = lit >= 0.999
      s.sink(`translate(0 ${r2(stationSink(lit))})`)
      // a station that is fully lit carries no filter at all, so it is drawn crisp and costs nothing
      s.filter(on ? null : `url(#sx-tint-${i})`)
      if (!on) s.tint(stationTint(lit))
      s.glow(r3(0.55 * lit))
      s.lit(r3(lit))
      if (i === 3) s.scr(r3(tl.screen))
      s.label(r3(lit))
    })

    const glowLen = tl.fill * route.len
    glow(`${r1(glowLen)} 99999`)

    const runs = motion ? streaks(route.len, glowLen, ms) : []
    streak.forEach((s, k) => {
      const run = runs[k]
      if (!run || run.opacity <= 0.004) {
        s.fade("0")
        return
      }
      s.fade(r2(run.opacity))
      for (const layer of s.layers) layer.put(r1(streakDash(run.head, layer.len)))
    })

    const head = beadPose(route, tl.fill)
    if (!head) {
      bead.fade("0")
    } else {
      bead.move(`translate(${r2(head.x)} ${r2(head.y)})`)
      bead.fade(r2(head.opacity))
    }

    const spin = motion ? gearAngles(ms) : ([0, 0, 0, 0] as const)
    gears.forEach((put, n) => put(`rotate(${r1(spin[n])}deg)`))
    lines.forEach((line, n) => line.dash(`${r1(tl.lines[n] * line.len)}px 99px`))

    // the hint gives way to the line that says what the finished picture means
    fin(r3(tl.done))
  }

  return { draw }
}
