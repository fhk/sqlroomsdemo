import {vg, Selection, VgPlotChart} from '@sqlrooms/mosaic';
import {useMemo} from 'react';

const backgroundColor = '#f5d9a6';
const foregroundColor = '#e67f5f';

interface MagnitudeDistributionProps {
  /**
   * Shared brush selection for cross-filtering across all visualizations.
   */
  brush: Selection;
  /**
   * SQL WHERE clause string for categorical filtering from the global filters
   */
  categoricalPredicate?: string | null;
  /**
   * Version counter to trigger re-renders when filters change
   */
  filterVersion: number;
}

/**
 * Creates the magnitude distribution visualization with cross-filtering support.
 *
 * Cross-filtering behavior:
 * - Brushing on this histogram filters other charts (time, depth) and the map
 * - Brushing on other charts filters this chart's foreground layer
 * - Categorical filters from the parent panel filter both layers
 */
export function MagnitudeDistribution({
  brush,
  categoricalPredicate,
  filterVersion,
}: MagnitudeDistributionProps) {
  const plot = useMemo(() => {
    // Build the base filter clause for SQL WHERE (used in plot marks)
    const whereClause = categoricalPredicate ?? undefined;

    return vg.plot(
      // Background: filtered by categorical filter only
      // Shows full context of data that matches categorical filters
      vg.rectY(vg.from('earthquakes', {where: whereClause}), {
        x: vg.bin('Magnitude', {maxbins: 25}),
        y: vg.count(),
        fill: backgroundColor,
        inset: 0.5,
      }),
      // Foreground: filtered by brush and categorical filter
      // Highlights data that also matches brush selections from other views
      vg.rectY(vg.from('earthquakes', {filterBy: brush, where: whereClause}), {
        x: vg.bin('Magnitude', {maxbins: 25}),
        y: vg.count(),
        fill: foregroundColor,
        inset: 0.5,
      }),
      // Brush interactor updates the shared brush selection
      // This enables cross-filtering to other charts and the map
      vg.intervalX({as: brush}),
      vg.xLabel('Magnitude (Richter)'),
      vg.yLabel(null),
      vg.yAxis(null),
      vg.height(180),
      vg.width(380),
      vg.margins({left: 0, right: 10, top: 10, bottom: 30}),
    );
  }, [brush, categoricalPredicate, filterVersion]);

  return <VgPlotChart key={`mag-v${filterVersion}`} plot={plot} />;
}
