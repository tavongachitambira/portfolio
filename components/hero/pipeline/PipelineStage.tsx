"use client"

import { useEffect, useRef, type CSSProperties } from "react"

import { createController } from "@/components/hero/pipeline/controller"
import { labelBoxes, leaderPath, NAME_H } from "@/components/hero/pipeline/layout"
import { scene } from "@/components/hero/pipeline/scene.generated"
import { trackStage } from "@/components/hero/pipeline/tracker"
import { pipelineCopy, pipelineStops } from "@/lib/data/pipeline"
import { stationSink, stationTint, STREAKS, timeline } from "@/lib/pipeline"

/* The first screen of the landing page's right column: how web development, AI engineering and GenAI connect, as four
   isometric stations on one glowing line. It lands dim with only the web station awake and powers itself up when it
   comes into view: the glow runs from input to output, each station switching on as it arrives, and light streaks keep
   flowing along it afterwards. Scrolling does not drive it; the page is a stack of screens, one per section
   (app/page.tsx), and this is the first.

   Where things live:
     scene.generated.ts   the art, written by scripts/pipeline-scene (pnpm gen:pipeline). Never edit by hand.
     lib/pipeline.ts      time -> what is lit, how far the glow has run, where the streaks and the bead are. Pure.
     controller.ts        writes one frame of that into the nodes rendered below, by data attribute.
     tracker.ts           starts the power-up when the stage is in view and the loader has lifted.
     layout.ts            where the labels and their leader lines sit.
     styles/pipeline.css  sizes, type and the narrow layout.

   The markup is the p = 0 picture, so the server renders exactly what lands on screen; the controller takes over once
   hydrated. Nothing in the initial markup depends on the visitor's motion preference (the server cannot know it): with
   reduced motion the controller draws the finished picture instead.
   Was: a pinned stage that the scroll powered up (a sticky stage in a tall wrapper), three pipes with an arrow every
   68 units, and a rail of four dots down the side. */

const vars = (o: Record<string, string | number>) => o as CSSProperties

const { frame } = scene
const FRAME = `translate(${frame.x} ${frame.y}) scale(${frame.k})`
const VIEW = `0 0 ${frame.size} ${frame.size}`
const START = timeline(0, scene.route.reach)

// the order things overlap in: far ones first
const STATIONS_BACK_TO_FRONT = [3, 2, 1, 0]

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

export function PipelineStage() {
  const rootRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const { draw } = createController(root)
    return trackStage(root, draw)
  }, [])

  return (
    <section ref={rootRef} className="sx-root screen" aria-labelledby="sx-heading" data-screen="hero">
      <div className="sx-frame screen-fx">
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
              frame (the streaks and the bead) is not repainted together with what only changes now and then, and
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

          {/* the line: the channel it runs in, and the glow that is revealed along it as it powers up */}
          <svg className="sx-svg" viewBox={VIEW} aria-hidden="true" focusable="false">
            <g transform={FRAME}>
              <g dangerouslySetInnerHTML={{ __html: scene.route.base }} />
              <g data-line-lit strokeDasharray="0 99999" dangerouslySetInnerHTML={{ __html: scene.route.lit }} />
            </g>
          </svg>

          {/* what moves along the line, redrawn on every frame: the light streaks and the packet that leads the glow.
              Under the stations' objects, so they slip behind the decks' furniture like the line does. */}
          <svg className="sx-svg sx-fly" viewBox={VIEW} aria-hidden="true" focusable="false">
            <g transform={FRAME}>
              {Array.from({ length: STREAKS }, (_, k) => (
                <g key={k} data-streak={k} opacity="0" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  {scene.streak.map((layer, j) => (
                    <path
                      key={j}
                      data-streak-layer={`${k}-${j}`}
                      d={scene.route.d}
                      stroke={layer.color}
                      strokeOpacity={layer.opacity}
                      strokeWidth={layer.width}
                      strokeDasharray={`${layer.len} 99999`}
                      strokeDashoffset={layer.len}
                    />
                  ))}
                </g>
              ))}
              <g data-bead opacity="0" dangerouslySetInnerHTML={{ __html: scene.bead }} />
            </g>
          </svg>

          {/* what stands on the decks, and the lines to the labels */}
          <svg className="sx-svg" viewBox={VIEW} aria-hidden="true" focusable="false">
            <g transform={FRAME}>
              {STATIONS_BACK_TO_FRONT.map((i) => (
                <Station key={i} i={i} html={scene.stations[i].objects} />
              ))}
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
        </div>

        {/* The cue stays once the picture is finished: the next screen is one scroll away. */}
        <div className="sx-cue">
          <div className="sx-cue-a" aria-hidden="true">
            <span className="sx-chev">{chevron}</span>
            Scroll
          </div>
        </div>
      </div>
    </section>
  )
}
