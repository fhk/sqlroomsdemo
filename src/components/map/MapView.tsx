import DeckGL from '@deck.gl/react';
import {GeoArrowScatterplotLayer} from '@geoarrow/deck.gl-layers';
import {Query, sql, useMosaicClient} from '@sqlrooms/mosaic';
import {cn} from '@sqlrooms/ui';
import {Table} from 'apache-arrow';
import {Loader2} from 'lucide-react';
import {useCallback, useMemo, useRef, useState} from 'react';
import Map, {ViewState} from 'react-map-gl/maplibre';
import {MapControls} from './MapControls';
import {MapInfoModal} from './MapInfoModal';
import {buildGeoArrowPointTable} from './utils';
import {useRoomStore} from '../../store';
import {useFilterState} from '../../hooks/useFilterState';

const MAP_STYLE =
  'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

const INITIAL_VIEW_STATE = {
  longitude: -119.5,
  latitude: 37.0,
  zoom: 4.5,
  pitch: 0,
  bearing: 0,
};

function getZoomFactor({
  zoom,
  zoomOffset = 0,
}: {
  zoom: number;
  zoomOffset?: number;
}) {
  return Math.pow(2, Math.max(14 - zoom + zoomOffset, 0));
}

export default function MapView({className}: {className?: string}) {
  const deckRef = useRef<any>(null);

  // Use unified filter state for consistent behavior across all components
  // This also initializes categorical column detection
  const {brush, categoricalPredicate, filterKey} = useFilterState('earthquakes');

  // Map view state - kept local as it's component-specific
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);
  const [showInfo, setShowInfo] = useState(false);

  // Map settings from store
  const enableBrushing = useRoomStore(
    (state) => state.mapSettings.config.enableBrushing,
  );
  const syncCharts = useRoomStore(
    (state) => state.mapSettings.config.syncCharts,
  );
  const brushRadius = useRoomStore(
    (state) => state.mapSettings.config.brushRadius,
  );
  const setEnableBrushing = useRoomStore(
    (state) => state.mapSettings.setEnableBrushing,
  );
  const setSyncCharts = useRoomStore(
    (state) => state.mapSettings.setSyncCharts,
  );
  const setBrushRadius = useRoomStore(
    (state) => state.mapSettings.setBrushRadius,
  );

  const lastUpdateRef = useRef<number>(0);

  // Create a unique ID that changes when the categorical predicate changes
  // This forces the mosaic client to be recreated with the new query
  const clientId = `map-earthquakes-${filterKey}`;

  // Create query function that captures the current categorical predicate
  // This is recreated when categoricalPredicate changes
  const queryFn = useCallback((filter: any) => {
    // Select all columns needed for visualization and filtering
    // MagType and Source are needed for categorical filter cross-sync
    let query = Query.from('earthquakes')
      .select('Latitude', 'Longitude', 'Magnitude', 'Depth', 'DateTime', 'MagType', 'Source');

    // Apply categorical filter if active (same SQL pattern as brush predicate)
    if (categoricalPredicate) {
      query = query.where(sql`${categoricalPredicate}`);
    }

    // Apply brush selection from charts (time, magnitude, depth brushes)
    return query.where(filter);
  }, [categoricalPredicate]);

  // Use the mosaic client hook with shared brush selection
  // The clientId changes when filters change, forcing a new client with the correct query
  const {
    data: rawData,
    isLoading,
    client,
  } = useMosaicClient<Table>({
    id: clientId,
    selectionName: 'brush',
    query: queryFn,
  });

  // Transform raw Arrow table to GeoArrow format
  const data = useMemo(() => {
    if (!rawData) return null;
    return buildGeoArrowPointTable(
      rawData.getChild('Latitude'),
      rawData.getChild('Longitude'),
      rawData.getChild('Magnitude'),
      rawData.getChild('Depth'),
      rawData.getChild('DateTime'),
    );
  }, [rawData]);

  const dbReady = !isLoading && data !== null;

  // Handle map hover to update brush selection when brushing is enabled
  // This enables the map brush to filter charts (time, magnitude, depth)
  const onHover = (info: any) => {
    if (!info.coordinate || !enableBrushing || !client) return;
    if (!syncCharts) return;

    const now = Date.now();
    if (now - lastUpdateRef.current < 50) return;

    const [lon, lat] = info.coordinate;
    const metersPerDeg = 111320;
    const cosLat = Math.cos(lat * (Math.PI / 180));
    const radiusSq = brushRadius * brushRadius;

    // Create spatial predicate for circular brush
    const predicate = sql`(
      pow((Longitude - ${lon}) * ${cosLat * metersPerDeg}, 2) +
      pow((Latitude - ${lat}) * ${metersPerDeg}, 2)
    ) < ${radiusSq}`;

    // Update the shared brush selection
    // This will filter all connected charts
    brush.update({
      source: client,
      value: [lon, lat, brushRadius],
      predicate,
    });

    lastUpdateRef.current = now;
  };

  // Clear the map brush and reset brush selection
  const clearBrush = () => {
    setEnableBrushing(false);
    if (client) {
      brush.update({
        source: client,
        value: null,
        predicate: null as any,
      });
    }
  };

  // Toggle chart sync and clear map's contribution to brush when disabled
  const toggleSyncCharts = () => {
    const next = !syncCharts;
    setSyncCharts(next);
    if (!next && client) {
      // Clear the map's contribution to the brush selection
      brush.update({
        source: client,
        value: null,
        predicate: null as any,
      });
    }
  };

  const scatterLayer = useMemo(() => {
    if (!data) return null;
    return new GeoArrowScatterplotLayer({
      id: 'earthquakes',
      data,
      getPosition: data.getChild('geom')!,
      getFillColor: ({index, data}) => {
        const batch = data.data;
        const mag = batch.getChild('Magnitude')?.get(index) ?? 0;
        if (mag >= 6.0) return [199, 91, 74, 200];
        if (mag >= 5.0) return [220, 110, 88, 190];
        if (mag >= 4.0) return [235, 145, 105, 180];
        if (mag >= 3.0) return [245, 185, 135, 170];
        if (mag >= 2.0) return [250, 210, 160, 160];
        return [255, 235, 200, 150];
      },
      getRadius: ({index, data}) => {
        const batch = data.data;
        const mag = batch.getChild('Magnitude')?.get(index) ?? 0;
        return mag * mag;
      },
      radiusScale: getZoomFactor({zoom: viewState.zoom}),
      radiusMinPixels: 1,
      radiusMaxPixels: 20,
      pickable: !enableBrushing,
      stroked: true,
      getLineColor: [160, 160, 140, 90],
      lineWidthMinPixels: 1,
    });
  }, [data, enableBrushing, viewState.zoom]);

  return (
    <div className={cn('flex h-full w-full overflow-hidden', className)}>
      <div className="relative flex-1 overflow-hidden">
        <DeckGL
          ref={deckRef}
          viewState={viewState}
          onViewStateChange={({viewState: next}) =>
            setViewState(next as ViewState)
          }
          controller={true}
          layers={[scatterLayer]}
          onHover={onHover}
          getTooltip={({object}) =>
            !enableBrushing &&
            object && {
              html: `<div style="font-family:system-ui; font-size:12px; padding:4px;">
                  <strong>M ${Number(object.Magnitude).toFixed(1)}</strong><br/>
                  Depth: ${object.Depth}km<br/>
                  ${new Date(Number(object.DateTime)).toLocaleDateString()}
                </div>`,
            }
          }
        >
          <Map mapStyle={MAP_STYLE} projection="mercator" />
        </DeckGL>

        <MapControls
          dbReady={dbReady}
          enableBrushing={enableBrushing}
          setEnableBrushing={setEnableBrushing}
          syncCharts={syncCharts}
          toggleSyncCharts={toggleSyncCharts}
          brushRadius={brushRadius}
          setBrushRadius={setBrushRadius}
          clearBrush={clearBrush}
          onShowInfo={() => setShowInfo(true)}
        />

        {showInfo && <MapInfoModal onClose={() => setShowInfo(false)} />}

        {!dbReady && (
          <div className="absolute left-0 top-0 z-40 flex h-full w-full items-center justify-center bg-black/40 text-white backdrop-blur-sm">
            <Loader2 className="mr-2 h-8 w-8 animate-spin" />
            <span>Loading earthquakes...</span>
          </div>
        )}
      </div>
    </div>
  );
}
