use std::str::FromStr;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TravelMode {
    Benenwagen,
    Cycling,
    Motorcycle,
    Car
}

impl TravelMode {
    /* (ITERATOR)
     * Hiermee kunnen wij door de manieren van reizen heen lopen.
     * Dit is handiger om de opties voor het reizen op te halen.
     * Verder is dit ook handig voor bijvoorbeeld het testen van de verschillende travel modes.
     */
    pub const ALL: [TravelMode; 4] = [
        Self::Benenwagen,
        Self::Cycling,
        Self::Motorcycle,
        Self::Car
    ];

    // Hiermee kunnen wij de reismethodes ophalen als string.
    pub fn as_str(&self) -> &'static str {
        match self {
            TravelMode::Benenwagen => "Benenwagen",
            TravelMode::Cycling => "Cycling",
            TravelMode::Motorcycle => "Motorcycle",
            TravelMode::Car => "Car",
        }
    }
}

/*
 * Deze implementatie maakt het mogelijk om text om te zetten naar een reismethode.
 * Dit is nodig omdat JavaScript met strings werkt voor dit soort enums, en Rust niet.
 * Rust gebruikt enum eigenschappen als objecten.
 */
impl FromStr for TravelMode {
    type Err = String;

    fn from_str(string: &str) -> Result<Self, Self::Err> {
        match string {
            "Benenwagen" => Ok(TravelMode::Benenwagen),
            "Cycling" => Ok(TravelMode::Cycling),
            "Motorcycle" => Ok(TravelMode::Motorcycle),
            "Car" => Ok(TravelMode::Car),
            _ => Err(format!("Ongeldige vervoerswijze: {}", string)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_an_unkown_mode_with_error_message() {
        let result: Result<TravelMode, String> = "Vliegen".parse::<TravelMode>();
        assert!(result.is_err());
        assert_eq!(result.unwrap_err(), "Ongeldige vervoerswijze: Vliegen");
    }

    #[test]
    fn test_travel_mode_converts_and_parses_known_modes() {
        for mode in TravelMode::ALL {
            assert_eq!(mode.as_str().parse::<TravelMode>(), Ok(mode));
        }
    }
}
