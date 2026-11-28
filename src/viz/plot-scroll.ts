import { peakBucketIndex } from './arrival-plots';
import { CELL_SIZE, MARGIN } from './TimeAxis';

export { peakBucketIndex };

export function peakIndexForBuckets(buckets: number[]): number {
  return buckets.length > 0 ? peakBucketIndex(buckets) : -1;
}

export function centerPeakInScrollContainer(
  svg: SVGSVGElement,
  scrollContainer: HTMLElement,
  peakIndex: number,
): void {
  const peakX = peakIndex * CELL_SIZE + CELL_SIZE / 2 + MARGIN.left;
  const svgRect = svg.getBoundingClientRect();
  const containerRect = scrollContainer.getBoundingClientRect();
  const peakPageX = svgRect.left + peakX;
  const targetScrollLeft = scrollContainer.scrollLeft
    + (peakPageX - containerRect.left)
    - containerRect.width / 2;
  const maxScrollLeft = scrollContainer.scrollWidth - scrollContainer.clientWidth;

  scrollContainer.scrollLeft = Math.min(Math.max(0, targetScrollLeft), maxScrollLeft);
}

export function restoreScrollInContainer(
  scrollContainer: HTMLElement,
  scrollLeft: number,
): void {
  const maxScrollLeft = scrollContainer.scrollWidth - scrollContainer.clientWidth;
  scrollContainer.scrollLeft = Math.min(Math.max(0, scrollLeft), maxScrollLeft);
}
