//use std::fs::{metadata};
use std::fmt;
use std::path::{Path, PathBuf};
use image_compressor::compressor::{Compressor, Factor};

#[derive(Debug, Clone, PartialEq)]
pub enum CompressionError {
    CompressorErrorThrown,
    FactorOutOfBounds {
        quality: f32,
        compression_ratio: f32,
    }
}

impl fmt::Display for CompressionError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::CompressorErrorThrown=> {
                write!(formatter, "De compressor dut neet.")
            },
            Self::FactorOutOfBounds { quality, compression_ratio } => { 
                write!(formatter, "Kearl, wat denk i-j zelf?\n 
                    Ratio niet binnen het bereik van: q(-100.0f32..=100.of32) - cr(-1.0f32..=1.0f32).\n
                    Gekregen: q(-{quality}..={quality}) - cr(-{compression_ratio}..={compression_ratio}))"
                )
            }
        }
    }
}

impl std::error::Error for CompressionError {}

fn check_factor_value_range(quality: f32, compression_ratio: f32) -> Result<(), CompressionError> {
    if !(-100.0f32..=100.0f32).contains(&quality)
        && !(-1.0f32..=1.0f32).contains(&compression_ratio) {
        return Err(CompressionError::FactorOutOfBounds { quality , compression_ratio });
    }

    return Ok(());
}

// Dit moet later nog direct een stream gaan compressen.
// Doe ik later wel tijdens de upload taak voor de mobiele app!
// - Berend
pub fn compress_jpg(
    source_file: &str,
    source_path: &Path, 
    target_path: &Path, 
    quality: f32, 
    compression_ratio: f32
) -> Result<(), CompressionError> {
    check_factor_value_range(quality, compression_ratio)?;

    let source_buffer: PathBuf = PathBuf::from(source_path).join(source_file);
    let target_buffer: PathBuf = PathBuf::from(target_path);
    let mut media_compressor: Compressor<&PathBuf, PathBuf> = 
        Compressor::new(&source_buffer, target_buffer);

    media_compressor.set_factor(Factor::new(quality, compression_ratio));
    match media_compressor.compress_to_jpg() {
        Ok(_) => return Ok(()),
        Err(_e) => return Err(CompressionError::CompressorErrorThrown)
    };
} 

// Ik shcrijf dit later verder wel.
#[cfg(test)]
mod tests {
    /*use super::*;
    use std::io::Cursor;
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
    }*/
}