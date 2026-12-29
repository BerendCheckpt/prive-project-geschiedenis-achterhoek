CREATE TYPE trace_mode AS ENUM ('all', 'walking', 'bicycling', 'motorcycle', 'driving');

-- The custom lines of a route, for one travel mode or for all of them.
-- trace_parts: [{ "from": pin id, "to": pin id, "line": "snap" | "free", "path": [[lon, lat], ...] }, ...]
CREATE TABLE route_traces (
  route_id    integer NOT NULL REFERENCES routes (id) ON DELETE CASCADE,
  mode        trace_mode NOT NULL,
  trace_parts jsonb NOT NULL,
  PRIMARY KEY (route_id, mode)
);
