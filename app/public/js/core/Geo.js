import init, { 
    distance_meters, 
    route_length_meters,
    RouteFollower,
    route_gpx,
} from "../../wasm/geo/geo_wasm.js";

export class Geo {
    static #ready = null;

    /*
    *   Normaal gesproken is de wasm parameter niet nodig.
    *   De wasm module wordt standaard gevoden via import.meta.url.
    *   Deze parameter wordt echter wel gebruikt voor tests.
    */
    static load(wasm) {
        const source = wasm ? { module_or_path: wasm } : undefined;
        return (Geo.#ready ??= init(source).then(() => Geo));
    }

    static follow(stops, arrivedMeters = 40) {
        return new RouteFollower(Geo.#flat(stops), arrivedMeters);
    }

    static gpx(route, stops, baseUrl) {
        return route_gpx(route, stops, baseUrl);
    }

    static distance (a, b) {
        return distance_meters(Number(a.lat), 
            Number(a.lon), 
            Number(b.lat), 
            Number(b.lon));
    }

    static routeLength (stops) {
        return route_length_meters(Geo.#flat(stops));
    }

    static #flat (stops) {
        return Float64Array.from(
            stops.flatMap(stop => 
                [Number(stop.lat), Number(stop.lon)]
            )
        );
    }
}