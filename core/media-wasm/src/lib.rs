use media_core::{resize};

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn format_photo(
    bytes: &[u8],
    max_side_pixels: u32,
    quality: u8
) -> Result<Box<[u8]>, JsError> {
    match resize(bytes, max_side_pixels, quality){
        Ok(jpeg) => Ok(jpeg.into_boxed_slice()),
        Err(error) => Err(JsError::new(&format!(
            "De foto kan niet worden geformateerd: {error}"
        ))),
    }
}
