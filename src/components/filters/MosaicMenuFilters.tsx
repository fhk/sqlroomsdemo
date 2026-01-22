import {vg, Selection} from '@sqlrooms/mosaic';
import {useEffect, useRef, useMemo} from 'react';
import {useRoomStore} from '../../store';

interface MosaicMenuFiltersProps {
  tableName: string;
  brush: Selection;
  className?: string;
}

/**
 * Mosaic-powered menu filters that create dropdown selects for VARCHAR columns.
 *
 * Features:
 * - Automatically detects VARCHAR columns from the existing categorical filter state
 * - Each dropdown filters the data and updates the shared brush selection
 * - Cross-filtering with all other visualizations
 */
export function MosaicMenuFilters({
  tableName,
  brush,
  className,
}: MosaicMenuFiltersProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Get detected categorical columns from the store
  const columns = useRoomStore((state) => state.categoricalFilters.columns);

  // Get column names for VARCHAR columns
  const varcharColumns = useMemo(() => {
    return columns.map(col => col.name);
  }, [columns]);

  useEffect(() => {
    if (!containerRef.current || varcharColumns.length === 0) return;

    // Clear previous menus
    containerRef.current.innerHTML = '';

    // Create a menu for each VARCHAR column
    const menuElements: HTMLElement[] = [];

    for (const columnName of varcharColumns) {
      const menuElement = vg.menu({
        from: tableName,
        column: columnName,
        label: columnName,
        as: brush,
      });

      menuElements.push(menuElement);
    }

    // Create horizontal layout container
    const layoutDiv = document.createElement('div');
    layoutDiv.className = 'mosaic-menu-filters-container';

    menuElements.forEach(el => {
      const wrapper = document.createElement('div');
      wrapper.className = 'mosaic-menu-item';
      wrapper.appendChild(el);
      layoutDiv.appendChild(wrapper);
    });

    containerRef.current.appendChild(layoutDiv);

    // Add custom styles
    const styleEl = document.createElement('style');
    styleEl.textContent = `
      .mosaic-menu-filters-container {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
        align-items: flex-end;
      }
      .mosaic-menu-item {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .mosaic-menu-item label {
        font-size: 12px;
        font-weight: 500;
        color: hsl(var(--muted-foreground));
      }
      .mosaic-menu-item select {
        padding: 6px 28px 6px 10px;
        font-size: 13px;
        border: 1px solid hsl(var(--border));
        border-radius: 6px;
        background: hsl(var(--background));
        color: hsl(var(--foreground));
        cursor: pointer;
        min-width: 120px;
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 8px center;
      }
      .mosaic-menu-item select:hover {
        border-color: hsl(var(--ring));
      }
      .mosaic-menu-item select:focus {
        outline: none;
        border-color: hsl(var(--ring));
        box-shadow: 0 0 0 2px hsl(var(--ring) / 0.2);
      }
    `;
    containerRef.current.appendChild(styleEl);

    return () => {
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [tableName, brush, varcharColumns]);

  if (varcharColumns.length === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`mosaic-menu-filters ${className ?? ''}`}
    />
  );
}
