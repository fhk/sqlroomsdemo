import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Skeleton,
} from '@sqlrooms/ui';
import {Filter, X} from 'lucide-react';
import {useMemo} from 'react';
import {useRoomStore} from '../../store';
import {CategoricalFilter} from './CategoricalFilter';

/**
 * Panel container that renders all detected categorical filters.
 * Shows a loading skeleton while detecting columns, and hides itself
 * when no categorical columns are found.
 */
export function CategoricalFiltersPanel() {
  const columns = useRoomStore((state) => state.categoricalFilters.columns);
  const isLoading = useRoomStore((state) => state.categoricalFilters.isLoading);
  const setSelectedValues = useRoomStore(
    (state) => state.categoricalFilters.setSelectedValues
  );
  const clearAllFilters = useRoomStore(
    (state) => state.categoricalFilters.clearAllFilters
  );

  // Count total active filters
  const activeFilterCount = useMemo(() => {
    return columns.filter((col) => col.selected.length > 0).length;
  }, [columns]);

  // Don't render anything if no categorical columns found and not loading
  if (!isLoading && columns.length === 0) {
    return null;
  }

  return (
    <AccordionItem value="categorical-filters" className="rounded-sm border px-2">
      <AccordionTrigger className="py-2 hover:no-underline">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Filter className="h-4 w-4" />
          Filter by Category
          {activeFilterCount > 0 && (
            <span className="bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
              {activeFilterCount}
            </span>
          )}
        </div>
      </AccordionTrigger>
      <AccordionContent className="pb-4">
        {isLoading ? (
          <CategoricalFiltersSkeleton />
        ) : (
          <div className="flex flex-col gap-3 pt-2">
            {activeFilterCount > 0 && (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <X className="mr-1 h-3 w-3" />
                  Clear all
                </Button>
              </div>
            )}
            {columns.map((col) => (
              <CategoricalFilter
                key={col.name}
                columnName={col.name}
                values={col.values}
                selected={col.selected}
                onChange={(values) => setSelectedValues(col.name, values)}
              />
            ))}
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

/**
 * Loading skeleton for the categorical filters panel
 */
function CategoricalFiltersSkeleton() {
  return (
    <div className="flex flex-col gap-4 pt-2">
      {[1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </div>
  );
}
