import React, { memo, useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { getPrimaryColor } from '../util';

export type DepartureProb = [Date, number];
type DeparturePlotProps = {
  name: string;
  probs: DepartureProb[];
  height?: number;
};

const DeparturePlot: React.FC<DeparturePlotProps> = memo(
  ({ name, probs, height = 250 }) => {
    const ref = useRef<SVGSVGElement>(null);
    const cellSize = 8;
    const titleSpace = 16;
    const baseTop = 5;
    const extraTop = 10;
    const extraHeight = 0;
    const margin = { top: baseTop + titleSpace + extraTop, right: 5, bottom: 45, left: 50 };
    const plotWidth = cellSize * Math.max(1, probs.length);
    const totalWidth = plotWidth + margin.left + margin.right;
    const fallbackTitleY = baseTop + titleSpace + 6;
    const fallbackHeight = fallbackTitleY + titleSpace + 6;
    const plotSvgHeight = height + extraHeight;
    const svgHeight = (probs.length === 0 || probs[0][1] <= 0) ? fallbackHeight : plotSvgHeight;
    const h = svgHeight - (margin.top + margin.bottom);
    const titleY = margin.top - titleSpace / 2;
    const noFirstChance = probs.length === 0 || probs[0][1] <= 0;

    useEffect(() => {
      if (!ref.current) return;
      const svg = d3.select(ref.current);
      svg.selectAll('*').remove();

      const defs = svg.append('defs');
      defs.append('filter')
        .attr('id', 'glow')
        .append('feGaussianBlur')
          .attr('stdDeviation', 4)
          .attr('result', 'blur');
      defs.select('filter#glow')
        .append('feMerge')
        .selectAll('feMergeNode')
        .data(['blur', 'SourceGraphic'])
        .enter()
        .append('feMergeNode')
        .attr('in', d => d);

      if (noFirstChance) {
        const title = svg
          .append('text')
          .attr('x', margin.left)
          .attr('y', fallbackTitleY)
          .attr('text-anchor', 'start')
          .style('font-size', '1.5em')
          .style('font-weight', 'bold')
          .style('font-family', 'inherit')
          .attr('fill', getPrimaryColor())
          .text(name);
        const titleBox = title.node()?.getBBox();
        const dashX = (titleBox ? titleBox.x + titleBox.width : margin.left) + 4;
        const dash = svg
          .append('text')
          .attr('x', dashX)
          .attr('y', fallbackTitleY)
          .attr('text-anchor', 'start')
          .style('font-size', '1.5em')
          .style('font-family', 'inherit')
          .attr('fill', getPrimaryColor())
          .text(': ');
        const dashBox = dash.node()?.getBBox();
        const stopX = (dashBox ? dashBox.x + dashBox.width : dashX) + 4;
        const stop = svg
          .append('text')
          .attr('x', stopX)
          .attr('y', fallbackTitleY)
          .attr('text-anchor', 'start')
          .style('font-size', '1.5em')
          .style('font-family', 'inherit')
          .attr('fill', 'pink')
          .text('🚫');
        const stopBox = stop.node()?.getBBox();
        const neededWidth = Math.max(
          totalWidth,
          (titleBox ? titleBox.x + titleBox.width : 0),
          (dashBox ? dashBox.x + dashBox.width : 0),
          (stopBox ? stopBox.x + stopBox.width : 0),
        ) + 5;
        svg
          .attr('width', neededWidth)
          .attr('height', fallbackHeight)
          .attr('filter', 'url(#glow)');
        return;
      }

      const xDomain = probs.map((_, i) => i);
      const xScale = d3
        .scaleBand<number>()
        .domain(xDomain)
        .range([0, plotWidth])
        .paddingInner(0)
        .paddingOuter(0);

      const yScale = d3.scaleLinear().domain([0, 1.03]).range([h, 0]);

      const g = svg
        .append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

      const tickIndexes = probs
        .map((d, i) => (d[0].getMinutes() % 5 === 0 ? i : null))
        .filter((i): i is number => i !== null);

      const formatTime = (date: Date) => {
        // hour: 'numeric' gives 12/1/2... with no leading zero, minute always with leading zero
        return new Intl.DateTimeFormat(undefined, {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        })
          .format(date)
          .replace(/\s*AM|\s*PM/i, ''); // Remove AM/PM if any
      };

      const xAxis = d3
        .axisBottom<number>(xScale)
        .tickValues(tickIndexes)
        .tickFormat(i => formatTime(probs[i][0]) as unknown as string)
        .tickSizeInner(-h)
        .tickSizeOuter(0);

      const gXAxis = g.append('g')
        .attr('transform', `translate(0,${h})`)
        .call(xAxis);
      gXAxis
        .attr('font-size', null)
        .style('font-size', '1em')
        .style('font-family', 'inherit')
        .selectAll('text')
        .style('text-anchor', 'end')
        .style('font-size', '1em')
        .style('font-weight', 'bold')
        .attr('fill', getPrimaryColor())
        .attr('transform', function () {
          const text = d3.select(this);
          const x = Number(text.attr('x') ?? 0);
          const y = Number(text.attr('y') ?? 0);
          return `rotate(-45 ${x} ${y})`;
        });
      g.selectAll<SVGLineElement, number>('.tick line')
        .attr('stroke', getPrimaryColor())
        .attr('stroke-width', 1.5);
      g.select('.domain').remove();

      const gYAxis = g.append('g')
        .call(
          d3
            .axisLeft<number>(yScale)
            .tickValues([0.5, 0.8, 0.95])
            .tickFormat(d => (d === 1 ? '' : `${(d * 100).toFixed(0)}%`))
            .tickSizeInner(-plotWidth)
            .tickSizeOuter(0),
        );
      gYAxis
        .attr('font-size', null)
        .style('font-size', '1em')
        .style('font-family', 'inherit')
        .selectAll('text')
        .style('font-size', '1em')
        .style('font-weight', 'bold')
        .attr('fill', getPrimaryColor());
      gYAxis.selectAll<SVGLineElement, number>('.tick line')
        .attr('stroke', getPrimaryColor())
        .attr('stroke-width', 1);
      gYAxis.select('.domain').remove();

      // Move axes behind data
      gXAxis.lower();
      gYAxis.lower();

      g.append('path')
        .datum(probs)
        .attr('fill', 'none')
        .attr('stroke', 'pink')
        .attr('stroke-width', 1.5)
        .attr(
          'd',
          d3
            .line<DepartureProb>()
            .x((_, i) => (xScale(i) ?? 0) + xScale.bandwidth() / 2)
            .y(d => yScale(d[1])),
        );

      g.selectAll('circle')
        .data(probs)
        .enter()
        .append('circle')
        .attr('cx', (_, i) => (xScale(i) ?? 0) + xScale.bandwidth() / 2)
        .attr('cy', d => yScale(d[1]))
        .attr('r', 3)
        .attr('fill', 'pink');

      const title = svg
        .append('text')
        .attr('x', margin.left)
        .attr('y', titleY)
        .attr('text-anchor', 'start')
        .style('font-size', '1.5em')
        .style('font-weight', 'bold')
        .style('font-family', 'inherit')
        .attr('fill', getPrimaryColor())
        .text(name);
      const titleBox = title.node()?.getBBox();
      const neededWidth = titleBox ? titleBox.x + titleBox.width + 5 : totalWidth;
      svg
        .attr('width', Math.max(totalWidth, neededWidth))
        .attr('height', svgHeight)
        .attr('filter', 'url(#glow)');
    }, [name, probs, height, svgHeight]);

    return <svg ref={ref} width={totalWidth} height={svgHeight} />;
  },
);

export default DeparturePlot;
