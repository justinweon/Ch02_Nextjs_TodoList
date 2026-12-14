'use client';

import { prefersReducedMotion } from '@/shared/lib/voidFx';
import { useEffect, useRef, useState } from 'react';
import {
    LINE_LEFT,
    PLAN_DIA,
    PLAN_DIA_CONFIRMED,
    formatMinutes,
    minutesAtY,
    parseTime,
    planBox,
    yOfMinutes,
} from '../utils/planLine';

export interface PlanRow {
    id: string;
    title: string;
    minutes: number;
    done: boolean;
}

interface PlanTodayProps {
    rows: PlanRow[]; // planned todos, with the dragged one already at its preview time
    start: number;
    end: number;
    confirmed: boolean;
    finished: boolean;
    flashKey: number; // bumps on every confirm to replay the shine
    onRange: (start: number, end: number) => string | null; // returns an error, or null
    onConfirm: () => string | null;
    onEdit: () => void;
    onPlanMore: () => void;
    onCreate: (title: string, minutes: number) => Promise<string | null>;
    syncError: string; // loading or saving the plan failed
}

const MIN_SPAN = 60;

// The "plan today?" panel on the right: a single line with start/end times,
// the labels beside planned planets, and the confirm button. The planets
// themselves stay on the board; the board moves them onto this line.
export default function PlanToday({
    rows,
    start,
    end,
    confirmed,
    finished,
    flashKey,
    onRange,
    onConfirm,
    onEdit,
    onPlanMore,
    onCreate,
    syncError,
}: PlanTodayProps): React.JSX.Element {
    const [size, setSize] = useState({ W: 0, H: 0 });
    const [startText, setStartText] = useState(formatMinutes(start));
    const [endText, setEndText] = useState(formatMinutes(end));
    const [badField, setBadField] = useState<'start' | 'end' | null>(null);
    const [message, setMessage] = useState('');
    const [hint, setHint] = useState<number | null>(null);
    const [draft, setDraft] = useState<{ minutes: number; title: string } | null>(
        null,
    );
    const [creating, setCreating] = useState(false);
    const sweepRef = useRef<HTMLDivElement>(null);
    const lineRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const measure = () =>
            setSize({ W: window.innerWidth, H: window.innerHeight });
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, []);

    // Keep the fields in step when the range changes from elsewhere (another tab, another day).
    const [shownRange, setShownRange] = useState({ start, end });
    if (shownRange.start !== start || shownRange.end !== end) {
        setShownRange({ start, end });
        setStartText(formatMinutes(start));
        setEndText(formatMinutes(end));
    }

    // Confirm: once the line has stretched, a soft light sweeps down the panel.
    useEffect(() => {
        if (!flashKey || prefersReducedMotion()) return;
        const timer = setTimeout(() => {
            sweepRef.current?.animate(
                [
                    { top: '-60%', opacity: 0 },
                    { opacity: 1, offset: 0.3 },
                    { top: '100%', opacity: 0 },
                ],
                { duration: 1100, easing: 'ease-out' },
            );
            lineRef.current?.animate(
                [
                    { background: '#6a6a6a' }, // --v-rim
                    { background: '#fff', offset: 0.3 }, // --v-ink
                    { background: '#6a6a6a' },
                ],
                { duration: 1100 },
            );
        }, 450);
        return () => clearTimeout(timer);
    }, [flashKey]);

    if (!size.W) return <aside className="void-plan" aria-hidden="true" />;

    const box = planBox(size.W, size.H, confirmed);
    const dia = confirmed ? PLAN_DIA_CONFIRMED : PLAN_DIA;
    const local = (y: number) => y - box.top; // viewport y -> panel y

    const commitRange = (which: 'start' | 'end') => {
        const text = which === 'start' ? startText : endText;
        const value = parseTime(text);
        const fail = (why: string) => {
            setBadField(which);
            setMessage(why);
        };
        if (value === null) return fail('Use a time like 07:30.');
        const nextStart = which === 'start' ? value : start;
        const nextEnd = which === 'end' ? value : end;
        if (nextEnd - nextStart < MIN_SPAN) return fail('Keep at least 1 hour.');
        const error = onRange(nextStart, nextEnd);
        if (error) return fail(error);
        setBadField(null);
        setMessage('');
        setStartText(formatMinutes(nextStart));
        setEndText(formatMinutes(nextEnd));
    };

    const rangeField = (which: 'start' | 'end') => (
        <input
            className={`void-plan-time${badField === which ? ' bad' : ''}`}
            aria-label={which === 'start' ? 'Start of the day' : 'End of the day'}
            inputMode="numeric"
            maxLength={5}
            value={which === 'start' ? startText : endText}
            onChange={(e) => {
                setBadField(null);
                if (which === 'start') setStartText(e.target.value);
                else setEndText(e.target.value);
            }}
            onBlur={() => commitRange(which)}
            onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') {
                    setStartText(formatMinutes(start));
                    setEndText(formatMinutes(end));
                    setBadField(null);
                    setMessage('');
                }
            }}
        />
    );

    const minutesAtPointer = (clientY: number) =>
        minutesAtY(box, clientY, start, end);

    const submitDraft = async () => {
        if (!draft || creating) return;
        const title = draft.title.trim();
        if (!title) {
            setMessage('Type a title first.');
            return;
        }
        setCreating(true);
        const error = await onCreate(title, draft.minutes);
        setCreating(false);
        if (error) {
            setMessage(error);
            return;
        }
        setMessage('');
        setDraft(null);
    };

    return (
        <aside
            className={`void-plan${confirmed ? ' locked' : ''}${finished ? ' finished' : ''}`}
            style={{ width: box.width, height: box.height }}
            aria-label="Plan today"
        >
            <div ref={sweepRef} className="void-plan-sweep" aria-hidden="true" />

            <label className="void-plan-range" style={{ top: 12 }}>
                start {rangeField('start')}
            </label>

            <div
                className="void-plan-line"
                style={{
                    left: LINE_LEFT,
                    top: local(box.lineTop),
                    height: box.lineBottom - box.lineTop,
                }}
                onPointerMove={(e) => {
                    if (!confirmed && !draft) setHint(minutesAtPointer(e.clientY));
                }}
                onPointerLeave={() => setHint(null)}
                onClick={(e) => {
                    if (confirmed) return;
                    setHint(null);
                    setMessage('');
                    setDraft({ minutes: minutesAtPointer(e.clientY), title: '' });
                }}
            >
                <i ref={lineRef} />
            </div>

            {hint !== null && (
                <span
                    className="void-plan-hint"
                    style={{
                        left: LINE_LEFT + 16,
                        top: local(yOfMinutes(box, hint, start, end)),
                    }}
                >
                    + {formatMinutes(hint)}
                </span>
            )}

            {draft && (
                <form
                    className="void-plan-new"
                    style={{ top: local(yOfMinutes(box, draft.minutes, start, end)) }}
                    onSubmit={(e) => {
                        e.preventDefault();
                        submitDraft();
                    }}
                >
                    <span>{formatMinutes(draft.minutes)}</span>
                    <input
                        className="void-input"
                        aria-label="New todo title"
                        placeholder="New todo"
                        maxLength={32}
                        autoFocus
                        disabled={creating}
                        value={draft.title}
                        onChange={(e) => {
                            setMessage('');
                            setDraft({ ...draft, title: e.target.value });
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') setDraft(null);
                        }}
                        onBlur={() => {
                            if (!draft.title.trim() && !creating) setDraft(null);
                        }}
                    />
                </form>
            )}

            {rows.map((row) => {
                const top = local(yOfMinutes(box, row.minutes, start, end));
                return (
                    <div key={row.id} className={`void-plan-row${row.done ? ' done' : ''}`}>
                        <span
                            className="void-plan-at"
                            style={{ top, right: box.width - LINE_LEFT + dia / 2 + 10 }}
                        >
                            {formatMinutes(row.minutes)}
                        </span>
                        <span
                            className="void-plan-title"
                            style={{
                                top,
                                left: LINE_LEFT + dia / 2 + 18,
                                maxWidth: box.width - LINE_LEFT - dia / 2 - 30,
                            }}
                        >
                            {row.title}
                        </span>
                    </div>
                );
            })}

            <label className="void-plan-range" style={{ bottom: 82 }}>
                end&nbsp;&nbsp; {rangeField('end')}
            </label>

            {(message || syncError) && (
                <p className="void-plan-msg" role="alert">
                    {message || syncError}
                </p>
            )}

            {finished ? (
                <>
                    <p className="void-plan-fin" role="status">
                        day complete
                        <span>see you tomorrow</span>
                    </p>
                    <button type="button" className="void-plan-cf" onClick={onPlanMore}>
                        &gt; plan more
                    </button>
                </>
            ) : (
                <button
                    type="button"
                    className="void-plan-cf"
                    onClick={() => {
                        if (confirmed) {
                            onEdit();
                            return;
                        }
                        setMessage(onConfirm() ?? '');
                    }}
                >
                    {confirmed ? '> edit today' : 'confirm today'}
                </button>
            )}
        </aside>
    );
}
