// Net als gpx.rs: deze tests draaien in WebAssembly, omdat een JsError alleen daar bestaat.
#![cfg(target_arch = "wasm32")]
use geo_wasm::FollowerWasmWrapper;
use wasm_bindgen::{JsCast, JsValue};
use wasm_bindgen_test::wasm_bindgen_test;

const STOPS: [f64; 4] = [52.000, 6.0, 52.001, 6.0];

#[wasm_bindgen_test]
fn an_unknown_travel_mode_is_an_error_in_javascript() {
    let Err(err) = FollowerWasmWrapper::new(&STOPS, 40.0, "Vliegen") else {
        panic!("Vliegen is not a travel mode");
    };
    let error: js_sys::Error = JsValue::from(err).unchecked_into();

    assert_eq!(String::from(error.message()), "Ongeldige vervoerswijze: Vliegen");
}

#[wasm_bindgen_test]
fn the_travel_mode_reads_back_as_text() {
    let Ok(follower) = FollowerWasmWrapper::new(&STOPS, 40.0, "Motorcycle") else {
        panic!("Motorcycle is a travel mode");
    };

    assert_eq!(follower.travel_mode(), "Motorcycle");
}
