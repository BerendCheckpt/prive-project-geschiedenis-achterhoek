use std::fmt;

use serde::Deserialize;

#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Route {
    pub id: u32,
    pub name: String,
    pub summary: Option<String>,
}

/*
* Een stop voor GPX met daar in de benodigde data voor een stop.
* Omdat dit bedoeld is voor export naar een lezbaar GPS bestand,
* zit hier verder geen content in.
* De content zit natuurlijk in de app.
* Nuttig voor zowel als een compagnon of voor tour met begeleiding.
* Deze module/crate geeft ons allemaal meer vrijheid.
*/
#[derive(Debug, Clone, PartialEq, Deserialize)]
pub struct Stop {
    pub pin_id: u32,
    pub title: String,
    pub summary: String,
    pub lat: f64,
    pub lon: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub enum GpxError {
    NoStops,
    BadCoordinate {
        stop: usize
    },
}

impl fmt::Display for GpxError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NoStops => write!(formatter, "Desn tocht hef kats geen route kearl."),
            Self::BadCoordinate { stop } => {
                write!(formatter, "Kearl, stop {} hef kats geen cooordinaten noffel.", stop + 1)
            }
        }
    }
}

impl std::error::Error for GpxError { }

fn xml(xml_characters: &str) -> String {
    let mut out: String = String::with_capacity(xml_characters.len());

    for xml_character in xml_characters.chars() {
        match xml_character {
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '&' => out.push_str("&amp;"),
            '\'' => out.push_str("&apos;"),
            '"' => out.push_str("&quot;"),
            _ => out.push(xml_character),
        }
    }

    return out;
}

/* 
* Valideer de coordinaten of ze wel geldig zijn.
* Voor nu is het een simpele check om te kijken of je wel op de aarde bent.
* Of uberhaupt in deze dimensie.
* WORDT WAKKER WORDT WAKKER
* Eigenlijk checken wij voor nu gewoon of een coordinate well binnen 90 en 180 graden past.
*/

fn check(stops: &[Stop]) -> Result<(), GpxError> {
    if stops.is_empty() {
        return Err(GpxError::NoStops);
    }

    for (index, stop) in stops.iter().enumerate() {
        let on_earth = (-90.0..=90.0).contains(&stop.lat) 
            && (-180.0..=180.0).contains(&stop.lon);

        if !on_earth {
            return Err(GpxError::BadCoordinate { 
                stop: index 
            });
        }
    }

    return Ok(());
}

