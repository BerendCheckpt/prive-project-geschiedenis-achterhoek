use crate::{Point, TravelMode, path_remainder, route_length};

#[derive(Debug, Clone)]
pub struct RouteFollower {
    stops: Vec<Point>,
    paths: Vec<Vec<Point>>, // Paden die naar de stops toe leiden.
    travel_mode: TravelMode,
    next: usize,
    arrived_meters: f64,
}

impl RouteFollower {
    // Zolang er geen pad bekend is, is elk stuk een rechte lijn vanaf de vorige stop.
    pub fn new(stops: Vec<Point>, arrived_meters: f64, travel_mode: TravelMode) -> Self {
        let paths: Vec<Vec<Point>> = (0..stops.len())
            .map(|index: usize| stops[index.saturating_sub(1)..=index].to_vec())
            .collect();

        Self {
            stops,
            paths,
            travel_mode,
            next: 0,
            arrived_meters
        }
    }

    pub fn travel_mode(&self) -> TravelMode {
        return self.travel_mode;
    }

    /*
     * Is de gebruiker nog niet bij de eerste stop?
     * Dan begint de route op de positie van de gebruiker, met de eerste stop als volgende stop.
     * Het antwoord is true als dat zo is, want dan is er nog een pad naar de eerste stop nodig.
     */
    pub fn start(&mut self, position: Point) -> bool {
        let Some(first) = self.stops.first().copied() else {
            return false;
        };

        if position.distance_to(&first) < self.arrived_meters {
            return false;
        }

        self.paths[0] = vec![position, first];

        return true;
    }

    // Zet het pad dat naar de stop van de volgende index toe leid.
    pub fn set_path_to_next_index(&mut self, index: usize, path: Vec<Point>) {
        if index < self.paths.len() && !path.is_empty() {
            self.paths[index] = path;
        }
    }

    // De afstand over het pad tot een stop. Een stop die al geweest is heeft geen afstand meer.
    pub fn distance_to(&self, index: usize, position: Point) -> Option<f64> {
        if index < self.next || index >= self.stops.len() {
            return None;
        }

        let later_trace_parts: f64 = self.paths[self.next + 1..=index]
            .iter()
            .map(|trace_part: &Vec<Point>| route_length(trace_part))
            .sum();

        return Some(path_remainder(&self.paths[self.next], position) + later_trace_parts);
    }

    pub fn next_stop(&self) -> Option<Point> {
        return self.stops.get(self.next).copied();
    }

    pub fn next_stop_index(&self) -> usize {
        return self.next;
    }

