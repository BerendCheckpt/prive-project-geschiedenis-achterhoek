// Store the radius of the Earth for calculations.
pub const EARTH_RADIUS_METERS: f64 = 6_371_008.8;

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
        let d_lat: f64 = lat2 - lat1;
        let d_lon: f64 = (other.lon - self.lon).to_radians();

        let a: f64 = (d_lat / 2.0).sin().powi(2)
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
    return stops.windows(2)
        .map(|pair: &[Point]| pair[0].distance_to(&pair[1]))
        .fold(0.0, | total: f64, leg: f64 | total + leg);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn assert_close(actual: f64, expected: f64, tolerance: f64){
        assert!((actual - expected).abs() < tolerance, "expected {expected} within {tolerance}, got {actual}");
    }

    #[test]
    fn one_degree_of_latitude() {
        let distance: f64 = Point::new(0.0, 0.0).distance_to(&Point::new(1.0, 0.0));
        assert_close(
            distance, 
            111195.0802335329, 
            0.01
        );
    }

    #[test]
    fn distance_equal_in_both_directions() {
        let point_one: Point = Point::new(51.965, 6.288);
        let point_two: Point = Point::new(51.972, 6.720);

        assert_close(
            point_one.distance_to(&point_two), 
            point_two.distance_to(&point_one), 
            1e-9
        );
    }

    #[test]
    fn route_of_one_stop_has_no_lenght() {
        assert_eq!(super::route_length(&[Point::new(0.0, 0.0)]), 0.0);
    }

    #[test]
    fn opposing_points_points_calculate_properly() {
        for lat in -89..=89 {
            for lon in -180..=180 {
                let some_point: Point = Point::new(f64::from(lat), f64::from(lon));
                let opposite_point: Point = Point::new(-f64::from(lat), f64::from(lon) + 180.0);
                let distance = some_point.distance_to(&opposite_point);
                assert!(!distance.is_nan(), "NaN between {some_point:?} and {opposite_point:?}");

            }
        }
    }

    #[test]
    fn route_length_calculates_sum_of_stops() {
        let stops: [Point; 3] = [
            Point::new(0.0, 0.0),
            Point::new(1.0, 0.0),
            Point::new(2.0, 0.0)
        ];

        let stops_sum: f64 = stops[0].distance_to(&stops[1]) + stops[1].distance_to(&stops[2]);

        assert_close(
            route_length(&stops), 
            stops_sum, 
            1e-9
        );

        assert_close(
            route_length(&stops), 
            222390.1604670658, 
            1e-9
        );
    }
}