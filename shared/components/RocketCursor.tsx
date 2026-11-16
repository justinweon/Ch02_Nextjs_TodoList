'use client';

import { useEffect, useRef } from 'react';

// Replaces the mouse pointer with a small rocket that turns toward its heading.
// Touch devices never fire a "mouse" pointermove, so the rocket stays hidden there.
export default function RocketCursor(): React.JSX.Element {
    const rocketRef = useRef<SVGSVGElement>(null);
    const flameRef = useRef<SVGPathElement>(null);

    useEffect(() => {
        const rocket = rocketRef.current;
        const flame = flameRef.current;
        if (!rocket || !flame) return;

        let px = 0;
        let py = 0;
        let rx = 0;
        let ry = 0;
        let angle = -Math.PI / 2;
        let raf = 0;

        const onMove = (e: PointerEvent) => {
            px = e.clientX;
            py = e.clientY;
            if (e.pointerType === 'mouse' && !rocket.classList.contains('on')) {
                rx = px;
                ry = py;
                rocket.classList.add('on');
            }
        };

        const frame = (t: number) => {
            const dx = px - rx;
            const dy = py - ry;
            const speed = Math.hypot(dx, dy);
            if (speed > 1.5) {
                let delta = Math.atan2(dy, dx) - angle;
                delta = Math.atan2(Math.sin(delta), Math.cos(delta));
                angle += delta * 0.2;
            }
            rx += dx * 0.35;
            ry += dy * 0.35;
            const deg = (angle * 180) / Math.PI + 90;
            rocket.style.transform = `translate(${(rx - 13).toFixed(1)}px,${(ry - 17).toFixed(1)}px) rotate(${deg.toFixed(1)}deg)`;
            const flameLength = 15 + Math.min(speed, 14) + Math.sin(t / 60) * 2;
            flame.setAttribute('d', `M-4 9 Q0 ${flameLength.toFixed(1)} 4 9z`);
            raf = requestAnimationFrame(frame);
        };

        window.addEventListener('pointermove', onMove);
        raf = requestAnimationFrame(frame);

        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('pointermove', onMove);
        };
    }, []);

    return (
        <svg
            ref={rocketRef}
            className="void-rocket"
            width="26"
            height="34"
            viewBox="-13 -17 26 34"
            aria-hidden="true"
        >
            <path ref={flameRef} d="M-4 9 Q0 20 4 9z" fill="#9a9a9a" />
            <path
                d="M0 -16 C7 -8 7 2 5 9 H-5 C-7 2 -7 -8 0 -16z"
                fill="#fff"
            />
            <path
                d="M-5 3 L-11 11 L-5 9z M5 3 L11 11 L5 9z"
                fill="#bdbdbd"
            />
            <circle cx="0" cy="-4" r="2.6" fill="#000" />
        </svg>
    );
}
