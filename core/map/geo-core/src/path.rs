use crate::Point;

/*
 * Hoeveel meter is het nog tot het einde van het pad?
 * Wij zoeken het punt op het pad dat het dichtst bij de positie ligt.
 * Het antwoord is de afstand naar dat punt, plus wat er daarna nog van het pad over is.
 */
pub fn remaining_along(path: &[Point], position: Point) -> f64 {
    let Some(end) = path.last() else {
        return 0.0;
    };

    let mut closest: f64 = position.distance_to(end);
    let mut remaining: f64 = closest;
    let mut after: f64 = 0.0; // De lengte van het pad na het lijnstuk waar wij nu naar kijken.

    // Van achter naar voren: bij een gelijke afstand telt het vroegste stuk van het pad.
    for pair in path.windows(2).rev() {
        let nearest: Point = nearest_on_segment(position, pair[0], pair[1]);
        let away: f64 = position.distance_to(&nearest);

        if away <= closest {
            closest = away;
            remaining = away + nearest.distance_to(&pair[1]) + after;
        }

        after += pair[0].distance_to(&pair[1]);
    }

    return remaining;
}

/*
 * Het punt op het lijnstuk dat het dichtst bij de positie ligt.
 * Een lijnstuk is hooguit een paar kilometer lang, dus rekenen wij alsof de aarde daar plat is.
 */
fn nearest_on_segment(position: Point, from: Point, to: Point) -> Point {
    let lon_scale: f64 = from.lat.to_radians().cos();
    let (d_lat, d_lon) = (to.lat - from.lat, to.lon - from.lon);

    let length_squared: f64 = d_lat.powi(2) + (d_lon * lon_scale).powi(2);

    if length_squared == 0.0 {
        return from;
    }

    let along: f64 = (position.lat - from.lat) * d_lat
        + (position.lon - from.lon) * d_lon * lon_scale.powi(2);
    let part: f64 = (along / length_squared).clamp(0.0, 1.0);

    return Point::new(from.lat + part * d_lat, from.lon + part * d_lon);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::route_length;

    // Een hoek: eerst naar het noorden, daarna naar het oosten.
    const CORNER: [Point; 3] = [
        Point { lat: 52.000, lon: 6.000 },
        Point { lat: 52.010, lon: 6.000 },
        Point { lat: 52.010, lon: 6.010 },
    ];

    fn assert_close(actual: f64, expected: f64) {
        assert!((actual - expected).abs() < 0.5, "expected {expected}, got {actual}");
    }

    #[test]
    fn at_the_start_the_whole_path_remains() {
        assert_close(remaining_along(&CORNER, CORNER[0]), route_length(&CORNER));
    }

    #[test]
    fn at_the_end_nothing_remains() {
        assert_close(remaining_along(&CORNER, CORNER[2]), 0.0);
    }

    #[test]
    fn halfway_a_segment_the_rest_of_the_path_remains() {
        let halfway: Point = Point::new(52.005, 6.000);
        let expected: f64 = halfway.distance_to(&CORNER[1]) + CORNER[1].distance_to(&CORNER[2]);

        assert_close(remaining_along(&CORNER, halfway), expected);
    }

    #[test]
    fn beside_the_path_the_way_back_to_it_counts() {
        let on_path: Point = Point::new(52.005, 6.000);
        let beside: Point = Point::new(52.005, 5.999);
        let expected: f64 = beside.distance_to(&on_path) + remaining_along(&CORNER, on_path);

        assert_close(remaining_along(&CORNER, beside), expected);
    }

    #[test]
    fn a_path_of_one_point_is_a_straight_line() {
        let position: Point = Point::new(52.005, 6.000);

        assert_eq!(remaining_along(&CORNER[..1], position), position.distance_to(&CORNER[0]));
    }

    #[test]
    fn an_empty_path_has_nothing_left() {
        assert_eq!(remaining_along(&[], CORNER[0]), 0.0);
    }

    #[test]
    fn a_repeated_point_does_not_break_the_calculation() {
        let path: [Point; 3] = [CORNER[0], CORNER[0], CORNER[1]];

        assert_close(remaining_along(&path, CORNER[0]), CORNER[0].distance_to(&CORNER[1]));
    }
}
