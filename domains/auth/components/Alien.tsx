'use client';

import { prefersReducedMotion } from '@/shared/lib/voidFx';
import { useVoidStore } from '@/shared/store/useVoidStore';
import { useEffect, useRef, useState } from 'react';
import SignOutButton from './SignOutButton';

interface AlienProps {
    // null when nobody is signed in
    userName: string | null;
}

// A small alien that walks along the bottom of the void.
// Signed in: clicking it opens the account panel (log out).
// Signed out: clicking it opens the sign in / register panel on the auth pages.
export default function Alien({ userName }: AlienProps): React.JSX.Element {
    const [accountOpen, setAccountOpen] = useState(false);
    const authOpen = useVoidStore((state) => state.authOpen);
    const setAuthOpen = useVoidStore((state) => state.setAuthOpen);

    const alienRef = useRef<HTMLButtonElement>(null);
    const bubbleRef = useRef<HTMLDivElement>(null);
    const hoveredRef = useRef(false);
    const pausedRef = useRef(false);

    // The animation loop reads this ref instead of state, so it never has to restart.
    useEffect(() => {
        pausedRef.current = accountOpen || authOpen;
    }, [accountOpen, authOpen]);

    useEffect(() => {
        const alien = alienRef.current;
        const bubble = bubbleRef.current;
        if (!alien || !bubble) return;

        const leg1 = alien.querySelector<SVGLineElement>('[data-part="leg1"]');
        const leg2 = alien.querySelector<SVGLineElement>('[data-part="leg2"]');
        const arm1 = alien.querySelector<SVGLineElement>('[data-part="arm1"]');
        const arm2 = alien.querySelector<SVGLineElement>('[data-part="arm2"]');
        const still = prefersReducedMotion();

        let x = 120;
        let direction = 1;
        let restUntil = 0;
        let raf = 0;

        const frame = (t: number) => {
            const W = window.innerWidth;
            const hovered = hoveredRef.current;
            const walking =
                !still && !hovered && !pausedRef.current && t > restUntil;

            if (walking) {
                x += direction * 0.6;
                if (x > W - 60) direction = -1;
                else if (x < 12) direction = 1;
                if (Math.random() < 0.003) restUntil = t + 1400;
            }
            x = Math.min(x, Math.max(12, W - 60));

            const swing = walking ? Math.sin(t / 110) : 0;
            const hop = walking ? Math.abs(swing) * 2.5 : 0;
            alien.style.transform = `translate(${x.toFixed(1)}px,${(-hop).toFixed(1)}px) scaleX(${direction})`;
            leg1?.setAttribute('x2', String(18.5 + swing * 4));
            leg2?.setAttribute('x2', String(25.5 - swing * 4));
            arm1?.setAttribute('y2', String(38 - (hovered ? 8 : swing * 2)));
            arm2?.setAttribute('y2', String(38 + swing * 2));

            const bubbleX = Math.max(6, Math.min(W - 130, x - 20));
            bubble.style.transform = `translate(${bubbleX.toFixed(1)}px,${(-hop).toFixed(1)}px)`;

            raf = requestAnimationFrame(frame);
        };

        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, []);

    // Close the account panel with Escape.
    useEffect(() => {
        if (!accountOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setAccountOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [accountOpen]);

    const onClick = () => {
        if (userName) setAccountOpen(true);
        else setAuthOpen(true);
    };

    return (
        <>
            <div ref={bubbleRef} className="void-bubble">
                {userName ? `hi, ${userName}` : 'psst. sign in?'}
            </div>
            <button
                ref={alienRef}
                type="button"
                className="void-alien"
                aria-label={userName ? 'Open account panel' : 'Open sign in'}
                onClick={onClick}
                onPointerEnter={() => (hoveredRef.current = true)}
                onPointerLeave={() => (hoveredRef.current = false)}
            >
                <svg width="44" height="52" viewBox="0 0 44 52" aria-hidden="true">
                    <line x1="22" y1="9" x2="22" y2="3" stroke="#fff" strokeWidth="1.5" />
                    <circle cx="22" cy="3" r="2.2" fill="#fff" />
                    <ellipse cx="22" cy="20" rx="15" ry="12" fill="#fff" />
                    <ellipse cx="15.5" cy="20" rx="3.6" ry="5.2" fill="#000" />
                    <ellipse cx="28.5" cy="20" rx="3.6" ry="5.2" fill="#000" />
                    <circle cx="16.6" cy="18" r="1.1" fill="#fff" />
                    <circle cx="29.6" cy="18" r="1.1" fill="#fff" />
                    <path
                        d="M19 27 Q22 29.5 25 27"
                        stroke="#000"
                        strokeWidth="1.2"
                        fill="none"
                        strokeLinecap="round"
                    />
                    <rect x="14.5" y="31" width="15" height="11" rx="5" fill="#bdbdbd" />
                    <line data-part="arm1" x1="14.5" y1="35" x2="9" y2="38" stroke="#bdbdbd" strokeWidth="2.4" strokeLinecap="round" />
                    <line data-part="arm2" x1="29.5" y1="35" x2="35" y2="38" stroke="#bdbdbd" strokeWidth="2.4" strokeLinecap="round" />
                    <line data-part="leg1" x1="18.5" y1="42" x2="18.5" y2="50" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                    <line data-part="leg2" x1="25.5" y1="42" x2="25.5" y2="50" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
            </button>

            {accountOpen && userName && (
                <div
                    className="void-veil center"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setAccountOpen(false);
                    }}
                >
                    <div className="au" role="dialog" aria-modal="true" aria-label="Account">
                        <div className="k">* crew member</div>
                        <div className="hd">Hi, {userName}</div>
                        <SignOutButton />
                        <div className="ft">
                            <button type="button" onClick={() => setAccountOpen(false)}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
