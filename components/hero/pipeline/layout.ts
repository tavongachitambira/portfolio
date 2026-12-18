import { scene } from "@/components/hero/pipeline/scene.generated"

/* Where the words sit on the picture, in stage units: the 780 x 780 box every coordinate in the scene is in once
   `scene.frame` is applied. The CSS turns one unit into `--u` (the stage's width / 780), so the labels scale with the
   drawing. Kept apart from the component so the geometry can be unit-tested (tests/pipeline-layout.test.ts). */

export type Edge = "start" | "end"

export interface LabelBox {
  /** Left edge, top edge and width of the label. */
  x: number
  y: number
  w: number
  /** Which edge the text hugs. "end" labels are right-aligned and sit to the left of their station. */
  align: Edge
}

/** The name line is this tall, so a leader that leaves the label at `y + NAME_H / 2` meets the middle of the name. */
export const NAME_H = 18

/** One per station, in the order a signal travels: web, AI engineering, GenAI, output. */
export const labelBoxes: readonly LabelBox[] = [
  { x: 410, y: 650, w: 330, align: "start" },
  { x: 24, y: 444, w: 300, align: "end" },
  { x: 0, y: 116, w: 172, align: "end" },
  { x: 196, y: 50, w: 232, align: "end" },
]

export type Point = readonly [number, number]

function anchor(station: number, name: string): Point {
  const at = scene.stations[station]?.anchors[name]
  if (!at) throw new Error(`pipeline scene: station ${station} has no "${name}" anchor`)
  return at
}

const round = (n: number) => Math.round(n * 100) / 100

/** The leader from a label to its station: it leaves beside the name and ends on a named point of the station. */
export function leaderPath(station: number): Point[] {
  switch (station) {
    case 0: {
      const a = anchor(0, "right")
      return [
        [404, 659],
        [round(a[0] + 18), 659],
        a,
      ]
    }
    case 1:
      return [[332, 453], [404, 453], anchor(1, "left")]
    case 2: {
      // the GenAI station is reached from above: along, then down onto the spark
      const a = anchor(2, "spark")
      return [
        [180, 125],
        [a[0], 125],
        [a[0], round(a[1] - 22)],
      ]
    }
    default:
      return [[436, 59], anchor(3, "left")]
  }
}
