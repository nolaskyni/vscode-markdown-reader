/**
 * @file Draws continuous light and double box-drawing strokes in preview
 *   fences.
 */

import type {MarkdownIt} from 'markdown-it';

const BOX_RUN = /[─│┌┐└┘├┤┬┴┼═-╬]+/g;
const OUTSIDE_BOX = /[^ -~\n─│┌┐└┘├┤┬┴┼═-╬]/;
const REPEATED_STROKE = /──|══/;

// The weights are in left, right, up, down order. U+2550 to U+256C covers
// the Unicode single/double orthogonal family.
const ARMS: ReadonlyMap<string, Arms> = new Map([
  ['─', [1, 1, 0, 0]],
  ['│', [0, 0, 1, 1]],
  ['┌', [0, 1, 0, 1]],
  ['┐', [1, 0, 0, 1]],
  ['└', [0, 1, 1, 0]],
  ['┘', [1, 0, 1, 0]],
  ['├', [0, 1, 1, 1]],
  ['┤', [1, 0, 1, 1]],
  ['┬', [1, 1, 0, 1]],
  ['┴', [1, 1, 1, 0]],
  ['┼', [1, 1, 1, 1]],
  ['═', [2, 2, 0, 0]],
  ['║', [0, 0, 2, 2]],
  ['╒', [0, 2, 0, 1]],
  ['╓', [0, 1, 0, 2]],
  ['╔', [0, 2, 0, 2]],
  ['╕', [2, 0, 0, 1]],
  ['╖', [1, 0, 0, 2]],
  ['╗', [2, 0, 0, 2]],
  ['╘', [0, 2, 1, 0]],
  ['╙', [0, 1, 2, 0]],
  ['╚', [0, 2, 2, 0]],
  ['╛', [2, 0, 1, 0]],
  ['╜', [1, 0, 2, 0]],
  ['╝', [2, 0, 2, 0]],
  ['╞', [0, 2, 1, 1]],
  ['╟', [0, 1, 2, 2]],
  ['╠', [0, 2, 2, 2]],
  ['╡', [2, 0, 1, 1]],
  ['╢', [1, 0, 2, 2]],
  ['╣', [2, 0, 2, 2]],
  ['╤', [2, 2, 0, 1]],
  ['╥', [1, 1, 0, 2]],
  ['╦', [2, 2, 0, 2]],
  ['╧', [2, 2, 1, 0]],
  ['╨', [1, 1, 2, 0]],
  ['╩', [2, 2, 2, 0]],
  ['╪', [2, 2, 1, 1]],
  ['╫', [1, 1, 2, 2]],
  ['╬', [2, 2, 2, 2]],
]);

// Cells are taller than they are wide, so offset less on the vertical axis.
const ROW_OFFSET = 1 / 8;
const COLUMN_OFFSET = 1 / 4;

type Weight = 0 | 1 | 2;
type Arms = readonly [left: Weight, right: Weight, up: Weight, down: Weight];
type Interval = readonly [start: number, end: number];
type Strokes = Map<number, Interval[]>;

interface Axis {
  readonly center: number;
  readonly acrossCenter: number;
  readonly offset: number;
  readonly acrossOffset: number;
  readonly negativeArm: Weight;
  readonly positiveArm: Weight;
  readonly negativeAcrossArm: Weight;
  readonly positiveAcrossArm: Weight;
}

/**
 * Decorates plain fences containing a repeated box-drawing stroke. Blocks with
 * unsupported characters stay as text so the joins don't break.
 *
 * @param markdownIt - The instance whose fence renderer this plugin extends.
 */
export function addBoxDrawing(markdownIt: MarkdownIt): void {
  const renderFence = markdownIt.renderer.rules.fence;
  if (!renderFence) {
    return;
  }
  const {escapeHtml} = markdownIt.utils;

  markdownIt.renderer.rules.fence = (
    tokens,
    index,
    options,
    env,
    renderer,
  ): string => {
    const token = tokens[index];
    const info = token?.info.trim();
    if (
      !token ||
      (info !== '' && info !== 'text') ||
      !REPEATED_STROKE.test(token.content) ||
      OUTSIDE_BOX.test(token.content)
    ) {
      return renderFence(tokens, index, options, env, renderer);
    }

    const diagram = drawDiagram(token.content);
    const text = escapeHtml(token.content).replace(
      BOX_RUN,
      (run) => `<span class="markdown-reader-box-text">${run}</span>`,
    );
    // The existing fence rule still emits the wrapper and scroll-sync attributes.
    return renderFence(
      tokens,
      index,
      {
        ...options,
        highlight: (): string =>
          `<span class="markdown-reader-box-drawing">${diagram}${text}</span>`,
      },
      env,
      renderer,
    );
  };
}

