use geo_core::{Point, RouteFollower, TravelMode};
use wasm_bindgen::prelude::*;

use crate::distance::to_points;

#[wasm_bindgen(js_name = RouteFollower)]
pub struct FollowerWasmWrapper {
    inner: RouteFollower,
}

#[wasm_bindgen(js_class = RouteFollower)]
impl FollowerWasmWrapper {
    #[wasm_bindgen(constructor)]
    pub fn new(coords: &[f64], arrived_meters: f64, travel_mode: &str) -> Result<FollowerWasmWrapper, JsError> {
        let travel_mode: TravelMode = travel_mode
            .parse()
            .map_err(|message: String| JsError::new(&message))?;

        return Ok(FollowerWasmWrapper { 
            inner: RouteFollower::new(to_points(coords), arrived_meters, travel_mode), 
        });
    }

    #[wasm_bindgen(getter, js_name = travelMode)]
    pub fn travel_mode(&self) -> String {
        return self.inner.travel_mode().as_str().to_string();
    }

    pub fn start(&mut self, lat: f64, lon: f64) -> bool {
        return self.inner.start(Point::new(lat, lon));
    }

    #[wasm_bindgen(js_name = setPathToNextStop)]
    pub fn set_path_to_next_index(&mut self, index: usize, coords: &[f64]) {
        self.inner.set_path_to_next_index(index, to_points(coords));
    }

    // In JavaScript is het antwoord undefined als de stop al geweest is.
    #[wasm_bindgen(js_name = distanceTo)]
    pub fn distance_to(&self, index: usize, lat: f64, lon: f64) -> Option<f64> {
        return self.inner.distance_to(index, Point::new(lat, lon));
    }

    pub fn update(&mut self, lat: f64, lon: f64) -> usize {
        return self.inner.update(Point::new(lat, lon));
    }

    #[wasm_bindgen(getter, js_name = nextStopIndex)]
    pub fn next_index(&self) -> usize {
        return self.inner.next_stop_index();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn follower_wasm_wrapper_implements_core_properly() {
        let mut follower_wrapper: FollowerWasmWrapper = 
            FollowerWasmWrapper::new(
                &[52.000, 6.0, 52.001, 6.0, 52.002, 6.0], 
                40.0,
                "Benenwagen"
            )
            .unwrap_or_else(|_| panic!("Benenwagen is a known travel mode"));

        assert_eq!(follower_wrapper.next_index(), 0);
        assert_eq!(follower_wrapper.update(52.0001, 6.0), 1);
        assert_eq!(follower_wrapper.next_index(), 1);
    }
}
