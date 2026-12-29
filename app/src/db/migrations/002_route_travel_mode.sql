CREATE TYPE travel_mode AS ENUM ('walking', 'bicycling', 'motorcycle', 'driving');

-- The mode a route is meant for: visitors start with it, and may pick another for their own visit.
ALTER TABLE routes ADD COLUMN travel_mode travel_mode NOT NULL DEFAULT 'bicycling';
