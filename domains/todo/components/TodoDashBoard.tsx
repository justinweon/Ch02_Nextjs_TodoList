'use client';

import { emitBurst, prefersReducedMotion } from '@/shared/lib/voidFx';
import { INITIAL_ACTION_STATE } from '@/shared/types/action.types';
import {
    useCallback,
    useEffect,
    useMemo,
    useOptimistic,
    useRef,
    useState,
    useTransition,
} from 'react';
import { addTodoAction, changeTodoStatus } from '../actions/todo.actions';
import { VOID_TABS, type VoidTab } from '../constants/todo.constants';
import { usePinStore } from '../store/usePinStore';
import { usePlanStore } from '../store/usePlanStore';
import type { Todo, TodoStatus } from '../types/todo.types';
import { BOX_RATIO, OPEN_DIAMETER, planetLook } from '../utils/planetLook';
import {
    PLAN_DIA,
    PLAN_DIA_CONFIRMED,
    formatMinutes,
    minutesAtY,
    planBox,
    todayKey,
    yOfMinutes,
} from '../utils/planLine';
import PlanToday, { type PlanRow } from './PlanToday';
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
    mode: 'drift' | 'target' | 'open' | 'drag';
    tx: number;
    ty: number;
    rot: number;
    dia: number;
    box: number;
    scale: number; // planets shrink while they sit on the plan line
    dragDia: number | null; // while dragged: the size to shrink to (on the line), or full size
}

// What the animation loop needs to know about today's plan.
interface PlanView {
    open: boolean;
    slots: Record<string, number>; // only todos that are still on the line
    confirmed: boolean;
    start: number;
    end: number;
}

interface DragState {
    id: string;
    sx: number;
    sy: number;
    moved: boolean;
    minutes: number | null; // the time under the planet while it is on the line
}

