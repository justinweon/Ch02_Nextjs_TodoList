'use client';

import { onBurst, prefersReducedMotion } from '@/shared/lib/voidFx';
import { useEffect, useRef } from 'react';

interface Star {
    x: number;
    y: number;
    vx: number;
    vy: number;
    ox: number;
    oy: number;
    r: number;
    phase: number;
    sparkle: boolean;
}

interface Puff {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    r: number;
    sparkle: boolean;
}

const AVOID_RADIUS = 58; // how close the cursor gets before a star nudges aside
const STAR_GAP = 64; // minimum distance between stars, keeps the sky sparse

// Background canvas: sparse drifting stars, a small moon, and "poof" particles.
// Everything is drawn imperatively inside one effect so React never re-renders per frame.
export default function StarField(): React.JSX.Element {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const g = canvas?.getContext('2d');
        if (!canvas || !g) return;

        const still = prefersReducedMotion();
        let W = 0;
        let H = 0;
        let stars: Star[] = [];
        let puffs: Puff[] = [];
        let px = -999;
        let py = -999;
        let raf = 0;

        const size = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            W = window.innerWidth;
            H = window.innerHeight;
            canvas.width = W * dpr;
            canvas.height = H * dpr;
            g.setTransform(dpr, 0, 0, dpr, 0, 0);

            stars = [];
            const wanted = Math.round((W * H) / 8500);
            for (let tries = 0; stars.length < wanted && tries < 6000; tries++) {
                const x = Math.random() * W;
                const y = Math.random() * H;
                if (stars.some((s) => Math.hypot(s.x - x, s.y - y) < STAR_GAP)) {
                    continue;
                }
                const angle = Math.random() * Math.PI * 2;
                const speed = still ? 0 : 0.04 + Math.random() * 0.05;
                stars.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    ox: 0,
                    oy: 0,
                    r: 1.6 + Math.random() * 3.4,
                    phase: Math.random() * Math.PI * 2,
                    sparkle: Math.random() > 0.3,
                });
            }
        };

        const sparkle = (x: number, y: number, r: number) => {
            g.beginPath();
            g.moveTo(x, y - r);
            g.quadraticCurveTo(x, y, x + r, y);
            g.quadraticCurveTo(x, y, x, y + r);
            g.quadraticCurveTo(x, y, x - r, y);
            g.quadraticCurveTo(x, y, x, y - r);
            g.fill();
        };

        const frame = (t: number) => {
            g.clearRect(0, 0, W, H);

            // crescent moon
            const mx = W - 90;
            const my = H - 120;
            g.fillStyle = '#bdbdbd';
            g.beginPath();
            g.arc(mx, my, 17, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = '#000';
            g.beginPath();
            g.arc(mx + 8, my - 6, 15, 0, Math.PI * 2);
            g.fill();

            for (const s of stars) {
                s.x = (s.x + s.vx + W) % W;
                s.y = (s.y + s.vy + H) % H;
                const dx = s.x - px;
                const dy = s.y - py;
                const dist = Math.hypot(dx, dy) || 1;
                let tx = 0;
                let ty = 0;
                if (dist < AVOID_RADIUS) {
                    const push = (((AVOID_RADIUS - dist) / AVOID_RADIUS) * 14) / dist;
                    tx = dx * push;
                    ty = dy * push;
                }
                s.ox += (tx - s.ox) * 0.05;
                s.oy += (ty - s.oy) * 0.05;
                const alpha = 0.45 + 0.4 * Math.sin(t / 1400 + s.phase);
                g.fillStyle = `rgba(255,255,255,${alpha})`;
                if (s.sparkle) {
                    sparkle(s.x + s.ox, s.y + s.oy, s.r);
                } else {
                    g.beginPath();
                    g.arc(s.x + s.ox, s.y + s.oy, s.r * 0.35, 0, Math.PI * 2);
                    g.fill();
                }
            }

            puffs = puffs.filter((p) => p.life > 0);
            for (const p of puffs) {
                p.x += p.vx;
                p.y += p.vy;
                p.vx *= 0.95;
                p.vy *= 0.95;
                p.life -= 0.022;
                const life = Math.max(p.life, 0);
                if (p.sparkle) {
                    g.fillStyle = `rgba(255,255,255,${life})`;
                    sparkle(p.x, p.y, p.r * 1.4);
                } else {
                    g.fillStyle = `rgba(210,210,210,${life * 0.5})`;
                    g.beginPath();
                    g.arc(p.x, p.y, p.r * (2 - life), 0, Math.PI * 2);
                    g.fill();
                }
            }

            raf = requestAnimationFrame(frame);
        };

        const onMove = (e: PointerEvent) => {
            px = e.clientX;
            py = e.clientY;
        };

        const offBurst = onBurst((x, y) => {
            if (still) return;
            for (let i = 0; i < 28; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 0.8 + Math.random() * 3;
                puffs.push({
                    x,
                    y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    life: 1,
                    r: 2 + Math.random() * 5,
                    sparkle: i % 3 === 0,
                });
            }
        });

        size();
        raf = requestAnimationFrame(frame);
        window.addEventListener('resize', size);
        window.addEventListener('pointermove', onMove);

        // Cleanup: stop the loop and remove every listener this effect added.
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', size);
            window.removeEventListener('pointermove', onMove);
            offBurst();
        };
    }, []);

    return <canvas ref={canvasRef} className="void-sky" aria-hidden="true" />;
}