    pub fn update(&mut self, position: Point) -> usize {
        while self.next + 1 < self.stops.len()
            && (position.distance_to(&self.stops[self.next])) < self.arrived_meters
        {
            self.next += 1;
        }

        return self.next;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn route_follower() -> RouteFollower {
        let stops: Vec<Point> = vec![
            Point::new(52.000, 6.0),
            Point::new(52.001, 6.0),
            Point::new(52.002, 6.0),
        ];

        /*  Tests worden gevoerd op basis van een 40 meter afstand.
        *   Willekeurig getal puur voor het testen.
        *   De daadwerkelijke waarde die wij gebruiken kan anders zijn.
        *   Maar dat boeit vrij weinig voor tests, want dit gaat puur om code.
        */
        return RouteFollower::new(stops, 40.0, TravelMode::Benenwagen);
    }

    #[test]
    fn follower_starts_at_first_stop() {
        let follower: RouteFollower = route_follower();

        assert_eq!(follower.next_stop_index(), 0);
    }

    #[test]
    fn follower_does_not_move_when_stop_is_not_in_range() {
        let mut follower: RouteFollower = route_follower();

        assert_eq!(follower.update(Point::new(51.990, 6.0)), 0);
    }

    #[test]
    fn follower_advances_when_a_stop_is_reached() {
        let mut follower: RouteFollower = route_follower();

        assert_eq!(follower.update(Point::new(52.0001, 6.0)), 1);
    }

    #[test]
    fn follower_remembers_location_between_updates() {
        let mut follower: RouteFollower = route_follower();

        follower.update(Point::new(52.0001, 6.0));

        assert_eq!(follower.update(Point::new(51.990, 6.0)), 1);
    }

    #[test]
    fn follower_skips_stops_that_are_within_arrived_meters_range() {
        let stops: Vec<Point> = vec![
            Point::new(52.0000, 6.0),
            Point::new(52.0001, 6.0),
            Point::new(52.0100, 6.0),
        ];

        let mut follower: RouteFollower = 
            RouteFollower::new(stops, 40.0, TravelMode::Benenwagen);

        assert_eq!(follower.update(Point::new(52.0000, 6.0)), 2);
    }

    #[test]
    fn follower_never_passes_beyond_last_stop() {
        let mut follower: RouteFollower = route_follower();

        for lat in [52.000, 52.001, 52.002, 5.002] {
            follower.update(Point::new(lat, 6.0));
        }

        assert_eq!(follower.next_stop_index(), 2);
        assert_eq!(follower.next_stop(), Some(Point::new(52.002, 6.0)));
    }

    #[test]
    fn follower_does_not_panic_on_empty_route() {
        let mut follower: RouteFollower = 
            RouteFollower::new(Vec::new(), 40.0, TravelMode::Benenwagen);

        assert_eq!(follower.update(Point::new(52.0, 6.0)), 0);
        assert_eq!(follower.next_stop(), None);
        assert!(!follower.start(Point::new(52.0, 6.0)));
        assert_eq!(follower.distance_to(0, Point::new(52.0, 6.0)), None);
    }

    fn assert_close(actual: Option<f64>, expected: f64) {
        let actual: f64 = actual.expect("a stop ahead has a distance");
        assert!((actual - expected).abs() < 0.5, "expected {expected}, got {actual}");
    }

    #[test]
    fn a_start_far_from_the_first_stop_begins_at_the_user() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(51.990, 6.0);

        assert!(follower.start(position));
        assert_eq!(follower.update(position), 0);
        assert_close(follower.distance_to(0, position), position.distance_to(&Point::new(52.000, 6.0)));
    }

    #[test]
    fn a_start_at_the_first_stop_requires_no_path() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(52.0001, 6.0);

        assert!(!follower.start(position));
        assert_eq!(follower.update(position), 1);
    }

    #[test]
    fn distance_calculates_the_path_instead_of_a_straight_line() {
        let mut follower: RouteFollower = route_follower();
        let start: Point = Point::new(52.000, 6.0);
        let detour: Vec<Point> = vec![start, Point::new(52.000, 6.01), Point::new(52.001, 6.01), Point::new(52.001, 6.0)];
        let expected: f64 = route_length(&detour);

        follower.update(start);
        follower.set_path_to_next_index(1, detour);

        assert_close(follower.distance_to(1, start), expected);
        assert!(expected > 10.0 * start.distance_to(&Point::new(52.001, 6.0)));
    }

    #[test]
    fn distance_to_a_later_stop_adds_the_path_distnace_in_between() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(51.999, 6.0);
        let last_trace_part: Vec<Point> = vec![Point::new(52.001, 6.0), Point::new(52.001, 6.01), Point::new(52.002, 6.0)];
        let expected: f64 = position.distance_to(&Point::new(52.001, 6.0)) + route_length(&last_trace_part);

        follower.start(position);
        follower.set_path_to_next_index(2, last_trace_part);

        assert_close(follower.distance_to(2, position), expected);
    }

    #[test]
    fn a_straight_line_is_calculated_as_default_when_not_path_is_provided() {
        let follower: RouteFollower = route_follower();
        let position: Point = Point::new(51.999, 6.0);

        assert_close(follower.distance_to(2, position), position.distance_to(&Point::new(52.002, 6.0)));
    }

    #[test]
    fn distance_to_a_passed_stope_results_in_none() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(52.000, 6.0);

        follower.update(position);

        assert_eq!(follower.distance_to(0, position), None);
        assert_eq!(follower.distance_to(3, position), None);
    }

    #[test]
    fn a_path_for_an_unknown_stop_or_without_points_is_ignored() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(51.999, 6.0);
        let before: Option<f64> = follower.distance_to(2, position);

        follower.set_path_to_next_index(3, vec![position]);
        follower.set_path_to_next_index(1, Vec::new());

        assert_eq!(follower.distance_to(2, position), before);
    }
}