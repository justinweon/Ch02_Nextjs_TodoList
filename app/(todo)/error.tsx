'use client';

// Error boundary for this route group. The void shell (stars, alien) stays; only the page is replaced.
export default function TodoError({
    reset,
}: {
    error: Error;
    reset: () => void;
}): React.JSX.Element {
    return (
        <div className="void-page">
            <section className="void-card" role="alert">
                <p className="void-link">* signal lost</p>
                <h1>Could not load your todos</h1>
                <button type="button" className="void-pill" onClick={reset}>
                    Try again
                </button>
            </section>
        </div>
    );
}
