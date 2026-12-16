#[derive(Debug, Clone, Copy, PartialEq)]
pub enum TravelMode {
    Benenwagen,
    Cycling,
    Motorcycle,
    Car
}

impl std::str::FromStr for TravelMode {
    type Err = String;

    fn from_str(string: &str) -> Result<Self, Self::Err> {
        match string {
            "Benenwagen" => Ok(TravelMode::Benenwagen),
            "Cycling" => Ok(TravelMode::Cycling),
            "Motorcycle" => Ok(TravelMode::Motorcycle),
            "Car" => Ok(TravelMode::Car),
            _ => Err(format!("Invalid travel mode: {}", string)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::str::FromStr;

    #[test]
    fn test_travel_mode_from_str() {
        assert_eq!(TravelMode::from_str("Benenwagen").unwrap(), TravelMode::Benenwagen);
        assert_eq!(TravelMode::from_str("Cycling").unwrap(), TravelMode::Cycling);
        assert_eq!(TravelMode::from_str("Motorcycle").unwrap(), TravelMode::Motorcycle);
        assert_eq!(TravelMode::from_str("Car").unwrap(), TravelMode::Car);
        assert!(TravelMode::from_str("Invalid").is_err());
    }
}
