// Tiny event bus so any component can ask the star canvas for a "poof" of particles.
type BurstListener = (x: number, y: number) => void;

const listeners = new Set<BurstListener>();

export function emitBurst(x: number, y: number): void {
    listeners.forEach((listener) => listener(x, y));
}

// Returns an unsubscribe function, meant to be used as a useEffect cleanup.
export function onBurst(listener: BurstListener): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function prefersReducedMotion(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}
