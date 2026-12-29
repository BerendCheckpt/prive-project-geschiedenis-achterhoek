#![cfg(target_arch = "wasm32")]

use std::io::Cursor;

use image::{ImageFormat, RgbImage};
use media_wasm::format_photo;
use wasm_bindgen::{JsCast, JsValue};
use wasm_bindgen_test::wasm_bindgen_test;

fn png(width: u32, height: u32) -> Vec<u8> {
    let test_image = RgbImage::from_pixel(width, height, image::Rgb([128, 128, 128]));
    let mut bytes = Vec::new();

    test_image.write_to(&mut Cursor::new(&mut bytes), ImageFormat::Png)
        .unwrap();

    return bytes;
}

#[wasm_bindgen_test]
fn the_decoder_and_encoder_work_inside_webassembly() {
    let test_formatted_jpeg = format_photo(&png(400, 200), 100, 80).unwrap();
    let test_image = image::load_from_memory(&test_formatted_jpeg).unwrap();

    assert_eq!((img.width(), img.height()), (100, 50));
}

#[wasm_bindgen_test]
fn a_bad_file_becomes_a_javascript_error_with_a_dutch_message() {
    let err = format_photo(b"geen foto", 100, 80).unwrap_err();
    let error: js_sys::Error = JsValue::from(err).unchecked_into();
    let message = String::from(error.message());
    
    assert!(
        message.starts_with("Foto kan niet worden verkleind"),
        "got {message}"
    );
}