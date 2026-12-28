use geo_core::{ Route, Stop, to_gpx };
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn route_gpx(route: JsValue, stops: JsValue, base_url: &str) -> Result<String, JsError> {
    let route: Route = serde_wasm_bindgen::from_value(route)?;
    let stops: Vec<Stop> = serde_wasm_bindgen::from_value(stops)?;

    return Ok(to_gpx(&route, &stops, base_url)?);
}

