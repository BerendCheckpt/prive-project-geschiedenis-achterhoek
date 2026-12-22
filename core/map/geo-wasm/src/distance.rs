use geo_core::{route_length, Point };
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn distance_meters(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64 {
    return Point::new(lat1, lon1).distance_to(&Point::new(lat2, lon2));
}

#[wasm_bindgen]
pub fn route_length_meters(coords: &[f64]) -> f64 {
    return route_length(&to_points(coords));
}

pub(crate) fn to_points(coords: &[f64]) -> Vec<Point> {
    let(pairs, _unpaired) = coords.as_chunks::<2>();

    pairs.iter()
        .map(|pair: &[f64; 2]| Point::new(pair[0], pair[1]))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flat_list_of_points_becomes_vec_of_points() {
        let points = to_points(&[
            0.0, 0.0,
            1.0, 0.0,
            1.0, 1.0
        ]);

        assert_eq!(points, vec![
            Point::new(0.0, 0.0),
            Point::new(1.0, 0.0),
            Point::new(1.0, 1.0)
        ]);
    }

    #[test]
    fn coords_become_vec_of_points_with_valid_pairs() {
        let coords: [f64; 5] = [
            0.0, 0.0,
            1.0, 0.0,
            1.0
        ];
        assert_eq!(to_points(&coords), vec![Point::new(0.0, 0.0), Point::new(1.0, 0.0)]);
    }

    #[test]
    fn distance_meters_calculates_distance() {
        let distance = distance_meters(0.0, 0.0, 1.0, 0.0);
        assert!((distance - 111194.92664455874).abs() < 0.01);
    }

    #[test]
    fn distance_meters_calculates_same_as_core() {
        let core: f64 = Point::new(51.965, 6.288).distance_to(&Point::new(51.972, 6.720));
        assert_eq!(distance_meters(51.965, 6.288, 51.972, 6.720), core);
    }

    #[test]
    fn route_length_meters_calculates_sum_of_stops() {
        let length: f64 = route_length_meters(&[
            52.0, 6.0, 
            52.001, 6.0, 
            52.002, 6.0
        ]);
        
        assert!((length - 222.39).abs() < 0.01, "got {length}");
    }
}