<!--
  This is also the file that the user downloads, so it cannot depend on the page: only attributes of
  SVG, no classes or style, and no font of the app.
-->
<script lang="ts">
  import { chartColors, listLevelTints } from '../core/chart-colors';
  import {
    type ChartLayout,
    type ChartText,
    edgeWidth,
    exampleWidth,
    markerSize,
    swatchSize,
    toLineWidth,
  } from '../core/chart-layout';
  import type { Position, RadarLine } from '../core/radar-chart';
  import { chartFontFamily, getFontWeight } from './chart-font';

  interface Props {
    layout: ChartLayout;
    title: string;
    description: string;
    /** For the ids in the image, which by default differ from everything else on the page. */
    idPrefix?: string;
  }

  let { layout, title, description, idPrefix }: Props = $props();

  const { width, height, centre, chart, examples, markerScale } = $derived(layout);
  const tints = $derived(listLevelTints(chart.rings.length));
  const ownId = $props.id();
  const id = $derived(idPrefix ?? ownId);

  const round = (value: number) => Math.round(value * 100) / 100;

  function listPoints(points: readonly Position[]): string {
    return points.map(({ x, y }) => `${round(x)},${round(y)}`).join(' ');
  }
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={round(width)}
  height={round(height)}
  viewBox="0 0 {round(width)} {round(height)}"
  role="img"
  aria-labelledby="{id}-title {id}-description"
  font-family={chartFontFamily}
>
  <title id="{id}-title">{title}</title>
  <desc id="{id}-description">{description}</desc>
  <rect width={round(width)} height={round(height)} fill={chartColors.background} />

  <g transform="translate({round(centre.x)} {round(centre.y)})" stroke-linejoin="round">
    <!-- From the outside in, because each one covers the middle of the previous one -->
    {#each chart.rings
      .map((ring, rank) => ({ ring, tint: tints[rank] }))
      .reverse() as { ring, tint }, index (index)}
      <polygon points={listPoints(ring)} fill={tint} stroke={chartColors.outline} />
    {/each}
    {#each chart.axes as { skill, end } (skill.id)}
      <line x2={round(end.x)} y2={round(end.y)} stroke={chartColors.outline} />
    {/each}
  </g>
  <!-- Below the markers on the highest ring -->
  {#each layout.connectors as [start, end], index (index)}
    <line
      x1={round(start.x)}
      y1={round(start.y)}
      x2={round(end.x)}
      y2={round(end.y)}
      stroke={chartColors.secondaryText}
      stroke-width="0.75"
    />
  {/each}
  <!-- A white edge, because the numbers can stand on the lines of the rings -->
  {#each layout.rankNumbers as number (number.text)}
    {@render text(number, true)}
  {/each}
  <g transform="translate({round(centre.x)} {round(centre.y)})" stroke-linejoin="round">
    {#each chart.to.lines as line, index (index)}
      {@render toLine(line)}
    {/each}
    {#each chart.from.lines as line, index (index)}
      {@render fromLine(line)}
    {/each}
    {#each chart.to.points as point (point.axis)}
      {@render toMarker(point, markerScale)}
    {/each}
    {#each chart.from.points as point (point.axis)}
      {@render fromMarker(point, markerScale)}
    {/each}
  </g>

  {#each layout.rankNumbers as number (number.text)}
    {@render text(number)}
  {/each}
  {#each layout.texts as line, index (index)}
    {@render text(line)}
  {/each}

  {#if examples.from}
    <g transform="translate({round(examples.from.x)} {round(examples.from.y)})">
      {@render fromLine({
        points: [
          { x: 0, y: 0 },
          { x: exampleWidth, y: 0 },
        ],
        isClosed: false,
      })}
      {@render fromMarker({ x: exampleWidth / 2, y: 0 }, 1)}
    </g>
  {/if}
  {#if examples.to}
    <g transform="translate({round(examples.to.x)} {round(examples.to.y)})">
      {@render toLine({
        points: [
          { x: 0, y: 0 },
          { x: exampleWidth, y: 0 },
        ],
        isClosed: false,
      })}
      {@render toMarker({ x: exampleWidth / 2, y: 0 }, 1)}
    </g>
  {/if}
  {#each layout.swatches as { x, y }, rank (rank)}
    <rect
      x={round(x)}
      y={round(y)}
      {...swatchSize}
      fill={tints[rank]}
      stroke={chartColors.outline}
    />
  {/each}
</svg>

{#snippet path(
  line: { points: readonly Position[]; isClosed: RadarLine['isClosed'] },
  look: object,
)}
  {#if line.isClosed}
    <polygon points={listPoints(line.points)} fill="none" {...look} />
  {:else}
    <polyline points={listPoints(line.points)} fill="none" {...look} />
  {/if}
{/snippet}

<!-- The dark edge makes the orange stand out, also in grey -->
{#snippet toLine(line: { points: readonly Position[]; isClosed: boolean })}
  {@render path(line, {
    stroke: chartColors.toEdge,
    'stroke-width': toLineWidth + 2 * edgeWidth,
    'stroke-linecap': 'round',
  })}
  {@render path(line, {
    stroke: chartColors.to,
    'stroke-width': toLineWidth,
    'stroke-linecap': 'round',
  })}
{/snippet}

<!--
  Where both sides are the same, this is on top of the other line. The white between them keeps both
  in view, also in grey, and the other line stays visible along the edges.
-->
{#snippet fromLine(line: { points: readonly Position[]; isClosed: boolean })}
  {@render path(line, { stroke: chartColors.background, 'stroke-width': 3 })}
  {@render path(line, { stroke: chartColors.from, 'stroke-width': 2, 'stroke-dasharray': '7 5' })}
{/snippet}

{#snippet toMarker({ x, y }: Position, scale: number)}
  <circle
    cx={round(x)}
    cy={round(y)}
    r={round(markerSize.radius * scale)}
    fill="none"
    stroke={chartColors.toEdge}
    stroke-width={round((markerSize.lineWidth + 2 * edgeWidth) * scale)}
  />
  <circle
    cx={round(x)}
    cy={round(y)}
    r={round(markerSize.radius * scale)}
    fill={chartColors.background}
    stroke={chartColors.to}
    stroke-width={round(markerSize.lineWidth * scale)}
  />
{/snippet}

{#snippet fromMarker({ x, y }: Position, scale: number)}
  <polygon
    points={listPoints([
      { x, y: y - 5 * scale },
      { x: x + 5 * scale, y },
      { x, y: y + 5 * scale },
      { x: x - 5 * scale, y },
    ])}
    fill={chartColors.from}
  />
{/snippet}

{#snippet text(line: ChartText, isEdge = false)}
  <text
    x={round(line.x)}
    y={round(line.y)}
    font-size={round(line.font.size)}
    font-weight={getFontWeight(line.font)}
    text-anchor={line.anchor}
    transform={line.rotation === 0
      ? undefined
      : `rotate(${round(line.rotation)} ${round(line.x)} ${round(line.y)})`}
    fill={line.isSecondary ? chartColors.secondaryText : chartColors.text}
    stroke={isEdge ? chartColors.background : undefined}
    stroke-width={isEdge ? 4 : undefined}
    stroke-linejoin={isEdge ? 'round' : undefined}
  >
    {line.text}
  </text>
{/snippet}