/**
 * Draws one overlay per fence. Each cell spans two viewBox units on each axis.
 * The original text sizes the overlay and remains selectable above it.
 *
 * @param source - The original text of the eligible fence.
 * @returns The decorative SVG for the box characters in the fence.
 */
function drawDiagram(source: string): string {
  const lines = source.replace(/\n$/, '').split('\n');
  const horizontal: Strokes = new Map();
  const vertical: Strokes = new Map();
  let width = 0;

  for (const [row, line] of lines.entries()) {
    width = Math.max(width, line.length * 2);
    for (const [column, character] of Array.from(line).entries()) {
      const arms = ARMS.get(character);
      if (!arms) {
        continue;
      }
      const [left, right, up, down] = arms;
      const x = column * 2 + 1;
      const y = row * 2 + 1;
      addAxisStrokes(horizontal, {
        center: x,
        acrossCenter: y,
        offset: COLUMN_OFFSET,
        acrossOffset: ROW_OFFSET,
        negativeArm: left,
        positiveArm: right,
        negativeAcrossArm: up,
        positiveAcrossArm: down,
      });
      addAxisStrokes(vertical, {
        center: y,
        acrossCenter: x,
        offset: ROW_OFFSET,
        acrossOffset: COLUMN_OFFSET,
        negativeArm: up,
        positiveArm: down,
        negativeAcrossArm: left,
        positiveAcrossArm: right,
      });
    }
  }

  const path = [
    ...strokeCommands(horizontal, 'H'),
    ...strokeCommands(vertical, 'V'),
  ].join(' ');
  return (
    `<svg class="markdown-reader-box-strokes" aria-hidden="true" width="0" height="0" viewBox="0 0 ${width} ${lines.length * 2}" preserveAspectRatio="none">` +
    `<path d="${path}" vector-effect="non-scaling-stroke"/></svg>`
  );
}

/**
 * Adds a cell's arms to one axis. At an intersection, a double rail that turns
 * into a perpendicular double rail stops at the near rail. The other rail
 * reaches across the turn. A lone stem stops at the near side of a
 * through-going double line, so the stem doesn't draw through the gap.
 *
 * @param strokes - The intervals to update, grouped by their cross-axis
 *   position.
 * @param axis - The cell center, spacing, and connections for the current axis.
 */
function addAxisStrokes(strokes: Strokes, axis: Axis): void {
  for (const side of [-1, 1] as const) {
    const arm = side < 0 ? axis.negativeArm : axis.positiveArm;
    if (arm === 0) {
      continue;
    }
    const opposite = side < 0 ? axis.positiveArm : axis.negativeArm;
    const edge = axis.center + side;
    const meetsDouble =
      axis.negativeAcrossArm === 2 || axis.positiveAcrossArm === 2;
    for (const rail of arm === 1 ? [0] : [-1, 1]) {
      const turnsIntoDouble =
        (rail < 0 && axis.negativeAcrossArm === 2) ||
        (rail > 0 && axis.positiveAcrossArm === 2);
      const meetsThroughLine =
        opposite === 0 &&
        axis.negativeAcrossArm === 2 &&
        axis.positiveAcrossArm === 2;
      const inner = meetsDouble
        ? axis.center +
          side *
            (turnsIntoDouble || meetsThroughLine ? axis.offset : -axis.offset)
        : axis.center;
      const across = axis.acrossCenter + rail * axis.acrossOffset;
      const interval: Interval = side < 0 ? [edge, inner] : [inner, edge];
      const intervals = strokes.get(across);
      if (intervals) {
        intervals.push(interval);
      } else {
        strokes.set(across, [interval]);
      }
    }
  }
}

/**
 * Merges touching or overlapping intervals so cell and row boundaries don't
 * show up as seams in the rendered strokes.
 *
 * @param strokes - The intervals grouped by their cross-axis position.
 * @param direction - The SVG horizontal or vertical command.
 * @returns The SVG path commands for the merged strokes.
 */
function strokeCommands(strokes: Strokes, direction: 'H' | 'V'): string[] {
  const commands: string[] = [];
  for (const [across, intervals] of strokes) {
    intervals.sort(([first], [second]) => first - second);
    let start: number | undefined;
    let end = 0;
    for (const [nextStart, nextEnd] of intervals) {
      if (start === undefined || nextStart > end) {
        if (start !== undefined) {
          commands.push(
            `${direction === 'H' ? `M${start} ${across}` : `M${across} ${start}`}${direction}${end}`,
          );
        }
        start = nextStart;
        end = nextEnd;
      } else {
        end = Math.max(end, nextEnd);
      }
    }
    if (start !== undefined) {
      commands.push(
        `${direction === 'H' ? `M${start} ${across}` : `M${across} ${start}`}${direction}${end}`,
      );
    }
  }
  return commands;
}
