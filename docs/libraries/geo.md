# Geospatial & R-Tree (`queryflow-geo`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-geo</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/geo">queryflow-cr/geo</a></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/algo-cr/geo"><code>algo-cr/geo</code></a></div>
</div>

`queryflow-geo` provides OGC geospatial geometry primitives, WKT/WKB/GeoJSON codecs, Geohash encoding, a generic `RTree(T)` spatial index, and 27 vectorized `ST_*` SQL UDFs for QueryFlow.

## Installation

```yaml
dependencies:
  queryflow-geo:
    github: queryflow-cr/geo
    branch: main
```

```crystal
require "queryflow-geo"
```

## Primitives, Codecs & R-Tree

- **OGC Geometries:** `Point`, `LineString`, `Polygon` (including interior rings/holes), `MultiPoint`, `MultiLineString`, `MultiPolygon`, `GeometryCollection`, and `BBox`.
- **Codecs:** Well-Known Text (`Geometry.from_wkt`), Well-Known Binary / EWKB (`WKB.encode` / `WKB.decode`), GeoJSON (`Geometry.from_geojson`), and `Geohash.encode` / `decode` / `decode_bbox`.
- **Spatial Index (`QueryFlow::Geo::RTree(T)`):** Generic R-Tree supporting `insert`, `delete`, bounding-box `query`, `query_point`, and k-nearest-neighbor queries.

## Quick Example

```crystal
require "queryflow-geo"

sf = QueryFlow::Geo::Geometry.from_wkt("POINT(-122.4194 37.7749)").as(QueryFlow::Geo::Point)
nyc = QueryFlow::Geo::Point.new(-74.0060, 40.7128)

meters = QueryFlow::Geo.distance_sphere(sf, nyc)
hash = QueryFlow::Geo::Geohash.encode(sf.y, sf.x, precision: 7)
puts "SF -> NYC: #{(meters / 1000.0).round(1)} km (geohash=#{hash})"

session = QueryFlow::Session.new
session.register_geo_functions

session.each_batch("SELECT st_distance_sphere(st_point(-122.4194, 37.7749), st_point(-74.0060, 40.7128)) AS meters") do |batch|
  puts "Rows: #{batch.row_count}"
end
```

## Vectorized SQL `ST_*` Functions

Call `session.register_geo_functions` to register all 27 geospatial UDFs (with per-batch WKT parse caching):

| Category | Functions |
|---|---|
| **Constructors & accessors** | `st_point`, `st_x`, `st_y`, `st_srid`, `st_set_srid`, `st_is_valid` |
| **Codecs & Geohash** | `st_geom_from_wkt`, `st_geom_from_wkb`, `st_geom_from_geojson`, `st_as_wkt`, `st_as_binary`, `st_as_geojson`, `st_geohash` |
| **OGC Predicates** | `st_contains`, `st_within`, `st_intersects`, `st_covers`, `st_covered_by`, `st_touches`, `st_crosses`, `st_overlaps`, `st_disjoint`, `st_equals`, `st_dwithin` |
| **Measures & Constructive** | `st_distance`, `st_distance_sphere`, `st_area`, `st_length`, `st_perimeter`, `st_centroid`, `st_envelope`, `st_convex_hull`, `st_simplify` |
