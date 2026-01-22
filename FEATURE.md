# Feature: Cross-Sync Filtering Across All Visualizations

## Overview

Enable the categorical filter state and brush selections to cross-sync across all visualization components:
- DeckGL Map Canvas
- Distribution by Magnitude chart
- Temporal Frequency chart
- Depth vs Magnitude chart

## Implementation Summary

The cross-filtering is achieved by:
1. Using a **shared brush Selection** from the Mosaic coordinator (`state.mosaic.getSelection('brush')`)
2. All charts and the map use the same brush selection for both filtering and brush interactions
3. Categorical filters are applied via SQL WHERE clauses to all components
4. The map query now includes `MagType` and `Source` columns for categorical filter support

## Key Changes Made

### 1. Unified Filter State Hook (`src/hooks/useFilterState.ts`)

All visualization components now use a single `useFilterState()` hook that:
- **Initializes categorical column detection** automatically when called
- **Provides consistent filter state** regardless of which component mounts first

```typescript
const {brush, filterVersion, categoricalPredicate, filterKey, isLoading} = useFilterState('earthquakes');
```

This ensures consistent filter behavior across all components:
- **brush**: Shared brush selection for cross-filtering
- **filterVersion**: Version counter for triggering re-renders
- **categoricalPredicate**: SQL WHERE clause string for categorical filters
- **filterKey**: Unique key that changes when filters change (for component re-mounting)
- **isLoading**: Whether categorical columns are still being detected

The hook internally calls `useCategoricalColumns()` to ensure column detection happens regardless of render order.

### 2. Map Query Updated (`src/components/map/MapView.tsx`)

Added `MagType` and `Source` columns to the map query so categorical filters can be applied:

```typescript
let query = Query.from('earthquakes')
  .select('Latitude', 'Longitude', 'Magnitude', 'Depth', 'DateTime', 'MagType', 'Source');
```

### 3. Shared Brush Selection

All components now get the shared brush selection via `useFilterState()`:

```typescript
// Both FiltersPanel.tsx and MapView.tsx now use:
const {brush, categoricalPredicate, filterKey} = useFilterState('earthquakes');
```

### 4. Chart Cross-Filtering (`src/components/filters/filterPlots.ts`)

All charts use the shared brush selection for:
- `filterBy: brush` - to filter data based on selections from other charts/map
- `vg.intervalX({as: brush})` or `vg.intervalXY({as: brush})` - to update the shared selection when brushing

### 5. Categorical Filter Application

Categorical filters are passed as SQL WHERE clauses to all components:
- Map: Applied in the `useMosaicClient` query
- Charts: Applied via the `where` parameter in `vg.from('earthquakes', {where: categoricalFilter})`

## Data Flow

```
User selects categorical filter OR brushes on any component
         │
         ▼
┌─────────────────────────────────┐
│      useFilterState() Hook      │
│  (Unified filter state source)  │
│  • brush (shared selection)     │
│  • categoricalPredicate (SQL)   │
│  • filterKey (re-mount trigger) │
└─────────────────────────────────┘
         │
         ├──────────┬──────────┬──────────┐
         ▼          ▼          ▼          ▼
    ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
    │  Map   │ │  Mag   │ │  Time  │ │ Depth  │
    │ Canvas │ │ Chart  │ │ Chart  │ │ Chart  │
    └────────┘ └────────┘ └────────┘ └────────┘
         │          │          │          │
         └──────────┴──────────┴──────────┘
                        │
                        ▼
         ┌─────────────────────────────────┐
         │  All components apply same      │
         │  categorical predicate via SQL  │
         └─────────────────────────────────┘
```

## Modified Files

| File | Changes |
|------|---------|
| `src/hooks/useFilterState.ts` | **NEW** - Unified filter state hook providing brush, predicate, and filterKey |
| `src/components/map/MapView.tsx` | Uses unified `useFilterState()` hook; Added MagType, Source to query |
| `src/components/filters/filterPlots.ts` | Charts use shared brush selection for cross-filtering |
| `src/components/filters/MagnitudeDistribution.tsx` | Uses shared brush selection |
| `src/components/filters/FiltersPanel.tsx` | Uses unified `useFilterState()` hook; passes filter state to all charts |

## Cross-Filtering Behavior

1. **Categorical Filters**: When user selects values in categorical filter dropdowns (MagType, Source), the SQL WHERE clause is applied to:
   - Map query (filters visible earthquake points)
   - All chart marks (filters histogram/raster data)

2. **Brush Selection**: When user brushes on any chart:
   - Time chart brush → filters Magnitude, Depth charts and Map
   - Depth chart brush → filters Magnitude, Time charts and Map
   - Magnitude chart brush → filters Time, Depth charts and Map
   - Map brush (when syncCharts enabled) → filters all charts

3. **Dual-Layer Rendering**: Charts show:
   - Background layer: All data matching categorical filters
   - Foreground layer: Data matching categorical filters AND brush selection

## Success Criteria

- [x] Brushing any chart filters all other visualizations
- [x] Map brush (when syncCharts enabled) filters all charts
- [x] Categorical filter dropdown applies to all components consistently
- [x] Clearing filters resets all visualizations
- [x] Performance remains acceptable with cross-filtering enabled

## References

- Mosaic vgplot documentation: https://idl.uw.edu/mosaic/vgplot/
- SQLRooms Mosaic package: `@sqlrooms/mosaic`
