use crate::{Point, TravelMode, remaining_along, route_length};

#[derive(Debug, Clone)]
pub struct RouteFollower {
    stops: Vec<Point>,
    legs: Vec<Vec<Point>>, // legs[i] is het pad dat naar stops[i] leidt.
    travel_mode: TravelMode, // Staat vast zolang de route gevolgd wordt, daarom is er geen setter.
    next: usize,
    arrived_meters: f64, // Deze waarde bepaald hoe dichtbij iemand bij een pin moet zijn om erop te kliken.
}

impl RouteFollower {
    // Zolang er geen pad bekend is, is elk stuk een rechte lijn vanaf de vorige stop.
    pub fn new(stops: Vec<Point>, arrived_meters: f64, travel_mode: TravelMode) -> Self {
        let legs: Vec<Vec<Point>> = (0..stops.len())
            .map(|index: usize| stops[index.saturating_sub(1)..=index].to_vec())
            .collect();

        Self {
            stops,
            legs,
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

        self.legs[0] = vec![position, first];

        return true;
    }

    // Het pad dat naar de stop met deze index leidt, bijvoorbeeld van de router.
    pub fn set_leg(&mut self, index: usize, path: Vec<Point>) {
        if index < self.legs.len() && !path.is_empty() {
            self.legs[index] = path;
        }
    }

    // De afstand over het pad tot een stop. Een stop die al geweest is heeft geen afstand meer.
    pub fn distance_to(&self, index: usize, position: Point) -> Option<f64> {
        if index < self.next || index >= self.stops.len() {
            return None;
        }

        let later_legs: f64 = self.legs[self.next + 1..=index]
            .iter()
            .map(|leg: &Vec<Point>| route_length(leg))
            .sum();

        return Some(remaining_along(&self.legs[self.next], position) + later_legs);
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
    fn a_start_at_the_first_stop_needs_no_path_to_it() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(52.0001, 6.0);

        assert!(!follower.start(position));
        assert_eq!(follower.update(position), 1);
    }

    #[test]
    fn distance_follows_the_path_instead_of_a_straight_line() {
        let mut follower: RouteFollower = route_follower();
        let start: Point = Point::new(52.000, 6.0);
        let detour: Vec<Point> = vec![start, Point::new(52.000, 6.01), Point::new(52.001, 6.01), Point::new(52.001, 6.0)];
        let expected: f64 = route_length(&detour);

        follower.update(start);
        follower.set_leg(1, detour);

        assert_close(follower.distance_to(1, start), expected);
        assert!(expected > 10.0 * start.distance_to(&Point::new(52.001, 6.0)));
    }

    #[test]
    fn distance_to_a_later_stop_adds_the_legs_in_between() {
        let mut follower: RouteFollower = route_follower();
        let position: Point = Point::new(51.999, 6.0);
        let last_leg: Vec<Point> = vec![Point::new(52.001, 6.0), Point::new(52.001, 6.01), Point::new(52.002, 6.0)];
        let expected: f64 = position.distance_to(&Point::new(52.001, 6.0)) + route_length(&last_leg);

        follower.start(position);
        follower.set_leg(2, last_leg);

        assert_close(follower.distance_to(2, position), expected);
    }

    #[test]
    fn without_a_path_the_distance_is_a_straight_line() {
        let follower: RouteFollower = route_follower();
        let position: Point = Point::new(51.999, 6.0);

        assert_close(follower.distance_to(2, position), position.distance_to(&Point::new(52.002, 6.0)));
    }

    #[test]
    fn a_passed_stop_has_no_distance() {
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

        follower.set_leg(3, vec![position]);
        follower.set_leg(1, Vec::new());

        assert_eq!(follower.distance_to(2, position), before);
    }
}