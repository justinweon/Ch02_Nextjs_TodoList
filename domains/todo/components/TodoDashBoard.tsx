'use client';

import { emitBurst, prefersReducedMotion } from '@/shared/lib/voidFx';
import {
    useCallback,
    useEffect,
    useMemo,
    useOptimistic,
    useRef,
    useState,
    useTransition,
} from 'react';
import { changeTodoStatus } from '../actions/todo.actions';
import { VOID_TABS, type VoidTab } from '../constants/todo.constants';
import { usePinStore } from '../store/usePinStore';
import type { Todo, TodoStatus } from '../types/todo.types';
import { BOX_RATIO, OPEN_DIAMETER, planetLook } from '../utils/planetLook';
import TodoForm from './TodoForm';
import TodoPlanet from './TodoPlanet';

interface TodoDashBoardProps {
    initialItems: Todo[];
    initialTab: VoidTab;
}

interface OptimisticUpdateType {
    id: string;
    nextStatus: TodoStatus;
}

// Where a planet is and how it moves. Kept in a ref, not in state:
// it changes 60 times a second and must not trigger React renders.
interface Body {
    x: number;
    y: number;
    vx: number;
    vy: number;
    cruise: number; // normal drifting speed
    phase: number; // offsets the bobbing so planets don't move in sync
    hold: boolean; // hovered or focused: stay put
    mode: 'drift' | 'target' | 'open';
    tx: number;
    ty: number;
    rot: number;
    dia: number;
    box: number;
}

const GATHER_MS = 2000;
const CELL = 168; // spacing between gathered planets
const TOP_SAFE = 44; // keep planets clear of the tabs
const BOTTOM_SAFE = 108; // ...and of the alien and the command line

const openDiameter = () => Math.min(OPEN_DIAMETER, window.innerWidth - 28);

// Resize a body around its own center (used when a planet opens or closes).
function resize(body: Body, dia: number): void {
    const cx = body.x + body.box / 2;
    const cy = body.y + body.box / 2;
    body.dia = dia;
    body.box = Math.round(dia * BOX_RATIO);
    body.x = cx - body.box / 2;
    body.y = cy - body.box / 2;
}

