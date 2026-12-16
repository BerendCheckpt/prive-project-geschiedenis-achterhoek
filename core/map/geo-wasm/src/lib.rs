use geo_core::{route_length, Point};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn distance_betwneen_points_meters(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64 {
    return Point::new(lon1, lat1).distance_to(&Point::new(lon2, lat2));
}

#[wasm_bindgen]
pub fn route_length_meters(points: &[f64]) -> f64 {
    return route_length(&to_points(points));
}

fn to_points(points: &[f64]) -> Vec<Point> {
    points.chunks_exact(2)
        .map(|chunk| Point::new(chunk[0], chunk[1]))
        .collect::<Vec<Point>>()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_distance_between_points() {
        let lat1 = 52.5200;
        let lon1 = 13.4050;
        let lat2 = 48.8566;
        let lon2 = 2.3522;
        let distance = super::distance_betwneen_points_meters(lat1, lon1, lat2, lon2);
        assert!(distance > 250000.0);
    }

    #[test]
    fn test_route_length() {
        let points = [52.5200, 13.4050, 48.8566, 2.3522];
        let length = super::route_length_meters(&points);
        assert!(length > 250000.0);
    }

    #[test]
    fn test_to_points() {
        let points = super::to_points(&[52.5200, 13.4050, 48.8566, 2.3522]);
        assert_eq!(points.len(), 2);
        assert_eq!(points[0], Point::new(52.5200, 13.4050));
        assert_eq!(points[1], Point::new(48.8566, 2.3522));
    }
}