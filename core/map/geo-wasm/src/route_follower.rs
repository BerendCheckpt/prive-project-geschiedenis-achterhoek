use geo_core::{Point, RouteFollower};
use wasm_bindgen::prelude::*;

use crate::distance::to_points;

#[wasm_bindgen(js_name = RouteFollower)]
pub struct FollowerWasmWrapper {
    inner: RouteFollower,
}

#[wasm_bindgen(js_class = RouteFollower)]
impl FollowerWasmWrapper {
    #[wasm_bindgen(constructor)]
    pub fn new(coords: &[f64], arrived_meters: f64) -> FollowerWasmWrapper {
        return FollowerWasmWrapper { 
            inner: RouteFollower::new(to_points(coords), arrived_meters), 
        };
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
                40.0
            );

        assert_eq!(follower_wrapper.next_index(), 0);
        assert_eq!(follower_wrapper.update(52.0001, 6.0), 1);
        assert_eq!(follower_wrapper.next_index(), 1);
    }
}
