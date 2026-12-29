import init, { 
    distance_meters, 
    route_length_meters,
    RouteFollower,
    route_gpx,
    thin_path
} from "../../wasm/geo/geo_wasm.js";

export class Geo {
    static #ready = null;

    /*
    *   De vervoerswijzen: links de naam in JavaScript, de database en de API.
    *   core: dezelfde vervoerswijze in de Rust core code (TravelMode).
    *   router: het profiel van de router dat bij deze vervoerswijze hoort.
    *   exportAs: de naam in Google Maps en Apple Kaarten, die kennen geen motor.
    */
    static TRAVEL_MODES = {
        walking: { 
            label: 'Lopen', 
            core: 'Benenwagen', 
            router: 'routed-foot/route/v1/foot', 
            exportAs: 'walking' 
        },
        bicycling: { 
            label: 'Fietsen', 
            core: 'Cycling', 
            router: 'routed-bike/route/v1/bike', 
            exportAs: 'bicycling' 
        },
        motorcycle: { 
            label: 'Motor', 
            core: 'Motorcycle', 
            router: 'routed-car/route/v1/car', 
            exportAs: 'driving' 
        },
        driving: { 
            label: 'Auto', 
            core: 'Car', 
            router: 'routed-car/route/v1/car', 
            exportAs: 'driving' 
        },
    };

    /* De keuzes voor een <select> met vervoerswijzen. */
    static travelModeOptions() {
        return Object.entries(Geo.TRAVEL_MODES)
            .map(([mode, { label }]) => `<option value="${mode}">${label}</option>`)
            .join('');
    }

    /*
    *   Normaal gesproken is de wasm parameter niet nodig.
    *   De wasm module wordt standaard gevoden via import.meta.url.
    *   Deze parameter wordt echter wel gebruikt voor tests.
    */
    static load(wasm) {
        const source = wasm ? { module_or_path: wasm } : undefined;
        return (Geo.#ready ??= init(source).then(() => Geo));
    }

    static follow(stops, mode, arrivedMeters = 40) {
        return new RouteFollower(Geo.#flat(stops), arrivedMeters, Geo.TRAVEL_MODES[mode].core);
    }

    /* Geeft de follower het pad dat naar de stop met deze index leidt. */
    static setPathToNextStop(follower, index, path) {
        follower.setPathToNextStop(index, Geo.#flat(path));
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

    /* Laat de punten weg die minder dan minMeters van het vorige punt liggen. */
    static thinPath(path, minMeters) {
        const flat = thin_path(Geo.#flat(path), minMeters);
        return Array.from({ length: flat.length / 2 }, (_, index) => [flat[2 * index + 1], flat[2 * index]]);
    }

    static toLonLat({ lat, lon }) {
        return [Number(lon), Number(lat)];
    }

    /* Punten zijn objecten met lat en lon, of [lon, lat] zoals in GeoJSON. */
    static #flat (points) {
        return Float64Array.from(
            points.flatMap(point => Array.isArray(point)
                ? [Number(point[1]), Number(point[0])]
                : [Number(point.lat), Number(point.lon)]
            )
        );
    }
}