/* tslint:disable */
/* eslint-disable */

export class RouteFollower {
    free(): void;
    [Symbol.dispose](): void;
    constructor(coords: Float64Array | number[], arrived_meters: number);
    update(lat: number, lon: number): number;
    readonly nextStopIndex: number;
}

export function distance_meters(lat1: number, lon1: number, lat2: number, lon2: number): number;

export function route_length_meters(coords: Float64Array | number[]): number;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_routefollower_free: (a: number, b: number) => void;
    readonly distance_meters: (a: number, b: number, c: number, d: number) => number;
    readonly route_length_meters: (a: number, b: number) => number;
    readonly routefollower_new: (a: number, b: number, c: number) => number;
    readonly routefollower_nextStopIndex: (a: number) => number;
    readonly routefollower_update: (a: number, b: number, c: number) => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
