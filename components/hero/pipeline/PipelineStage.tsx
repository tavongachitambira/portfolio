"use client"

import { useEffect, useRef, type CSSProperties, type MouseEvent } from "react"

import { createController } from "@/components/hero/pipeline/controller"
import { labelBoxes, leaderPath, NAME_H } from "@/components/hero/pipeline/layout"
import { scene } from "@/components/hero/pipeline/scene.generated"
import { trackPin } from "@/components/hero/pipeline/tracker"
import { pipelineCopy, pipelineStops } from "@/lib/data/pipeline"
import { activeStation, pipeTint, routeBounds, stationSink, stationTint, timeline } from "@/lib/pipeline"

/* The first screen of the landing page's right column: how web development, AI engineering and GenAI connect, as
   four isometric stations joined by three pipes. It starts dim with only the web station awake; scrolling a short
   stretch (the stage stays pinned while it does) switches the line on from input to output, and the dots on the right
   count the stations. Past that it scrolls away like any other block and "Who's behind the code" follows.

   Where things live:
     scene.generated.ts   the art, written by scripts/pipeline-scene (pnpm gen:pipeline). Never edit by hand.
     lib/pipeline.ts      p -> what is lit, how far each pipe has filled, where the arrows are. Pure, unit-tested.
     controller.ts        writes one frame of that into the nodes rendered below, by data attribute.
     tracker.ts           scroll position -> p, with a short ease.
     layout.ts            where the labels and their leader lines sit.
     styles/pipeline.css  the pin (sticky + a tall wrapper), sizes, type and the narrow layout.

   The markup is the p = 0 picture, so the server renders exactly what lands on screen; the controller takes over once
   hydrated. Nothing in the initial markup depends on the visitor's motion preference (the server cannot know it): with
   reduced motion the CSS gives the pin no length and the controller draws p = 1. */

const vars = (o: Record<string, string | number>) => o as CSSProperties

const { frame } = scene
const FRAME = `translate(${frame.x} ${frame.y}) scale(${frame.k})`
const VIEW = `0 0 ${frame.size} ${frame.size}`
const START = timeline(0)

// the order things overlap in: far ones first
const STATIONS_BACK_TO_FRONT = [3, 2, 1, 0]
const PIPES_BACK_TO_FRONT = [2, 1, 0]

// the area a pipe's dimming filter covers: its points, with room for the tube, its glow and the shadow 37 units below
const pipeRegions = scene.pipes.map((p) => {
  const box = routeBounds({ len: p.len, points: p.points }, 34)
  return { ...box, h: box.h + 40 }
})

const r2 = (x: number) => String(Math.round(x * 100) / 100)

/** One station's art in one layer: a wrapper that sinks it and carries --lit, around one that dims it. */
function Station({ i, html }: { i: number; html: string }) {
  const lit = START.lit[i]
  return (
    <g data-st={i} transform={`translate(0 ${r2(stationSink(lit))})`} style={vars({ "--lit": lit, "--scr": 0 })}>
      <g data-fx={i} filter={`url(#sx-tint-${i})`} dangerouslySetInnerHTML={{ __html: html }} />
    </g>
  )
}

function Label({ i }: { i: number }) {
  const stop = pipelineStops[i]
  const box = labelBoxes[i]
  const end = box.align === "end"
  // the lamp is the site's own: unlit glass means still learning
  const lamp = stop.learning ? <span className="bulb sx-lamp" aria-hidden="true" /> : null
  return (
    <li
      className="sx-lab"
      data-label={i}
      data-align={box.align}
      style={vars({ "--x": box.x, "--y": box.y, "--w": box.w, "--nh": NAME_H, "--lit": START.lit[i] })}
    >
      <div className="sx-ln">
        {end && lamp}
        <span>{stop.name}</span>
        {!end && lamp}
        {stop.learning && <span className="sr-only"> (currently learning)</span>}
      </div>
      <div className="sx-ls">({stop.detail.join(", ")})</div>
    </li>
  )
}

const chevron = (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
)

