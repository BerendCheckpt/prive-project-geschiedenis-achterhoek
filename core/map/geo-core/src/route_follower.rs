use crate::Point;

#[derive(Debug, Clone)]
pub struct RouteFollower {
    stops: Vec<Point>,
    next: usize,
    arrived_meters: f64, // Deze waarde bepaald hoe dichtbij iemand bij een pin moet zijn om erop te kliken.
}

impl RouteFollower {
    pub fn new(stops: Vec<Point>, arrived_meters: f64) -> Self {
        Self {
            stops,
            next: 0,
            arrived_meters
        }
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
        return RouteFollower::new(stops, 40.0);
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
            RouteFollower::new(stops, 40.0);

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
            RouteFollower::new(Vec::new(), 40.0);

        assert_eq!(follower.update(Point::new(52.0, 6.0)), 0);
        assert_eq!(follower.next_stop(), None);
    }


}