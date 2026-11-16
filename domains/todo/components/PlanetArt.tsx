import type { PlanetKind } from '../utils/planetLook';

interface PlanetArtProps {
    id: string;
    kind: PlanetKind;
}

// The drawing behind a todo: a black disc with one of four decorations.
// Pure markup with no hooks, so both server and client components can use it.
export default function PlanetArt({
    id,
    kind,
}: PlanetArtProps): React.JSX.Element {
    const clipId = `planet-clip-${id}`;

    return (
        <svg viewBox="-100 -100 200 200" aria-hidden="true">
            <defs>
                <clipPath id={clipId}>
                    <circle r="64" />
                </clipPath>
            </defs>

            {/* drawn before the disc so the disc hides the part that would cross the text */}
            {kind === 0 && (
                <ellipse
                    rx="93"
                    ry="19"
                    transform="rotate(-18)"
                    fill="none"
                    stroke="#9a9a9a"
                    strokeWidth="1.5"
                />
            )}
            {kind === 3 && (
                <>
                    <circle cx="80" cy="-50" r="7" fill="#bdbdbd" />
                    <circle
                        r="94"
                        fill="none"
                        stroke="#2a2a2a"
                        strokeDasharray="2 7"
                    />
                </>
            )}

            <circle className="rim" r="64.5" fill="#000" strokeWidth="1.2" />

            <g
                clipPath={`url(#${clipId})`}
                fill="none"
                stroke="#242424"
                strokeWidth="1.5"
            >
                {kind === 1 && (
                    <>
                        <circle cx="-34" cy="-30" r="11" />
                        <circle cx="36" cy="34" r="8" />
                        <circle cx="40" cy="-34" r="5" />
                        <circle cx="-38" cy="30" r="6" />
                    </>
                )}
                {kind === 2 && (
                    <path
                        d="M-64 -40 Q0 -30 64 -40 M-64 -12 Q0 0 64 -12 M-64 22 Q0 34 64 22 M-64 46 Q0 54 64 46"
                        strokeWidth="5"
                    />
                )}
            </g>
        </svg>
    );
}
