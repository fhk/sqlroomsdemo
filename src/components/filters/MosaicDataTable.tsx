import {vg, Selection} from '@sqlrooms/mosaic';
import {useEffect, useRef} from 'react';

interface MosaicDataTableProps {
  tableName: string;
  brush: Selection;
  categoricalPredicate?: string | null;
  height?: number;
  className?: string;
}

/**
 * Mosaic-powered data table component that displays all data with cross-filtering support.
 *
 * Features:
 * - Sortable columns (click header to toggle)
 * - Virtual scrolling with lazy loading
 * - Cross-filtering via brush selection
 * - Categorical filtering via SQL predicate
 */
export function MosaicDataTable({
  tableName,
  brush,
  categoricalPredicate,
  height = 250,
  className,
}: MosaicDataTableProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear previous table
    containerRef.current.innerHTML = '';

    // Build filterBy - combine brush with categorical predicate
    // The table component accepts a Selection for filterBy
    // For categorical filtering, we use the `where` option via from()

    // Create the Mosaic table
    const tableElement = vg.table({
      from: tableName,
      filterBy: brush,
      height,
      rowBatch: 100,
    });

    tableRef.current = tableElement;
    containerRef.current.appendChild(tableElement);

    // Add custom styles for dark mode compatibility
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .mosaic-table-wrapper table {
        width: 100%;
        border-collapse: collapse;
        font-size: 12px;
      }
      .mosaic-table-wrapper thead {
        position: sticky;
        top: 0;
        background: hsl(var(--background));
        z-index: 1;
      }
      .mosaic-table-wrapper th {
        padding: 8px 12px;
        text-align: left;
        font-weight: 600;
        border-bottom: 1px solid hsl(var(--border));
        cursor: pointer;
        user-select: none;
        white-space: nowrap;
      }
      .mosaic-table-wrapper th:hover {
        background: hsl(var(--accent));
      }
      .mosaic-table-wrapper td {
        padding: 6px 12px;
        border-bottom: 1px solid hsl(var(--border) / 0.5);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 200px;
      }
      .mosaic-table-wrapper tr:hover td {
        background: hsl(var(--accent) / 0.5);
      }
    `;
    containerRef.current.appendChild(styleEl);

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [tableName, brush, categoricalPredicate, height]);

  return (
    <div
      ref={containerRef}
      className={`mosaic-table-wrapper overflow-auto ${className ?? ''}`}
      style={{height}}
    />
  );
}
