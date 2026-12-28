/*
 * Ik heur ow al nøhlen: "Kearl, woarumme heb i-j disn test hier op stal 'ezet?"
 * De reden waarom deze test hier staat is omdat dit integratie tests zijn.
 * In deze context gaat het om de integratie van rust, WebAssembly en JavaScript.
 * Daarom zijn er ook objecten zoals "Js<Object>."
 * Dit zit ook in een aparte test folder zodat Rust dit bestand kan testen met de wasm-pack test en wasm-bindgen-test motor.
 * Motor? Joa, met wasm-bindgen-test kunt wi-j oerendhard alle bochte oefenen.
 */

#![cfg(target_arch = "wasm32")]
use geo_wasm::route_gpx;
use wasm_bindgen::{JsCast, JsError, JsValue};
use wasm_bindgen_test::wasm_bindgen_test;

fn js(json: &str) -> JsValue {
    js_sys::JSON::parse(json).expect("test data is valid JSON")
}
    
fn message(err: JsError) -> String {
    let error: js_sys::Error = JsValue::from(err).unchecked_into();
    String::from(error.message())
}

#[wasm_bindgen_test]
fn javascript_objects_parse_to_xml() {
    let route = js(r#"{"id": 7, "name": "Langs de Oude IJssel", "summary": "Loop een hitorische route langs de Oude IJssel!"}"#);
    let stops = js(r#"[{"pin_id": 31, "title": "Kasteel", "summary": "Een kasteel", "lat": 52, "lon": 6.5}]"#);
    let gpx = route_gpx(route, stops, "https://example.test").unwrap();


    assert!(gpx.contains("<name>Langs de Oude IJssel</name>"));
    assert!(gpx.contains("<desc>Loop een hitorische route langs de Oude IJssel!</desc>"));
        
    assert!(gpx.contains(r#"<rtept lat="52" lon="6.5">"#));
}

#[wasm_bindgen_test]
fn wrong_type_for_a_stop_is_properly_thrown() {
    let route = js(r#"{"id": 7, "name": "Route", "summary": null}"#);
    let stops = js(r#"[{"pin_id": 31, "title": "Kasteel", "lat": "noord", "lon": 6.5}]"#);

    let err = route_gpx(route, stops, "https://example.test").unwrap_err();

    assert!(message(err).contains("invalid type"));
}

#[wasm_bindgen_test]
fn an_error_returns_lower_saxon_message() {
    let route = js(r#"{"id": 7, "name": "Route", "summary": null}"#);
    let stops = js("[]");
    let err = route_gpx(route, stops, "https://example.test").unwrap_err();

    assert_eq!(message(err), "Desn tocht hef kats geen route kearl.");
}