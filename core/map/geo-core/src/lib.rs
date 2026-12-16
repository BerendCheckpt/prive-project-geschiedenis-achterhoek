// Store the radius of the Earth for calculations.
pub const EARTH_RADIUS_METERS: f64 = 6_371_000.0;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Point {
    pub lat: f64,
    pub lon: f64,
}

impl Point {
    pub fn new(lat: f64, lon: f64) -> Self {
        Self { lat, lon }
    }

    pub fn distance_to(self, other: &Point) -> f64 {
        let (lat1, lat2) = (
            self.lat.to_radians(), 
            other.lat.to_radians());
        let d_lat = lat2 - lat1;
        let d_lon = (other.lon - self.lon).to_radians();

        let a = (d_lat / 2.0).sin().powi(2)
            + lat1.cos() * lat2.cos() * (d_lon / 2.0).sin().powi(2);

        return 2.0 * EARTH_RADIUS_METERS * a.sqrt().asin();
    }
}

/* Hier berekenen wij de aftsand tussen de punten elkaar opvolgen.
* Echter is deze berekening nog best ruw.
* Het berekend enkel de afstand horizonbreed.
* Maar daar gebruiken wij lekker OpenStreetMap voor.
*/
pub fn route_length(stops: &[Point]) -> f64 {
    return stops.windows(2).map(|pair| pair[0].distance_to(&pair[1])).sum()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_degree_of_latitude() {
        let distance = Point::new(0.0, 0.0).distance_to(&Point::new(1.0, 0.0));
        assert!(distance == 111194.92664455874, "got {distance}");
    }

    #[test]
    fn rout_of_one_stop_has_no_lenght() {
        assert_eq!(rout_length(&[Point::new(0.0, 0.0)]), 0.0);
    }
}