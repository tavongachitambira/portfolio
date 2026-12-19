import { scene } from "@/components/hero/pipeline/scene.generated"
import {
  activeStation,
  arrowPhase,
  arrowPose,
  beadPose,
  pipeTint,
  stationSink,
  stationTint,
  timeline,
  type Route,
} from "@/lib/pipeline"

/* Draws one frame of the pipeline. PipelineStage renders the markup once, tagged with data attributes; this finds
   those nodes at mount and, for a given p, writes the attributes and custom properties that change with it. React is
   never asked to re-render while the page scrolls.

   Every write goes through a setter that remembers the last value and only touches the DOM when it differs, so a frame
   that changes nothing costs nothing, and a frame inside one station's ramp does not disturb the others.

   Attributes the markup carries (see PipelineStage):
     data-st="i"        station wrapper (two per station: under and over the pipes): transform, --lit, --scr
     data-fx="i"        its filter (the dim, grey look) and data-tint="i", the filter's colour matrix
     data-glow="i"      the light on the floor around a station
     data-pipe-fx="i"   a pipe's dark tube (filter) and data-pipe-tint="i", its colour matrix
     data-pipe-lit="i"  a pipe's glowing core, revealed with a dash
     data-arrow="i-k"   the k-th arrow on pipe i;   data-bead   the packet at the head of a filling pipe
     data-gear="n"      the four turning gears;     data-line="n"   the three text lines on the output screen
     data-label="i" / data-leader="i"   words and lines, dimmed with their station
     data-pip="i" / data-rail           the scroll dots: they live in the left aside (ProgressRail), so they are
                                        looked up in `rail`, not in `root` */

const routes: Route[] = scene.pipes.map((p) => ({ len: p.len, points: p.points }))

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

export interface Hand {
  /** 0 to 1: how visible the dot rail is. */
  rail: number
}

export function createController(root: HTMLElement, rail: HTMLElement | null) {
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

  const pipes = each(3).map((i) => ({
    filter: attr(all(`[data-pipe-fx="${i}"]`), "filter"),
    tint: attr(all(`[data-pipe-tint="${i}"]`), "values"),
    dash: attr(all(`[data-pipe-lit="${i}"]`), "stroke-dasharray"),
  }))

  const arrows = scene.arrowCounts.flatMap((count, pipe) =>
    each(count).map((k) => {
      const nodes = all(`[data-arrow="${pipe}-${k}"]`)
      return { pipe, k, move: attr(nodes, "transform"), fade: attr(nodes, "opacity") }
    }),
  )

  const bead = { move: attr(all("[data-bead]"), "transform"), fade: attr(all("[data-bead]"), "opacity") }

  const gears = each(4).map((n) => css(all<Styled>(`[data-gear="${n + 1}"]`), "transform"))
  const lines = each(3).map((n) => {
    const nodes = all<Styled>(`[data-line="${n + 1}"]`)
    return { len: scene.screenLines[n], dash: css(nodes, "stroke-dasharray") }
  })

  // the dots sit in the left aside, outside `root`
  const inRail = <T extends Element = Element>(selector: string) =>
    rail ? Array.from(rail.querySelectorAll<T>(selector)) : []
  const pips = each(4).map((i) => attr(inRail(`[data-pip="${i}"]`), "data-state"))
  const railFade = css(rail ? [rail] : [], "opacity")

  const fin = css([root], "--fin")

  /** `flowMs` is how long the arrows have been flowing: they drift with time, not with the scroll position. */
  function draw(p: number, hand: Hand, flowMs = 0) {
    const tl = timeline(p)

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

    pipes.forEach((pipe, i) => {
      const fill = tl.fill[i]
      const on = fill >= 0.1
      pipe.dash(`${r1(fill * routes[i].len)} 9999`)
      pipe.filter(on ? null : `url(#sx-ptint-${i})`)
      if (!on) pipe.tint(pipeTint(fill))
    })

    const phase = arrowPhase(flowMs)
    for (const a of arrows) {
      const pose = arrowPose(routes[a.pipe], a.k, tl.fill[a.pipe], phase)
      if (!pose) {
        a.fade("0")
      } else {
        a.move(`translate(${r2(pose.x)} ${r2(pose.y)}) rotate(${r1(pose.angle)})`)
        a.fade(r2(pose.opacity))
      }
    }

    const head = beadPose(routes, tl.fill)
    if (!head) {
      bead.fade("0")
    } else {
      bead.move(`translate(${r2(head.x)} ${r2(head.y)})`)
      bead.fade(r2(head.opacity))
    }

    gears.forEach((put, n) => put(`rotate(${r1(tl.gears[n])}deg)`))
    lines.forEach((line, n) => line.dash(`${r1(tl.lines[n] * line.len)}px 99px`))

    const active = activeStation(tl.lit)
    pips.forEach((put, i) => put(i === active ? "on" : i < active ? "past" : null))
    railFade(r3(hand.rail))

    // the hint gives way to the line that says what the finished picture means
    fin(r3(tl.done))
  }

  return { draw }
}
