import {useEffect, useRef} from 'react';
import {useRoomStore} from '../store';
import {detectCategoricalColumnsWithValues} from '../utils/categoricalColumns';

/**
 * Hook to automatically detect and load categorical columns for a table.
 * This hook will run when the table becomes available and populate the
 * categorical filters state with discovered columns and their values.
 *
 * @param tableName - The name of the table to detect categorical columns for
 * @param maxCardinality - Maximum unique values for a column to be considered categorical (default: 50)
 */
export function useCategoricalColumns(
  tableName: string,
  maxCardinality: number = 50
): void {
  const connector = useRoomStore((state) => state.db.connector);
  const setColumns = useRoomStore(
    (state) => state.categoricalFilters.setColumns
  );
  const setLoading = useRoomStore(
    (state) => state.categoricalFilters.setLoading
  );
  const isTableReady = useRoomStore((state) =>
    state.db.tables.find((t) => t.tableName === tableName)
  );

  // Track if detection has already run to avoid duplicate calls
  const hasDetectedRef = useRef(false);

  useEffect(() => {
    // Only run detection once when the table becomes ready
    if (!isTableReady || !connector || hasDetectedRef.current) {
      return;
    }

    async function detectColumns() {
      setLoading(true);
      try {
        const columnsWithValues = await detectCategoricalColumnsWithValues(
          connector,
          tableName,
          maxCardinality
        );

        setColumns(columnsWithValues);
        hasDetectedRef.current = true;
      } catch (error) {
        console.error('Failed to detect categorical columns:', error);
        // Set empty columns on error to avoid stuck loading state
        setColumns([]);
      } finally {
        setLoading(false);
      }
    }

    detectColumns();
  }, [isTableReady, connector, tableName, maxCardinality, setColumns, setLoading]);

  // Reset detection flag when table name changes
  useEffect(() => {
    hasDetectedRef.current = false;
  }, [tableName]);
}
