import {useMemo} from 'react';
import {useRoomStore} from '../store';
import {buildCategoricalPredicate} from '../utils/buildFilterPredicate';
import {useCategoricalColumns} from './useCategoricalColumns';

/**
 * Unified filter state hook that provides all filter-related state and utilities.
 *
 * This hook centralizes the filter state logic to ensure consistent behavior
 * across all visualization components (Map, Charts, etc.).
 *
 * It automatically initializes categorical column detection when the table is ready,
 * ensuring filter state is available regardless of which component mounts first.
 *
 * @param tableName - The table name to detect categorical columns for (default: 'earthquakes')
 * @returns Filter state including:
 * - brush: Shared brush selection for cross-filtering
 * - columns: Detected categorical columns with their values
 * - filterVersion: Version counter for triggering re-renders
 * - categoricalPredicate: SQL WHERE clause string for categorical filters
 * - filterKey: Unique key that changes when filters change (for component re-mounting)
 * - isLoading: Whether categorical columns are still being detected
 */
export function useFilterState(tableName: string = 'earthquakes') {
  // Initialize categorical column detection - ensures columns are detected
  // regardless of which component using useFilterState mounts first
  useCategoricalColumns(tableName);

  // Get shared brush selection for cross-filtering across all visualizations
  const brush = useRoomStore((state) => state.mosaic.getSelection('brush'));

  // Get categorical filter columns, version, and loading state
  const columns = useRoomStore((state) => state.categoricalFilters.columns);
  const filterVersion = useRoomStore((state) => state.categoricalFilters.filterVersion);
  const isLoading = useRoomStore((state) => state.categoricalFilters.isLoading);

  // Get the store's getActiveFilters function for building predicates
  const getActiveFilters = useRoomStore(
    (state) => state.categoricalFilters.getActiveFilters
  );

  // Build categorical predicate SQL string
  // Use filterVersion as dependency to ensure we recompute when any filter changes
  const categoricalPredicate = useMemo(() => {
    const activeFilters = getActiveFilters();
    return buildCategoricalPredicate(activeFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterVersion, getActiveFilters]);

  // Create a unique key that changes when the categorical predicate changes
  // This forces components to re-mount with the new filter state
  const filterKey = useMemo(() => {
    const predicateHash = categoricalPredicate ? btoa(categoricalPredicate).slice(0, 8) : 'none';
    return `v${filterVersion}-p${predicateHash}`;
  }, [filterVersion, categoricalPredicate]);

  return {
    brush,
    columns,
    filterVersion,
    categoricalPredicate,
    filterKey,
    isLoading,
  };
}