export function PipelineStage({
  onContinue,
}: {
  /** Called with the click on "Who's behind the code", so the page can scroll there the way its nav links do. */
  onContinue?: (e: MouseEvent<HTMLAnchorElement>, href: string) => void
}) {
  const rootRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    const pin = pinRef.current
    const sticky = stickyRef.current
    if (!root || !pin || !sticky) return
    const { draw } = createController(root)
    return trackPin(pin, sticky, draw)
  }, [])

  return (
    <section ref={rootRef} className="sx-root" aria-labelledby="sx-heading">
      <div ref={pinRef} className="sx-pin">
        <div ref={stickyRef} className="sx-sticky">
          <div className="sx-frame">
            <div className="sx-title">
              <p className="sx-eyebrow">{pipelineCopy.eyebrow}</p>
              <h2 id="sx-heading" className="sx-h">
                {pipelineCopy.headline[0]}
                <br />
                <span>{pipelineCopy.headline[1]}</span>
              </h2>
              <p className="sx-sub" aria-hidden="true">
                <span className="sx-hint">{pipelineCopy.hint}</span>
                <span className="sx-done">{pipelineCopy.done}</span>
              </p>
            </div>

            <div className="sx-sq">
              <p className="sr-only">{pipelineCopy.summary}</p>

              {/* Four layers of one picture, drawn back to front. They are separate SVGs so that what moves on every
                  scroll frame (the arrows) is not repainted together with what only changes now and then, and
                  because Safari is quicker with several small filters than with one big drawing. All share one
                  viewBox; the gradients and blurs live in the first and are referenced from the others. */}

              {/* floor, soft shadows, light on the floor, the stations' decks */}
              <svg className="sx-svg" viewBox={VIEW} aria-hidden="true" focusable="false">
                <defs dangerouslySetInnerHTML={{ __html: scene.defs }} />
                <defs>
                  {scene.stations.map((st, i) => (
                    <filter
                      key={i}
                      id={`sx-tint-${i}`}
                      filterUnits="userSpaceOnUse"
                      x={st.region.x}
                      y={st.region.y}
                      width={st.region.w}
                      height={st.region.h}
                      colorInterpolationFilters="sRGB"
                    >
                      <feColorMatrix data-tint={i} type="matrix" values={stationTint(START.lit[i])} />
                    </filter>
                  ))}
                  {pipeRegions.map((box, i) => (
                    <filter
                      key={i}
                      id={`sx-ptint-${i}`}
                      filterUnits="userSpaceOnUse"
                      x={box.x}
                      y={box.y}
                      width={box.w}
                      height={box.h}
                      colorInterpolationFilters="sRGB"
                    >
                      <feColorMatrix data-pipe-tint={i} type="matrix" values={pipeTint(START.fill[i])} />
                    </filter>
                  ))}
                </defs>
                <g transform={FRAME}>
                  <g dangerouslySetInnerHTML={{ __html: scene.floor }} />
                  {STATIONS_BACK_TO_FRONT.map((i) => (
                    <g key={i}>
                      <g dangerouslySetInnerHTML={{ __html: scene.stations[i].shadow }} />
                      <g
                        data-glow={i}
                        opacity={r2(0.55 * START.lit[i])}
                        dangerouslySetInnerHTML={{ __html: scene.stations[i].glow }}
                      />
                    </g>
                  ))}
                  {STATIONS_BACK_TO_FRONT.map((i) => (
                    <Station key={i} i={i} html={scene.stations[i].platform} />
                  ))}
                </g>
              </svg>

              {/* the pipes: a dark tube, and a glowing core that fills along it */}
              <svg className="sx-svg" viewBox={VIEW} aria-hidden="true" focusable="false">
                <g transform={FRAME}>
                  {PIPES_BACK_TO_FRONT.map((i) => (
                    <g key={i}>
                      <g
                        data-pipe-fx={i}
                        filter={`url(#sx-ptint-${i})`}
                        dangerouslySetInnerHTML={{ __html: scene.pipes[i].base }}
                      />
                      <g
                        data-pipe-lit={i}
                        strokeDasharray="0 9999"
                        dangerouslySetInnerHTML={{ __html: scene.pipes[i].lit }}
                      />
                    </g>
                  ))}
                </g>
              </svg>

              {/* the arrows that ride the lit pipes: the only thing that is redrawn on every scroll frame */}
              <svg className="sx-svg sx-fly" viewBox={VIEW} aria-hidden="true" focusable="false">
                <g transform={FRAME}>
                  {scene.arrowCounts.flatMap((count, pipe) =>
                    Array.from({ length: count }, (_, k) => (
                      <g
                        key={`${pipe}-${k}`}
                        data-arrow={`${pipe}-${k}`}
                        opacity="0"
                        dangerouslySetInnerHTML={{ __html: scene.arrow }}
                      />
                    )),
                  )}
                </g>
              </svg>

              {/* what stands on the decks, the packet that leads a filling pipe, and the lines to the labels */}
              <svg className="sx-svg" viewBox={VIEW} aria-hidden="true" focusable="false">
                <g transform={FRAME}>
                  {STATIONS_BACK_TO_FRONT.map((i) => (
                    <Station key={i} i={i} html={scene.stations[i].objects} />
                  ))}
                  <g data-bead opacity="0" dangerouslySetInnerHTML={{ __html: scene.bead }} />
                </g>
                <g>
                  {labelBoxes.map((_, i) => {
                    const path = leaderPath(i)
                    const end = path[path.length - 1]
                    return (
                      <g key={i} data-leader={i} style={vars({ "--lit": START.lit[i] })}>
                        <polyline
                          className="sx-ld"
                          vectorEffect="non-scaling-stroke"
                          points={path.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" ")}
                        />
                        <circle className="sx-dot" cx={r2(end[0])} cy={r2(end[1])} r="3" />
                      </g>
                    )
                  })}
                </g>
              </svg>

              <ol className="sx-labs">
                {pipelineStops.map((stop, i) => (
                  <Label key={stop.id} i={i} />
                ))}
              </ol>

              {/* the dots: one per station, only while the hero is being scrolled */}
              <div className="sx-rail" data-rail aria-hidden="true">
                {pipelineStops.map((stop, i) => (
                  <span
                    key={stop.id}
                    className="sx-pip"
                    data-pip={i}
                    data-state={i === activeStation(START.lit) ? "on" : undefined}
                  />
                ))}
              </div>
            </div>

            <div className="sx-cue">
              <div className="sx-cue-a" aria-hidden="true">
                {chevron}
                Scroll
              </div>
              <div className="sx-cue-b">
                <a
                  className="sx-cta clay clay-btn"
                  href={pipelineCopy.nextHref}
                  onClick={onContinue ? (e) => onContinue(e, pipelineCopy.nextHref) : undefined}
                >
                  {pipelineCopy.next}
                  {chevron}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
