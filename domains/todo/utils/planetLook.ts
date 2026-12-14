export type PlanetKind = 0 | 1 | 2 | 3; // ringed, cratered, striped, with a moon

export interface PlanetLook {
    kind: PlanetKind;
    diameter: number;
}

// Open planets and the detail page share this size (see `.pl.open` in void.css).
export const OPEN_DIAMETER = 340;
export const BOX_RATIO = 1.55; // the element is larger than the planet so rings fit

// Derives a stable look from the todo id, so a planet keeps the same shape and
// size on every render and on both server and client (no Math.random in render).
export function planetLook(id: string): PlanetLook {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    }
    return {
        kind: (hash % 4) as PlanetKind,
        diameter: 108 + ((hash >>> 3) % 23),
    };
}

// Older todos were saved as editor HTML; planets show plain text.
export function toPlainText(html: string): string {
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
