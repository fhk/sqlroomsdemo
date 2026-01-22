import {vg, Selection} from '@sqlrooms/mosaic';

const backgroundColor = '#f5d9a6';
const foregroundColor = '#e67f5f';

/**
 * Creates a magnitude distribution histogram plot with cross-filtering support.
 *
 * Cross-filtering behavior:
 * - Brushing on this chart filters other visualizations (map, depth, time charts)
 * - Brushing on other charts filters this chart's foreground layer
 * - The background layer shows all data (filtered by categorical only)
 *
 * @param brush - Shared Mosaic Selection for linked brush interaction
 * @param categoricalFilter - SQL WHERE clause string for categorical filtering
 */
export const createMagPlot = (brush: Selection, categoricalFilter?: string | null) =>
  vg.plot(
    // Background: filtered by category only (shows full dataset context)
    vg.rectY(vg.from('earthquakes', {where: categoricalFilter ?? undefined}), {
      x: vg.bin('Magnitude', {maxbins: 25}),
      y: vg.count(),
      fill: backgroundColor,
      inset: 0.5,
    }),
    // Foreground: filtered by brush selection and category
    vg.rectY(vg.from('earthquakes', {filterBy: brush, where: categoricalFilter ?? undefined}), {
      x: vg.bin('Magnitude', {maxbins: 25}),
      y: vg.count(),
      fill: foregroundColor,
      inset: 0.5,
    }),
    // Brush interactor updates the shared brush selection
    vg.intervalX({as: brush}),
    vg.xLabel('Magnitude (Richter)'),
    vg.yLabel(null),
    vg.yAxis(null),
    vg.height(180),
    vg.width(380),
    vg.margins({left: 0, right: 10, top: 10, bottom: 30}),
  );

/**
 * Creates a depth vs magnitude density raster plot with cross-filtering support.
 *
 * Cross-filtering behavior:
 * - Brushing a region filters other visualizations (map, magnitude, time charts)
 * - Brushing on other charts filters this chart's density display
 *
 * @param brush - Shared Mosaic Selection for linked brush interaction
 * @param categoricalFilter - SQL WHERE clause string for categorical filtering
 */
export const createDepthPlot = (brush: Selection, categoricalFilter?: string | null) =>
  vg.plot(
    // Density raster filtered by brush and category
    vg.raster(vg.from('earthquakes', {filterBy: brush, where: categoricalFilter ?? undefined}), {
      x: 'Magnitude',
      y: 'Depth',
      fill: 'density',
      bandwidth: 0,
      pixelSize: 3,
    }),
    vg.colorScale('sqrt'),
    vg.colorScheme('ylorrd'),
    // 2D brush interactor updates the shared brush selection
    vg.intervalXY({as: brush}),
    vg.yReverse(true),
    vg.xLabel('Magnitude'),
    vg.yLabel('Depth (km)'),
    vg.height(250),
    vg.width(380),
    vg.margins({left: 24, right: 10, top: 15, bottom: 30}),
  );

/**
 * Creates a temporal frequency histogram plot with cross-filtering support.
 *
 * Cross-filtering behavior:
 * - Brushing a time range filters other visualizations (map, magnitude, depth charts)
 * - Brushing on other charts filters this chart's foreground layer
 * - The background layer shows all data (filtered by categorical only)
 *
 * @param brush - Shared Mosaic Selection for linked brush interaction
 * @param categoricalFilter - SQL WHERE clause string for categorical filtering
 */
export const createTimePlot = (brush: Selection, categoricalFilter?: string | null) =>
  vg.plot(
    // Background: filtered by category only (shows full dataset context)
    vg.rectY(vg.from('earthquakes', {where: categoricalFilter ?? undefined}), {
      x: vg.bin('DateTime', {maxbins: 40}),
      y: vg.count(),
      fill: backgroundColor,
      inset: 0.5,
    }),
    // Foreground: filtered by brush selection and category
    vg.rectY(vg.from('earthquakes', {filterBy: brush, where: categoricalFilter ?? undefined}), {
      x: vg.bin('DateTime', {maxbins: 40}),
      y: vg.count(),
      fill: foregroundColor,
      inset: 0.5,
    }),
    // Brush interactor updates the shared brush selection
    vg.intervalX({as: brush}),
    vg.xLabel('Year'),
    vg.yLabel(null),
    vg.yAxis(null),
    vg.height(180),
    vg.width(380),
    vg.margins({left: -15, right: 15, top: 10, bottom: 30}),
  );
