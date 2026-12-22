// Hier schrijven wij welke modules wij willen importeren in deze library.
mod point;
mod travel_mode;

// Hier schrijven wij de directe referenties voor het gebruik in deze code.
pub use point::{Point, route_length, EARTH_RADIUS_METERS};
pub use travel_mode::TravelMode;