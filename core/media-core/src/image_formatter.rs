use std::io::Cursor;

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, ImageDecoder, ImageError, ImageReader};

pub fn resize(
    bytes: &[u8],
    max_side_pixels: u32,
    quality: u8
) -> Result<Vec<u8>, ImageError> {
    let mut image_decoder = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()?
        .into_decoder()?;

    let image_orientation: image::metadata::Orientation = image_decoder.orientation()?;

    let mut image: DynamicImage = DynamicImage::from_decoder(image_decoder)?;

    image.apply_orientation(image_orientation);

    let max_side: u32 = max_side_pixels.max(1);

    if image.width().max(image.height()) > max_side {
        image = image.resize(max_side, max_side, FilterType::Triangle);
    }

    let mut jpeg: Vec<u8> = Vec::new();
    JpegEncoder::new_with_quality(&mut jpeg, quality).encode_image(&image.to_rgb8())?;

    return Ok(jpeg);
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::{ImageFormat, RgbImage};

    fn picture(
        width: u32, 
        height: u32, 
        format: ImageFormat
    ) -> Vec<u8> {
        let img: image::ImageBuffer<image::Rgb<u8>, Vec<u8>> = 
            RgbImage::from_pixel(width, height, image::Rgb([128, 128, 128]));

        let mut bytes: Vec<u8> = Vec::new();

        img.write_to(&mut Cursor::new(&mut bytes), format).unwrap();
        
        return bytes
    }

    fn create_sideways_jpeg(width: u32, height: u32) -> Vec<u8> {
        let plain: Vec<u8> = picture(width, height, ImageFormat::Jpeg);

        #[rustfmt::skip]
        let exif: [u8; 36] = [
            0xFF, 0xE1, 0x00, 0x22,
            // APP1 marker, length 34
            b'E', b'x', b'i', b'f', 0x00, 0x00,
            // EXIF signature
            b'I', b'I', 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, // TIFF header, little endian
            0x01, 0x00,
            // one tag follows
            0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, // tag 0x0112 orientation, one SHORT
            0x06, 0x00, 0x00, 0x00,
            // value 6: rotate 90 degrees clockwise
            0x00, 0x00, 0x00, 0x00,
            // no further tags
        ];

        return [&plain[..2], &exif[..], &plain[2..]].concat()
    }

    fn get_size(bytes: &[u8]) -> (u32, u32) {
        let img: DynamicImage = image::load_from_memory(bytes).unwrap();
        
        return (img.width(), img.height())
    }

    #[test]
    fn photo_is_rezised_when_size_is_max_side() {
        let jpeg: Vec<u8> = resize(
                &picture(400, 200, ImageFormat::Png), 
                100, 80
        ).unwrap();

        assert_eq!(get_size(&jpeg), (100, 50));
    }

    #[test]
    fn photo_within_allowed_size_is_unchanged() {
        let jpeg: Vec<u8> = resize(
            &picture(40, 30, ImageFormat::Png), 
            100, 80
        ).unwrap();

        assert_eq!(get_size(&jpeg), (40, 30));
    }

    #[test]
    fn resizing_returns_a_jpeg() {
        let jpeg: Vec<u8> = resize(
            &picture(40, 30, ImageFormat::Png), 
            100, 80
        ).unwrap();
        
        assert_eq!(image::guess_format(&jpeg).unwrap(), ImageFormat::Jpeg);
    }

    #[test]
    fn a_sideways_phone_photo_comes_out_upright() {
        let jpeg: Vec<u8> = resize(
            &create_sideways_jpeg(400, 200), 
            100, 80
        ).unwrap();

        assert_eq!(get_size(&jpeg), (50, 100));
    }

    #[test]
    fn bytes_from_differetn_data_does_not_panic() {
        assert!(resize(b"geen foto", 100, 80).is_err());
        assert!(resize(&[], 100, 80).is_err());
    }

    #[test]
    fn a_max_of_0_side_pixels_does_not_panic() {
        let jpeg: Vec<u8> = resize(
            &picture(40, 30, ImageFormat::Png), 
            0, 80
        ).unwrap();

        assert_eq!(get_size(&jpeg), (1, 1));
    }
}