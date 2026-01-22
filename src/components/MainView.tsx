import {SpinnerPane} from '@sqlrooms/ui';
import {useRoomStore} from '../store';
import {useFilterState} from '../hooks/useFilterState';
import MapView from './map/MapView';
import FiltersPanel from './filters/FiltersPanel';
import {MosaicDataTable} from './filters/MosaicDataTable';
import {MosaicMenuFilters} from './filters/MosaicMenuFilters';
import {MosaicSliders} from './filters/MosaicSliders';

export const MainView = () => {
  const mosaicConn = useRoomStore((state) => state.mosaic.connection);
  const isTableReady = useRoomStore((state) =>
    state.db.tables.find(({table: {table}}) => table === 'earthquakes'),
  );

  if (mosaicConn.status === 'loading') {
    return <SpinnerPane className="h-full w-full" />;
  } else if (mosaicConn.status === 'error') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4 text-red-500">
        <h2 className="text-2xl font-bold">
          Error initializing Mosaic:{' '}
          {mosaicConn.error instanceof Error
            ? mosaicConn.error.message
            : 'Unknown error'}
        </h2>
      </div>
    );
  }
  if (!isTableReady) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-4">
        No data available
      </div>
    );
  }

  return <MainViewContent />;
};

const MainViewContent = () => {
  const {brush, categoricalPredicate, filterKey} = useFilterState('earthquakes');

  return (
    <div className="flex h-full w-full flex-col">
      {/* Top section: Map + Filters */}
      <div className="flex flex-1 flex-row min-h-0">
        <MapView className="w-[70%] flex-grow" />
        <FiltersPanel className="w-[30%] max-w-[400px]" />
      </div>

      {/* Bottom section: Filters + Data table */}
      <div className="relative z-10 border-t bg-background">
        <div className="flex items-center gap-6 px-4 py-2 border-b flex-wrap">
          <h3 className="text-sm font-medium shrink-0">Data Table</h3>
          <MosaicMenuFilters
            key={`menu-${filterKey}`}
            tableName="earthquakes"
            brush={brush}
          />
          <MosaicSliders
            key={`slider-${filterKey}`}
            tableName="earthquakes"
            brush={brush}
          />
        </div>
        <MosaicDataTable
          key={`table-${filterKey}`}
          tableName="earthquakes"
          brush={brush}
          categoricalPredicate={categoricalPredicate}
          height={200}
        />
      </div>
    </div>
  );
};