const GATHER_MS = 2000;
const POP_GAP_MS = 320; // between the planets popping when the day is done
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

    const [planOpen, setPlanOpen] = useState(false);
    const [flashKey, setFlashKey] = useState(0);
    const [drag, setDrag] = useState<{
        id: string;
        minutes: number | null;
    } | null>(null);
    const planHydrated = usePlanStore((state) => state.loaded);
    const planSyncError = usePlanStore((state) => state.syncError);
    const slots = usePlanStore((state) => state.slots);
    const doneIds = usePlanStore((state) => state.done);
    const planStart = usePlanStore((state) => state.start);
    const planEnd = usePlanStore((state) => state.end);
    const confirmed = usePlanStore((state) => state.confirmed);
    const finished = usePlanStore((state) => state.finished);
    const startDay = usePlanStore((state) => state.startDay);
    const setRange = usePlanStore((state) => state.setRange);
    const placeOnPlan = usePlanStore((state) => state.place);
    const unplace = usePlanStore((state) => state.unplace);
    const toggleDone = usePlanStore((state) => state.toggleDone);
    const setConfirmed = usePlanStore((state) => state.setConfirmed);
    const finishPlan = usePlanStore((state) => state.finish);
    const clearPlan = usePlanStore((state) => state.clear);

    const bodiesRef = useRef(new Map<string, Body>());
    const elementsRef = useRef(new Map<string, HTMLElement>());
    const itemsRef = useRef(optimisticItems);
    const seededRef = useRef(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const planRef = useRef<PlanView>({
        open: false,
        slots: {},
        confirmed: false,
        start: 0,
        end: 1440,
    });
    const dragRef = useRef<DragState | null>(null);
    const suppressClickRef = useRef(false);
    const popTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
    const poppingRef = useRef(false);

    // Todos on today's line that are not done yet, in time order.
    const planned = useMemo<PlanRow[]>(() => {
        if (!planHydrated) return [];
        return optimisticItems
            .filter(
                (item) => slots[item.id] !== undefined && item.status !== 'DONE',
            )
            .map((item) => ({
                id: item.id,
                title: item.title,
                minutes: slots[item.id],
                done: doneIds.includes(item.id),
            }))
            .sort((a, b) => a.minutes - b.minutes);
    }, [optimisticItems, slots, doneIds, planHydrated]);

    // Load today's plan from the server (opening the panel checks the date again).
    useEffect(() => {
        startDay(todayKey());
    }, [startDay]);

    useEffect(() => {
        planRef.current = {
            open: planOpen && planHydrated,
            slots: Object.fromEntries(
                planned.map((row) => [row.id, row.minutes]),
            ),
            confirmed,
            start: planStart,
            end: planEnd,
        };
    }, [planOpen, planHydrated, planned, confirmed, planStart, planEnd]);

    useEffect(() => {
        const timers = popTimersRef.current;
        return () => timers.forEach(clearTimeout);
    }, []);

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
                scale: 1,
                dragDia: null,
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
            const plan = planRef.current;
            const pbox = plan.open ? planBox(W, H, plan.confirmed) : null;
            const planDia = plan.confirmed ? PLAN_DIA_CONFIRMED : PLAN_DIA;

            for (const [id, body] of bodiesRef.current) {
                const el = elementsRef.current.get(id);
                if (!el) continue;
                let bob = 0;
                let rot = 0;
                let scaleTo = 1;
                const slot =
                    pbox && body.mode === 'drift' ? plan.slots[id] : undefined;

                if (body.mode === 'drag') {
                    // Follow the pointer, or the spot on the line it is over.
                    if (body.dragDia) scaleTo = body.dragDia / body.dia;
                    const ease = still ? 1 : 0.4;
                    body.x += (body.tx - body.x) * ease;
                    body.y += (body.ty - body.y) * ease;
                } else if (pbox && slot !== undefined) {
                    // On the plan line: shrink and sit at its time.
                    scaleTo = planDia / body.dia;
                    body.tx = pbox.lineX - body.box / 2;
                    body.ty =
                        yOfMinutes(pbox, slot, plan.start, plan.end) - body.box / 2;
                    const ease = still ? 1 : 0.12;
                    body.x += (body.tx - body.x) * ease;
                    body.y += (body.ty - body.y) * ease;
                } else if (body.mode === 'drift') {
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
                        // With the plan panel open, free planets keep to the left of it.
                        // A gentle push, not a jump, so one already inside drifts out.
                        if (pbox) {
                            const panelMaxX = pbox.left - body.box + pad - 6;
                            if (body.x > panelMaxX) {
                                body.vx = -Math.max(Math.abs(body.vx), 1.5);
                            }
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

                body.scale += (scaleTo - body.scale) * (still ? 1 : 0.15);
                if (Math.abs(body.scale - scaleTo) < 0.002) body.scale = scaleTo;
                const scale =
                    body.scale === 1 ? '' : ` scale(${body.scale.toFixed(3)})`;
                el.style.transform = `translate(${body.x.toFixed(1)}px,${(body.y + bob).toFixed(1)}px) rotate(${rot.toFixed(2)}deg)${scale}`;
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
        // A drag that just ended is not a click.
        if (suppressClickRef.current) return;
        // On the plan line a planet is not opened: once the day is confirmed,
        // a click ticks it off instead.
        if (planRef.current.open && planRef.current.slots[id] !== undefined) {
            if (confirmed && !finished && !poppingRef.current) toggleDone(id);
            return;
        }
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

    const onStatusRef = useRef(onStatus);
    useEffect(() => {
        onStatusRef.current = onStatus;
    });

    // Dragging a planet onto the line (or off it). Only while the panel is open
    // and the plan is not confirmed; otherwise planets behave as before.
    const onGrab = (id: string, event: React.PointerEvent<HTMLElement>) => {
        if (!planRef.current.open || confirmed || openId || event.button !== 0) {
            return;
        }
        const item = itemsRef.current.find((it) => it.id === id);
        const body = bodiesRef.current.get(id);
        if (!item || item.status === 'DONE' || !body) return;
        event.preventDefault(); // no text selection while dragging

        dragRef.current = {
            id,
            sx: event.clientX,
            sy: event.clientY,
            moved: false,
            minutes: null,
        };

        const move = (ev: PointerEvent) => {
            const d = dragRef.current;
            if (!d) return;
            if (!d.moved) {
                if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 5) return;
                d.moved = true;
                body.mode = 'drag';
                body.hold = false;
                setDrag({ id, minutes: null });
            }
            const { start, end } = planRef.current;
            const box = planBox(window.innerWidth, window.innerHeight, false);
            const onLine =
                ev.clientX > box.left - 20 &&
                ev.clientY > box.lineTop - 24 &&
                ev.clientY < box.lineBottom + 24;
            let minutes: number | null = null;
            if (onLine) {
                minutes = minutesAtY(box, ev.clientY, start, end);
                body.tx = box.lineX - body.box / 2;
                body.ty = yOfMinutes(box, minutes, start, end) - body.box / 2;
                body.dragDia = PLAN_DIA;
            } else {
                body.tx = ev.clientX - body.box / 2;
                body.ty = ev.clientY - body.box / 2;
                body.dragDia = null;
            }
            if (minutes !== d.minutes) {
                d.minutes = minutes;
                setDrag({ id, minutes });
            }
        };

        const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
            const d = dragRef.current;
            dragRef.current = null;
            if (!d?.moved) return;
            suppressClickRef.current = true;
            setTimeout(() => {
                suppressClickRef.current = false;
            }, 0);

            body.mode = 'drift';
            body.dragDia = null;
            const angle = Math.random() * Math.PI * 2;
            body.vx = Math.cos(angle) * body.cruise;
            body.vy = Math.sin(angle) * body.cruise;
            // Update the loop's copy now, so the planet does not drift for a frame.
            const nextSlots = { ...planRef.current.slots };
            if (d.minutes !== null) {
                nextSlots[id] = d.minutes;
                placeOnPlan(id, d.minutes);
            } else {
                delete nextSlots[id];
                unplace(id);
            }
            planRef.current = { ...planRef.current, slots: nextSlots };
            setDrag(null);
        };

        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    };

    const togglePlan = () => {
        closePlanet();
        setMenuOpen(false);
        if (!planOpen) startDay(todayKey());
        setPlanOpen((open) => !open);
    };

    const onPlanRange = (start: number, end: number): string | null => {
        if (planned.some((row) => row.minutes < start)) {
            return `A planet is planned before ${formatMinutes(start)}.`;
        }
        if (planned.some((row) => row.minutes >= end)) {
            return `A planet is planned after ${formatMinutes(end)}.`;
        }
        setRange(start, end);
        return null;
    };

    const onConfirmPlan = (): string | null => {
        if (planned.length === 0) return 'Put a planet on the line first.';
        setConfirmed(true);
        setFlashKey((key) => key + 1);
        // The planets light up one after another as the shine passes.
        if (!prefersReducedMotion()) {
            planned.forEach((row, index) => {
                elementsRef.current.get(row.id)?.animate(
                    [
                        { filter: 'brightness(1)' },
                        { filter: 'brightness(2.4)' },
                        { filter: 'brightness(1)' },
                    ],
                    { duration: 600, delay: 450 + index * 90 },
                );
            });
        }
        return null;
    };

    const onCreatePlanned = async (
        title: string,
        minutes: number,
    ): Promise<string | null> => {
        const formData = new FormData();
        formData.set('title', title);
        formData.set('content', '');
        const result = await addTodoAction(INITIAL_ACTION_STATE, formData);
        if (!result.success) {
            return (
                result.errors?.title ??
                result.message ??
                'Could not add the todo.'
            );
        }
        const id = (result.data as { id: string } | undefined)?.id;
        if (id) placeOnPlan(id, minutes);
        return null;
    };

    // When every planned todo is ticked off, they pop one by one (earliest first),
    // are saved as Done, and the day is complete.
    const allPlanDone =
        confirmed &&
        !finished &&
        planned.length > 0 &&
        planned.every((row) => row.done);
    useEffect(() => {
        if (!allPlanDone || poppingRef.current) return;
        poppingRef.current = true;
        const order = planned.map((row) => row.id);
        const timers = popTimersRef.current;
        order.forEach((id, index) => {
            timers.push(
                setTimeout(
                    () => onStatusRef.current(id, 'DONE'),
                    350 + index * POP_GAP_MS,
                ),
            );
        });
        timers.push(
            setTimeout(
                () => {
                    finishPlan();
                    poppingRef.current = false;
                },
                350 + order.length * POP_GAP_MS + 300,
            ),
        );
    }, [allPlanDone, planned, finishPlan]);

    // The panel shows the dragged planet at the time under it,
    // or leaves it out while it is off the line.
    let planRows = planned;
    if (drag) {
        planRows = planned.filter((row) => row.id !== drag.id);
        if (drag.minutes !== null) {
            const item = optimisticItems.find((it) => it.id === drag.id);
            planRows.push({
                id: drag.id,
                title: item?.title ?? '',
                minutes: drag.minutes,
                done: false,
            });
        }
    }
    const plannedIds = new Set(
        planOpen && planHydrated ? planRows.map((row) => row.id) : [],
    );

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
                <button
                    type="button"
                    className="void-plan-tab"
                    aria-pressed={planOpen}
                    onClick={togglePlan}
                >
                    * plan today?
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

            {planOpen && planHydrated && (
                <PlanToday
                    rows={planRows}
                    start={planStart}
                    end={planEnd}
                    confirmed={confirmed}
                    finished={finished}
                    flashKey={flashKey}
                    onRange={onPlanRange}
                    onConfirm={onConfirmPlan}
                    onEdit={() => setConfirmed(false)}
                    onPlanMore={clearPlan}
                    onCreate={onCreatePlanned}
                    syncError={planSyncError}
                />
            )}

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
                    planned={plannedIds.has(item.id)}
                    planDone={
                        plannedIds.has(item.id) && doneIds.includes(item.id)
                    }
                    dragging={drag?.id === item.id}
                    onGrab={planOpen ? onGrab : undefined}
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
