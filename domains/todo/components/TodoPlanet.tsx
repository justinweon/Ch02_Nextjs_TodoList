'use client';

import Link from 'next/link';
import { Fragment, useLayoutEffect, useRef } from 'react';
import { STATUS_ENTRIES, TODO_STATUS_MAP } from '../constants/todo.constants';
import type { Todo, TodoStatus } from '../types/todo.types';
import { BOX_RATIO, planetLook, toPlainText } from '../utils/planetLook';
import PlanetArt from './PlanetArt';
import TodoDeleteButton from './TodoDeleteButton';

interface TodoPlanetProps {
    item: Todo;
    open: boolean;
    dim: boolean; // outside the selected tab
    gone: boolean; // done and poofed away
    liked: boolean;
    likeReady: boolean; // false until the like store has loaded from localStorage
    onOpen: (id: string) => void;
    onClose: () => void;
    onStatus: (id: string, status: TodoStatus) => void;
    onLike: (item: Todo) => void;
    onHold: (id: string, hold: boolean) => void;
    onDeleted: () => void;
    register: (id: string, el: HTMLElement | null) => void;
    planned?: boolean; // sits on the "plan today?" line
    planDone?: boolean; // ticked off on today's plan
    dragging?: boolean;
    onGrab?: (id: string, event: React.PointerEvent<HTMLElement>) => void;
}

const TITLE_BASE_PX = 13; // normal title size; only titles that do not fit go smaller
const TITLE_MIN_PX = 6;

// One todo drawn as a planet. It only renders and reports clicks;
// the board owns the data and moves the element around the screen.
export default function TodoPlanet({
    item,
    open,
    dim,
    gone,
    liked,
    likeReady,
    onOpen,
    onClose,
    onStatus,
    onLike,
    onHold,
    onDeleted,
    register,
    planned = false,
    planDone = false,
    dragging = false,
    onGrab,
}: TodoPlanetProps): React.JSX.Element {
    const { id, title, status } = item;
    const look = planetLook(id);
    const box = Math.round(look.diameter * BOX_RATIO);
    const titleRef = useRef<HTMLDivElement>(null);

    // Each closed planet fits its own title: it stays at the normal size when it fits,
    // and only a title too big for its planet is made smaller, until all of it shows.
    // Words are never split, so the longest word also decides how small it must go.
    // An open planet keeps the size from CSS.
    useLayoutEffect(() => {
        const el = titleRef.current;
        if (!el) return;

        const fit = () => {
            el.style.overflowWrap = '';
            if (open) {
                el.style.fontSize = '';
                return;
            }
            const maxHeight = look.diameter * 0.62;
            const overflows = () =>
                el.scrollHeight > maxHeight || el.scrollWidth > el.clientWidth;
            let size = TITLE_BASE_PX;
            el.style.fontSize = `${size}px`;
            while (size > TITLE_MIN_PX && overflows()) {
                size -= 0.5;
                el.style.fontSize = `${size}px`;
            }
            // Last resort: a word too long even at the smallest size may break.
            if (el.scrollWidth > el.clientWidth) el.style.overflowWrap = 'anywhere';
        };

        fit();
        // The web font can load after the first measure and is wider than the
        // fallback, so measure again once it is ready.
        let alive = true;
        document.fonts?.ready.then(() => alive && fit());
        return () => {
            alive = false;
        };
    }, [title, look.diameter, open]);

    const className = [
        'pl',
        status === 'DONE' && 'done',
        open && 'open',
        dim && 'dim',
        gone && 'gone',
        planned && 'planned',
        planDone && 'plan-done',
        dragging && 'dragging',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <article
            ref={(el) => register(id, el)}
            className={className}
            // An open planet is sized by CSS so it can follow the viewport width.
            style={open ? undefined : { width: box, height: box }}
            tabIndex={gone ? -1 : 0}
            aria-hidden={gone || undefined}
            aria-label={`${title}, ${TODO_STATUS_MAP[status]}`}
            onClick={() => !open && onOpen(id)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(id);
            }}
            onPointerDown={onGrab && ((e) => onGrab(id, e))}
            onPointerEnter={() => onHold(id, true)}
            onPointerLeave={() => onHold(id, false)}
            onFocus={() => onHold(id, true)}
            onBlur={() => onHold(id, false)}
        >
            <PlanetArt id={id} kind={look.kind} />

            <div
                className="tx"
                style={
                    open ? undefined : { width: Math.round(look.diameter * 0.74) }
                }
            >
                <div className="h" ref={titleRef}>
                    {title}
                </div>

                {/* A closed planet shows only its title; description and status appear once it is opened. */}
                {open && (
                    <>
                        <div className="d">{toPlainText(item.content)}</div>

                        <div className="s" onClick={(e) => e.stopPropagation()}>
                            {STATUS_ENTRIES.map(([value, label], index) => (
                                <Fragment key={value}>
                                    {index > 0 && <span>/</span>}
                                    <button
                                        type="button"
                                        aria-pressed={value === status}
                                        aria-label={label}
                                        onClick={() => onStatus(id, value)}
                                    >
                                        {label}
                                    </button>
                                </Fragment>
                            ))}
                            {likeReady ? (
                                <button
                                    type="button"
                                    className="lk"
                                    aria-pressed={liked}
                                    aria-label={liked ? 'Unlike' : 'Like'}
                                    onClick={() => onLike(item)}
                                >
                                    {liked ? '♥' : '♡'}
                                </button>
                            ) : (
                                <span className="lk-wait" aria-hidden="true" />
                            )}
                        </div>
                    </>
                )}

                {open && (
                    <div className="x" onClick={(e) => e.stopPropagation()}>
                        <Link href={`/todo/${id}/view`}>Details</Link>
                        <TodoDeleteButton id={id} onDeleted={onDeleted} />
                        <button type="button" onClick={onClose}>
                            Close
                        </button>
                    </div>
                )}
            </div>
        </article>
    );
}