export default function TodoDashBoard({
    initialItems,
    initialTab,
}: TodoDashBoardProps): React.JSX.Element {
    const [tab, setTab] = useState<VoidTab>(initialTab);
    const [menuOpen, setMenuOpen] = useState(false);
    const [openId, setOpenId] = useState<string | null>(null);
    // Done planets are hidden, except while the Done tab is summoning them.
    const [showDone, setShowDone] = useState(initialTab === 'DONE');
    const [note, setNote] = useState('');
    const [isPending, startTransition] = useTransition();

    // The server props are the single source of truth; this only layers
    // the not-yet-confirmed status on top while a request is in flight.
    const [optimisticItems, setOptimisticItems] = useOptimistic(
        initialItems,
        (currentItems, { id, nextStatus }: OptimisticUpdateType) =>
            currentItems.map((item) =>
                item.id === id ? { ...item, status: nextStatus } : item,
            ),
    );

    const pinned = usePinStore((state) => state.items);
    const likeReady = usePinStore((state) => state._hasHydrated);
    const addPin = usePinStore((state) => state.add);
    const removePin = usePinStore((state) => state.remove);
    const likedIds = useMemo(
        () => new Set(likeReady ? pinned.map((item) => item.id) : []),
        [pinned, likeReady],
    );

    const bodiesRef = useRef(new Map<string, Body>());
    const elementsRef = useRef(new Map<string, HTMLElement>());
    const itemsRef = useRef(optimisticItems);
    const seededRef = useRef(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const matches = useCallback(
        (item: Todo, target: VoidTab) =>
            target === 'ALL' ||
            (target === 'LIKES'
                ? likedIds.has(item.id)
                : item.status === target),
        [likedIds],
    );

    // Keep one body per todo: create bodies for new todos, drop bodies of deleted ones.
    useEffect(() => {
        itemsRef.current = optimisticItems;
        const bodies = bodiesRef.current;
        const still = prefersReducedMotion();
        const W = window.innerWidth;
        const H = window.innerHeight;
        const ids = new Set(optimisticItems.map((item) => item.id));

        for (const item of optimisticItems) {
            if (bodies.has(item.id)) continue;
            const dia = planetLook(item.id).diameter;
            const box = Math.round(dia * BOX_RATIO);
            const angle = Math.random() * Math.PI * 2;
            const cruise = still ? 0 : 0.13 + Math.random() * 0.1;
            // First load: scatter across the void. Later: a new todo is born in the center.
            const born = seededRef.current;
            const kick = born && !still ? 3 : cruise;
            bodies.set(item.id, {
                x: born ? W / 2 - box / 2 : Math.random() * Math.max(1, W - box),
                y: born
                    ? H / 2 - box / 2
                    : TOP_SAFE + Math.random() * Math.max(1, H - box - 160),
                vx: Math.cos(angle) * kick,
                vy: Math.sin(angle) * kick,
                cruise,
                phase: Math.random() * Math.PI * 2,
                hold: false,
                mode: 'drift',
                tx: 0,
                ty: 0,
                rot: 0,
                dia,
                box,
            });
            if (born) emitBurst(W / 2, H / 2);
        }
        for (const id of bodies.keys()) {
            if (!ids.has(id)) bodies.delete(id);
        }
        seededRef.current = true;
    }, [optimisticItems]);

    // One animation loop for every planet. It writes transforms straight to the DOM.
    useEffect(() => {
        const still = prefersReducedMotion();
        let raf = 0;

        const frame = (t: number) => {
            const W = window.innerWidth;
            const H = window.innerHeight;

            for (const [id, body] of bodiesRef.current) {
                const el = elementsRef.current.get(id);
                if (!el) continue;
                let bob = 0;
                let rot = 0;

                if (body.mode === 'drift') {
                    if (!body.hold) {
                        body.x += body.vx;
                        body.y += body.vy;
                        // After a kick (release or birth), ease back to cruising speed.
                        if (Math.hypot(body.vx, body.vy) > body.cruise * 1.05) {
                            body.vx *= 0.97;
                            body.vy *= 0.97;
                        }
                        const pad = (body.box - body.dia) / 2;
                        const minX = 6 - pad;
                        const maxX = Math.max(minX, W - body.box + pad - 6);
                        const minY = TOP_SAFE - pad;
                        const maxY = Math.max(
                            minY,
                            H - body.box + pad - BOTTOM_SAFE,
                        );
                        if (body.x < minX) {
                            body.x = minX;
                            body.vx = Math.abs(body.vx);
                        } else if (body.x > maxX) {
                            body.x = maxX;
                            body.vx = -Math.abs(body.vx);
                        }
                        if (body.y < minY) {
                            body.y = minY;
                            body.vy = Math.abs(body.vy);
                        } else if (body.y > maxY) {
                            body.y = maxY;
                            body.vy = -Math.abs(body.vy);
                        }
                        if (!still) {
                            bob = Math.sin(t / 1700 + body.phase) * 5;
                            rot = Math.sin(t / 2600 + body.phase) * 4;
                        }
                    }
                } else {
                    if (body.mode === 'open') {
                        // Follow the viewport if the window is resized while open.
                        const dia = openDiameter();
                        if (dia !== body.dia) resize(body, dia);
                        body.tx = (W - body.box) / 2;
                        body.ty = (H - body.box) / 2;
                    } else {
                        rot = body.rot;
                    }
                    const ease = still ? 1 : 0.12;
                    body.x += (body.tx - body.x) * ease;
                    body.y += (body.ty - body.y) * ease;
                }

                el.style.transform = `translate(${body.x.toFixed(1)}px,${(body.y + bob).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)`;
            }
            raf = requestAnimationFrame(frame);
        };

        raf = requestAnimationFrame(frame);
        // Cleanup: stop the loop and any pending gather timer when the board unmounts.
        return () => {
            cancelAnimationFrame(raf);
            clearTimeout(timerRef.current);
        };
    }, []);

    const register = useCallback((id: string, el: HTMLElement | null) => {
        if (el) elementsRef.current.set(id, el);
        else elementsRef.current.delete(id);
    }, []);

    const onHold = useCallback((id: string, hold: boolean) => {
        const body = bodiesRef.current.get(id);
        if (body) body.hold = hold;
    }, []);

    const closePlanet = useCallback(() => {
        if (!openId) return;
        const body = bodiesRef.current.get(openId);
        if (body) {
            resize(body, planetLook(openId).diameter);
            body.mode = 'drift';
            body.hold = false;
        }
        setOpenId(null);
    }, [openId]);

    const openPlanet = (id: string) => {
        if (openId === id) return;
        closePlanet();
        const body = bodiesRef.current.get(id);
        if (body) {
            resize(body, openDiameter());
            body.mode = 'open';
        }
        setOpenId(id);
    };

    // Escape closes the opened planet.
    useEffect(() => {
        if (!openId) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closePlanet();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [openId, closePlanet]);

    const burstAt = (id: string) => {
        const body = bodiesRef.current.get(id);
        if (body) emitBurst(body.x + body.box / 2, body.y + body.box / 2);
    };

    const onStatus = (id: string, status: TodoStatus) => {
        const current = optimisticItems.find((item) => item.id === id);
        if (!current || current.status === status) return;

        // Finishing a todo makes its planet poof out of the void.
        if (status === 'DONE') {
            burstAt(id);
            if (openId === id) closePlanet();
        }

        startTransition(async () => {
            // Show the new status right away...
            setOptimisticItems({ id, nextStatus: status });
            try {
                // ...then save it. The action revalidates, so fresh props follow.
                await changeTodoStatus(id, status);
            } catch (error) {
                // On failure the transition ends and the planet snaps back by itself.
                console.error('Status change failed:', error);
                alert('Could not change the status. Try again in a moment.');
            }
        });
    };

    const onLike = (item: Todo) => {
        if (likedIds.has(item.id)) removePin(item.id);
        else addPin(item);
    };

    // Clicking a tab calls its planets to the center for two seconds, then lets them go.
    const gather = (next: VoidTab) => {
        closePlanet();
        clearTimeout(timerRef.current);
        setTab(next);
        setShowDone(next === 'DONE');

        const called = itemsRef.current.filter(
            (item) =>
                matches(item, next) &&
                (next === 'DONE' || item.status !== 'DONE'),
        );
        if (called.length === 0) {
            const label = VOID_TABS.find((entry) => entry.key === next)?.label;
            setNote(`Nothing under ${label} yet.`);
            timerRef.current = setTimeout(() => setNote(''), GATHER_MS);
            return;
        }
        setNote('');

        const W = window.innerWidth;
        const H = window.innerHeight;
        const count = called.length;
        const columns = Math.max(
            1,
            Math.min(count, Math.floor((W - 16) / CELL)),
        );
        const rows = Math.ceil(count / columns);

        called.forEach((item, index) => {
            const body = bodiesRef.current.get(item.id);
            if (!body) return;
            const row = Math.floor(index / columns);
            const inRow = row === rows - 1 ? count - row * columns : columns;
            const column = index - row * columns;
            body.mode = 'target';
            body.tx =
                W / 2 - (inRow * CELL) / 2 + column * CELL + CELL / 2 - body.box / 2;
            body.ty =
                H / 2 - (rows * CELL) / 2 + row * CELL + CELL / 2 - body.box / 2;
            body.rot = (column - (inRow - 1) / 2) * 2.5;
        });

        const still = prefersReducedMotion();
        timerRef.current = setTimeout(() => {
            for (const item of called) {
                const body = bodiesRef.current.get(item.id);
                if (!body || body.mode !== 'target') continue;
                body.mode = 'drift';

                const latest = itemsRef.current.find((it) => it.id === item.id);
                if (next === 'DONE' && latest?.status === 'DONE') {
                    burstAt(item.id); // done planets poof away again
                    continue;
                }
                // Everyone else gets a push outward from the center.
                const angle =
                    Math.atan2(
                        body.y + body.box / 2 - H / 2,
                        body.x + body.box / 2 - W / 2,
                    ) +
                    (Math.random() - 0.5) * 1.2;
                const speed = still ? 0 : 2.2 + Math.random() * 2;
                body.vx = Math.cos(angle) * speed;
                body.vy = Math.sin(angle) * speed;
            }
            if (next === 'DONE') setShowDone(false);
        }, GATHER_MS);
    };

    const isGone = (item: Todo) => item.status === 'DONE' && !showDone;
    const openItem = optimisticItems.find((item) => item.id === openId);

    // The four UI states of the list: empty, "everything is done", a tab note, or planets.
    let message = note;
    if (!message && optimisticItems.length === 0) {
        message = 'The void is empty. Add your first todo below.';
    } else if (!message && optimisticItems.every(isGone)) {
        message = 'All done. Click the Done tab to call them back.';
    }

    return (
        <>
            <nav
                className="void-tabs"
                aria-label="Todo filters"
                onKeyDown={(event) => {
                    if (event.key === 'Escape') setMenuOpen(false);
                }}
            >
                <button
                    type="button"
                    className="void-brand"
                    aria-expanded={menuOpen}
                    aria-controls="void-tab-list"
                    onClick={() => setMenuOpen((open) => !open)}
                >
                    * dotos
                </button>
                {isPending && <span className="void-sync">syncing...</span>}
                {menuOpen && (
                    <div id="void-tab-list" className="void-tab-list" role="tablist">
                        {VOID_TABS.map(({ key, label }) => {
                            const count = optimisticItems.filter((item) =>
                                matches(item, key),
                            ).length;
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    role="tab"
                                    className="void-tab"
                                    aria-selected={tab === key}
                                    onClick={() => {
                                        gather(key);
                                        setMenuOpen(false);
                                    }}
                                >
                                    {label} {String(count).padStart(2, '0')}
                                </button>
                            );
                        })}
                    </div>
                )}
            </nav>

            {optimisticItems.map((item) => (
                <TodoPlanet
                    key={item.id}
                    item={item}
                    open={openId === item.id}
                    dim={!matches(item, tab)}
                    gone={isGone(item)}
                    liked={likedIds.has(item.id)}
                    likeReady={likeReady}
                    onOpen={openPlanet}
                    onClose={closePlanet}
                    onStatus={onStatus}
                    onLike={onLike}
                    onHold={onHold}
                    onDeleted={() => setOpenId(null)}
                    register={register}
                />
            ))}

            {message && (
                <p className="void-say" role="status">
                    {message}
                </p>
            )}

            {openItem && <div className="void-veil" onClick={closePlanet} />}

            <div className="void-cmd">
                <TodoForm inline />
            </div>
        </>
    );
}
