import {BaseRoomStoreState, createSlice} from '@sqlrooms/room-shell';
import {produce} from 'immer';
import {z} from 'zod';

/**
 * Configuration schema for categorical filter state persistence
 */
export const CategoricalFilterConfig = z.object({
  selectedFilters: z.record(z.string(), z.array(z.string())).default({}),
});
export type CategoricalFilterConfig = z.infer<typeof CategoricalFilterConfig>;

/**
 * Represents a categorical column with its possible values and current selection
 */
export type CategoricalColumn = {
  name: string;
  values: string[]; // All possible values
  selected: string[]; // Currently selected values (empty = all/no filter)
};

/**
 * State structure for the categorical filter slice
 */
export type CategoricalFilterSliceState = {
  categoricalFilters: {
    config: CategoricalFilterConfig;
    columns: CategoricalColumn[];
    isLoading: boolean;
    /**
     * Version counter that increments on filter changes.
     * Used to force data refresh in charts when categorical filters change.
     */
    filterVersion: number;

    /**
     * Set the discovered categorical columns with their values
     */
    setColumns: (
      columns: Array<{name: string; values: string[]}>
    ) => void;

    /**
     * Set selected values for a specific column
     * Empty array = show all (no filter)
     */
    setSelectedValues: (columnName: string, values: string[]) => void;

    /**
     * Clear filter for a specific column (show all)
     */
    clearFilter: (columnName: string) => void;

    /**
     * Clear all filters across all columns
     */
    clearAllFilters: () => void;

    /**
     * Set loading state
     */
    setLoading: (loading: boolean) => void;

    /**
     * Get currently active filters as a record
     * Only includes columns with selected values
     */
    getActiveFilters: () => Record<string, string[]>;
  };
};

/**
 * Creates default categorical filter configuration
 */
export function createDefaultCategoricalFilterConfig(
  props?: Partial<CategoricalFilterConfig>
): CategoricalFilterConfig {
  return {
    selectedFilters: {},
    ...props,
  } as CategoricalFilterConfig;
}

/**
 * Creates the categorical filter slice for Zustand store
 */
export function createCategoricalFilterSlice(props?: {
  config?: Partial<CategoricalFilterConfig>;
}) {
  return createSlice<
    CategoricalFilterSliceState,
    BaseRoomStoreState & CategoricalFilterSliceState
  >((set, get, _store) => ({
    categoricalFilters: {
      config: createDefaultCategoricalFilterConfig(props?.config),
      columns: [],
      isLoading: false,
      filterVersion: 0,

      setColumns: (columns: Array<{name: string; values: string[]}>) => {
        set((state) =>
          produce(state, (draft) => {
            // Restore previously selected values from config if they exist
            const savedFilters = draft.categoricalFilters.config.selectedFilters;
            draft.categoricalFilters.columns = columns.map((col) => ({
              name: col.name,
              values: col.values,
              selected: savedFilters[col.name] ?? [],
            }));
          })
        );
      },

      setSelectedValues: (columnName: string, values: string[]) => {
        set((state) =>
          produce(state, (draft) => {
            const column = draft.categoricalFilters.columns.find(
              (c) => c.name === columnName
            );
            if (column) {
              column.selected = values;
            }
            // Also update the config for persistence
            if (values.length > 0) {
              draft.categoricalFilters.config.selectedFilters[columnName] = values;
            } else {
              delete draft.categoricalFilters.config.selectedFilters[columnName];
            }
            // Increment version to trigger data refresh
            draft.categoricalFilters.filterVersion += 1;
          })
        );
      },

      clearFilter: (columnName: string) => {
        set((state) =>
          produce(state, (draft) => {
            const column = draft.categoricalFilters.columns.find(
              (c) => c.name === columnName
            );
            if (column) {
              column.selected = [];
            }
            delete draft.categoricalFilters.config.selectedFilters[columnName];
            // Increment version to trigger data refresh
            draft.categoricalFilters.filterVersion += 1;
          })
        );
      },

      clearAllFilters: () => {
        set((state) =>
          produce(state, (draft) => {
            draft.categoricalFilters.columns.forEach((col) => {
              col.selected = [];
            });
            draft.categoricalFilters.config.selectedFilters = {};
            // Increment version to trigger data refresh
            draft.categoricalFilters.filterVersion += 1;
          })
        );
      },

      setLoading: (loading: boolean) => {
        set((state) =>
          produce(state, (draft) => {
            draft.categoricalFilters.isLoading = loading;
          })
        );
      },

      getActiveFilters: () => {
        const columns = get().categoricalFilters.columns;
        const activeFilters: Record<string, string[]> = {};
        for (const col of columns) {
          if (col.selected.length > 0) {
            activeFilters[col.name] = col.selected;
          }
        }
        return activeFilters;
      },
    },
  }));
}
