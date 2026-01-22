import {Selection, isSelection} from '@sqlrooms/mosaic';
import {clauseInterval} from '@uwdata/mosaic-core';
import {useEffect, useRef, useState, useCallback} from 'react';
import {useRoomStore} from '../../store';

interface NumericColumnInfo {
  name: string;
  type: string;
  min: number;
  max: number;
}

interface MosaicSlidersProps {
  tableName: string;
  brush: Selection;
  className?: string;
}

interface RangeSliderState {
  [columnName: string]: [number, number];
}

// Stable source objects for each column - must persist across renders
const sliderSources = new Map<string, object>();

function getSliderSource(columnName: string): object {
  if (!sliderSources.has(columnName)) {
    sliderSources.set(columnName, { __sliderColumn: columnName });
  }
  return sliderSources.get(columnName)!;
}

/**
 * Mosaic-powered dual-thumb range sliders for numeric columns.
 *
 * Features:
 * - Auto-detects numeric columns and queries min/max from database
 * - Dual-thumb sliders to select a range [min, max] for each column
 * - Updates the shared crossfilter Selection using clauseInterval
 * - Cross-filters with all other visualizations
 *
 * @see https://idl.uw.edu/mosaic/core/
 */
export function MosaicSliders({
  tableName,
  brush,
  className,
}: MosaicSlidersProps) {
  const [numericColumns, setNumericColumns] = useState<NumericColumnInfo[]>([]);
  const [rangeValues, setRangeValues] = useState<RangeSliderState>({});
  const sliderRefs = useRef<Map<string, {min: HTMLInputElement, max: HTMLInputElement}>>(new Map());

  // Store column info ref for use in callbacks
  const columnsRef = useRef<NumericColumnInfo[]>([]);
  columnsRef.current = numericColumns;

  // Get the database connector to query schema and min/max
  const connector = useRoomStore((state) => state.db.connector);

  // Detect numeric columns and get their min/max values
  useEffect(() => {
    async function detectNumericColumns() {
      if (!connector) return;

      try {
        const schemaResult = await connector.queryJson<{
          column_name: string;
          column_type: string;
        }>(`DESCRIBE "${tableName}"`);

        const schemaRows = Array.from(schemaResult);

        // Filter for numeric columns
        const numericCols = schemaRows.filter((row) => {
          const type = row.column_type.toUpperCase();
          const name = row.column_name.toLowerCase();

          // Skip ID-like columns
          if (name === 'id' || name.endsWith('_id')) {
            return false;
          }

          return (
            type.includes('INT') ||
            type.includes('FLOAT') ||
            type.includes('DOUBLE') ||
            type.includes('DECIMAL') ||
            type.includes('NUMERIC') ||
            type.includes('REAL') ||
            type === 'BIGINT' ||
            type === 'SMALLINT' ||
            type === 'TINYINT' ||
            type === 'HUGEINT'
          );
        });

        // Query min/max for each numeric column
        const columnsWithRange = await Promise.all(
          numericCols.map(async (col) => {
            const rangeResult = await connector.queryJson<{min: number; max: number}>(
              `SELECT MIN("${col.column_name}") as min, MAX("${col.column_name}") as max FROM "${tableName}"`
            );
            const range = Array.from(rangeResult)[0];
            return {
              name: col.column_name,
              type: col.column_type,
              min: Number(range?.min ?? 0),
              max: Number(range?.max ?? 100),
            };
          })
        );

        setNumericColumns(columnsWithRange);

        // Initialize range values to full range
        const initialRanges: RangeSliderState = {};
        columnsWithRange.forEach((col) => {
          initialRanges[col.name] = [col.min, col.max];
        });
        setRangeValues(initialRanges);
      } catch (error) {
        console.error('Error detecting numeric columns:', error);
      }
    }

    detectNumericColumns();
  }, [connector, tableName]);

  // Update selection when range changes
  const updateSelection = useCallback((columnName: string, range: [number, number]) => {
    if (!isSelection(brush)) return;

    // Get stable source object for this column
    const source = getSliderSource(columnName);

    // Find the column info to check if at full range
    const colInfo = columnsRef.current.find(c => c.name === columnName);

    // Check if range is at full extent (with small tolerance for floating point)
    const isFullRange = colInfo &&
      Math.abs(range[0] - colInfo.min) < 0.0001 &&
      Math.abs(range[1] - colInfo.max) < 0.0001;

    // Create interval clause using Mosaic's clauseInterval
    // Pass null to clear the clause when at full range
    const clause = clauseInterval(columnName, isFullRange ? null : range, {
      source: source as any,
      bin: 'ceil',
      scale: { type: 'identity', domain: range },
      pixelSize: 1,
    });

    brush.update(clause);
  }, [brush]);

  // Handle range change
  const handleRangeChange = useCallback((columnName: string, isMin: boolean, value: number) => {
    setRangeValues((prev) => {
      const currentRange = prev[columnName] || [0, 100];
      const newRange: [number, number] = isMin
        ? [Math.min(value, currentRange[1]), currentRange[1]]
        : [currentRange[0], Math.max(value, currentRange[0])];

      return { ...prev, [columnName]: newRange };
    });

    // Get current range to calculate new range for selection update
    const currentRange = rangeValues[columnName] || [0, 100];
    const newRange: [number, number] = isMin
      ? [Math.min(value, currentRange[1]), currentRange[1]]
      : [currentRange[0], Math.max(value, currentRange[0])];

    // Update the selection outside of setState to avoid stale closure
    updateSelection(columnName, newRange);
  }, [updateSelection, rangeValues]);

  // Calculate step based on range
  const getStep = (min: number, max: number): number => {
    const range = max - min;
    if (range <= 1) return 0.01;
    if (range <= 10) return 0.1;
    if (range <= 100) return 1;
    if (range <= 1000) return 10;
    return Math.pow(10, Math.floor(Math.log10(range)) - 2);
  };

  // Format value for display
  const formatValue = (value: number, col: NumericColumnInfo): string => {
    const range = col.max - col.min;
    if (range <= 10) return value.toFixed(2);
    if (range <= 100) return value.toFixed(1);
    return Math.round(value).toString();
  };

  if (numericColumns.length === 0) {
    return null;
  }

  return (
    <div className={`mosaic-sliders flex flex-wrap gap-6 items-end ${className ?? ''}`}>
      {numericColumns.map((col) => {
        const range = rangeValues[col.name] || [col.min, col.max];
        const step = getStep(col.min, col.max);
        const percentMin = ((range[0] - col.min) / (col.max - col.min)) * 100;
        const percentMax = ((range[1] - col.min) / (col.max - col.min)) * 100;

        return (
          <div key={col.name} className="flex flex-col gap-1 min-w-[180px]">
            <label className="text-xs font-medium text-muted-foreground">
              {col.name}
            </label>
            <div className="relative h-6">
              {/* Track background */}
              <div className="absolute top-1/2 -translate-y-1/2 h-1.5 w-full rounded-full bg-border" />
              {/* Active range highlight */}
              <div
                className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-primary"
                style={{
                  left: `${percentMin}%`,
                  width: `${percentMax - percentMin}%`,
                }}
              />
              {/* Min slider */}
              <input
                ref={(el) => {
                  if (el) {
                    const refs = sliderRefs.current.get(col.name) || {} as any;
                    refs.min = el;
                    sliderRefs.current.set(col.name, refs);
                  }
                }}
                type="range"
                min={col.min}
                max={col.max}
                step={step}
                value={range[0]}
                onChange={(e) => handleRangeChange(col.name, true, parseFloat(e.target.value))}
                className="absolute top-0 w-full h-6 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:shadow-sm [&::-moz-range-thumb]:cursor-pointer"
                style={{ zIndex: range[0] > col.min + (col.max - col.min) / 2 ? 5 : 3 }}
              />
              {/* Max slider */}
              <input
                ref={(el) => {
                  if (el) {
                    const refs = sliderRefs.current.get(col.name) || {} as any;
                    refs.max = el;
                    sliderRefs.current.set(col.name, refs);
                  }
                }}
                type="range"
                min={col.min}
                max={col.max}
                step={step}
                value={range[1]}
                onChange={(e) => handleRangeChange(col.name, false, parseFloat(e.target.value))}
                className="absolute top-0 w-full h-6 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:shadow-sm [&::-moz-range-thumb]:cursor-pointer"
                style={{ zIndex: range[1] < col.min + (col.max - col.min) / 2 ? 5 : 4 }}
              />
            </div>
            {/* Value labels */}
            <div className="flex justify-between text-[10px] text-muted-foreground tabular-nums">
              <span>{formatValue(range[0], col)}</span>
              <span>{formatValue(range[1], col)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
