import { mount, unmount } from 'svelte';
import { layOutChart } from '../core/chart-layout';
import { measureChartText } from './chart-font';
import type { DescribedChart } from './describe-chart';
import RadarChart from './RadarChart.svelte';

/**
 * Draws a chart to save as an image, apart from the page. The same chart always gives the same
 * image, whatever is on the screen.
 *
 * @throws when there are too few skills for a chart
 */
export function drawChart({ content, description }: DescribedChart): SVGSVGElement {
  const result = layOutChart(content, measureChartText);
  if (!result.ok) throw new Error(result.error.code);
  const target = document.createElement('div');
  const props = { layout: result.layout, title: content.title, description, idPrefix: 'chart' };
  const component = mount(RadarChart, { target, props });
  try {
    const chart = target.querySelector('svg');
    if (!chart) throw new Error('The chart is not there');
    // A copy, because the original goes away with the component.
    return document.importNode(chart, true);
  } finally {
    void unmount(component);
  }
}