fn push_gpx_stop_waypoints(xml_lines: &mut Vec<String>, stops: &[Stop], base_xml: &str, indent: &str) {
    for stop in stops {
        xml_lines.push(format!(r#"{}<wpt lat="{}" lon="{}">"#, indent, stop.lat, stop.lon));
        xml_lines.push(format!(r#"{}    <name>{}</name>"#, indent, xml(&stop.title)));
        if stop.summary.is_empty() {
            xml_lines.push(format!("{indent}    <desc>{}</desc>", xml(&stop.summary)));
        } else {
            xml_lines.push(format!("{indent}    <desc></desc>"));
        }
        
        xml_lines.push(format!(
            r#"{indent}    <link href="{base_xml}/pins/{}"/>"#,
            stop.pin_id
        ));
        xml_lines.push(format!("{indent}</wpt>"));
    }
}

fn push_gpx_stop_rtept(xml_lines: &mut Vec<String>, stops: &[Stop], base_xml: &str, indent: &str) {
    for stop in stops {
        xml_lines.push(format!(
            r#"{indent}    <rtept lat="{}" lon="{}">"#,
            stop.lat, stop.lon
        ));
        
        xml_lines.push(format!("{indent}        <name>{}</name>", xml(&stop.title)));

        xml_lines.push(format!(
            r#"{indent}        <link href="{base_xml}/pins/{}"/>"#,
            stop.pin_id
        ));

        xml_lines.push(format!("{indent}    </rtept>"));
    }
}

/*
* Hier schkrijven wij een xml bestand voor GPX met daarin alle stops.
* 1) het begint met een XML versie.
* 2) Er wordt een XML object aangepmaakt voor GPX met versie 1.1 en de app titel als auteur.
* 3) ... later verder.
*/
pub fn to_gpx(route: &Route, stops: &[Stop], base_url: &str) -> Result<String, GpxError> {
    check(stops)?;

    let name_xml: String = xml(&route.name);
    let base_xml: String = xml(base_url);

    let mut xml_lines: Vec<String> = Vec::new();

    xml_lines.push(r#"<?xml version="1.0" encoding="UTF-8"?>"#.to_string());

    xml_lines.push(
        r#"<gpx version="1.1" creator="Geschiedenis Achterhoek" xmlns="http://www.topografix.com/GPX/1/1">"#
        .to_string(),
    );

    xml_lines.push("    <metadata>".to_string());
    xml_lines.push(format!("        <name>{name_xml}</name>"));

    if let Some(summary) = &route.summary {
        xml_lines.push(format!("        <desc>{}</desc>", xml(summary)));
    }

    xml_lines.push(format!(r#"        <link href="{base_xml}/routes/{}"/>"#, route.id));
    xml_lines.push("    </metadata>".to_string());

    push_gpx_stop_waypoints(&mut xml_lines, stops, &base_xml, "    ");

    xml_lines.push("    <rte>".to_string());
    xml_lines.push(format!("        <name>{name_xml}</name>"));

    push_gpx_stop_rtept(&mut xml_lines, stops, &base_xml, "        ");

    xml_lines.push("    </rte>".to_string());
    xml_lines.push("</gpx>".to_string());

    return Ok(xml_lines.join("\n") + "\n");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn route() -> Route {
        Route {
            id: 7,
            name: "Langs de Oude IJssel".to_string(),
            summary: Some("Kastelen & molens".to_string()),
        }
    }

    fn stops() -> Vec<Stop> {
        return vec![
            Stop {
                pin_id: 31,
                title: "Huis \"De Kemnade\"".to_string(),
                summary: "Een huis waar de familie De Kemnade heeft gewoont.".to_string(),
                lat: 51.93,
                lon: 6.32,
            },
            Stop {
                pin_id: 32,
                title: "Stuw <1920>".to_string(),
                summary: "De stuw uit 1920".to_string(),
                lat: 52.0,
                lon: 6.5,
            }
        ]
    }

    #[test]
    fn xml_escapes_the_five_reserved_characters() {
        assert_eq!(
            xml(r#"<a href="x">Jan & 'Piet'</a>"#),
            "&lt;a href=&quot;x&quot;&gt;Jan &amp; &apos;Piet&apos;&lt;/a&gt;"
        );
    }

    #[test]
    fn xml_leaves_other_text_alone() {
        assert_eq!(xml("Café 't Hoekje"), "Café &apos;t Hoekje");
        assert_eq!(xml("Bredevoort 1646"), "Bredevoort 1646");
    }

    #[test]
    fn the_whole_document() {
        let expected: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Geschiedenis Achterhoek" xmlns="http://www.topografix.com/GPX/1/1">
    <metadata>
        <name>Langs de Oude IJssel</name>
        <desc>Kastelen &amp; molens</desc>
        <link href="https://example.test/routes/7"/>
    </metadata>
    <wpt lat="51.93" lon="6.32">
        <name>Huis &quot;De Kemnade&quot;</name>
        <desc>Een huis waar de familie De Kemnade heeft gewoont.</desc>
        <link href="https://example.test/pins/31" />
    </wpt>
    <wpt lat="52" lon="6.5">
        <name>Stuw &lt;1920&gt;</name>
        <desc>De stuw uit 1920</desc>
        <link href="https://example.test/pins/32" />
    </wpt>
    <rte>
        <name>Langs de Oude IJssel</name>
        <rtept lat="51.93" lon="6.32">
            <name>Huis &quot;De Kemnade&quot;</name>
            <link href="https://example.test/pins/31"/>
        </rtept>
        <rtept lat="52" lon="6.5">
            <name>Stuw &lt;1920&gt;</name>
            <link href="https://example.test/pins/32"/>
        </rtept>
    </rte>
</gpx>
"#;

        assert_eq!(
            to_gpx(&route(), &stops(), "https://example.test").unwrap(),
        expected
        );
    }

    #[test]
    fn a_whole_number_coordinate_prints_without_a_decimal_point() {
        assert_eq!(format!("{}", 52.0_f64), "52");
        assert_eq!(format!("{:?}", 52.0_f64), "52.0");
    }

    #[test]
    fn a_route_without_summary_has_no_desc_element() {
        let route: Route = Route {
            summary: None,
            ..route()
        };

        let gpx: String = to_gpx(&route, &stops(), "https://example.test").unwrap();

        assert!(!gpx.contains("<desc>"));
    }

    #[test]
    fn a_route_without_stops_is_an_error() {
        assert_eq!(
            to_gpx(&route(), &[], "https://example.test"),
            Err(GpxError::NoStops)
        );
    }

    #[test]
    fn a_coordinate_off_the_earth_is_an_error() {
        let mut stops: Vec<Stop> = stops();

        stops[1].lat = f64::NAN;

        assert_eq!(
            to_gpx(&route(), &stops, "https://example.test"),
            Err(GpxError::BadCoordinate { stop: 1 })
        );
    }

    #[test]
    fn errors_read_as_lower_saxon_sentences() {
        assert_eq!(GpxError::NoStops.to_string(), "Desn tocht hef kats geen route kearl.");

        assert_eq!(
            GpxError::BadCoordinate { stop: 1 }.to_string(),
            "Kearl, stop 2 hef kats geen cooordinaten noffel."
        );
    }

    #[test]
    fn json_null_and_a_missing_key_both_become_none() {
        let with_null: Route =
        serde_json::from_str(r#"{"id": 7, "name": "Route", "summary": null}"#).unwrap();
        let without_key: Route = serde_json::from_str(r#"{"id": 7, "name": "Route"}"#).unwrap();
        assert_eq!(with_null.summary, None);
        assert_eq!(without_key.summary, None);
    }

    #[test]
    fn json_with_a_wrong_type_is_rejected() {
        let result: Result<Stop, _> = serde_json::from_str(
            r#"{"pin_id": 31, "title": "Kasteel", "lat": "noord", "lon": 6.5}"#,
            );

        assert!(result.is_err());
    }
}