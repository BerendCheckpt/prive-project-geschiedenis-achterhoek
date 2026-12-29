use wasm_bindgen::prelude::*;

use crate::distance::to_points;

#[wasm_bindgen]
pub fn thin_path(coords: &[f64], min_meters: f64) -> Vec<f64> {
    return geo_core::thin_path(&to_points(coords), min_meters)
        .iter()
        .flat_map(|point: &geo_core::Point| [point.lat, point.lon])
        .collect();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn thin_path_returns_a_flat_list_of_coordinates() {
        assert_eq!(
            thin_path(&[52.0, 6.0, 52.00001, 6.0, 52.001, 6.0], 5.0),
            vec![52.0, 6.0, 52.001, 6.0]
        );
    }
}
