// Geometry of the "plan today?" panel. The board (which moves the planets) and
// the panel (which draws the line and labels) both use these numbers, so a
// planet always lands exactly on its spot on the line.

const PANEL_TOP = 44; // below the tabs
const PANEL_BOTTOM = 56; // above the command line
const PANEL_MAX_W = 310;
export const LINE_LEFT = 104; // the line's x inside the panel
export const SNAP_MIN = 5;

// Planets shrink to this diameter on the line (a little bigger once confirmed).
export const PLAN_DIA = 46;
export const PLAN_DIA_CONFIRMED = 56;

export interface PlanBox {
    left: number; // panel's left edge, in viewport px
    width: number;
    top: number; // panel's top edge
    height: number;
    lineX: number; // the line, in viewport px
    lineTop: number;
    lineBottom: number;
}

export function planBox(W: number, H: number, confirmed: boolean): PlanBox {
    const width = Math.min(PANEL_MAX_W, Math.max(200, W - 80));
    const left = W - width;
    const height = Math.max(0, H - PANEL_TOP - PANEL_BOTTOM);
    // Without the start/end fields and with the button tucked away,
    // the confirmed line stretches a little further.
    const lineTop = PANEL_TOP + (confirmed ? 16 : 48);
    const lineBottom = PANEL_TOP + height - (confirmed ? 62 : 118);
    return {
        left,
        width,
        top: PANEL_TOP,
        height,
        lineX: left + LINE_LEFT,
        lineTop,
        lineBottom: Math.max(lineTop + 40, lineBottom),
    };
}

export function yOfMinutes(
    box: PlanBox,
    minutes: number,
    start: number,
    end: number,
): number {
    const span = Math.max(1, end - start);
    return box.lineTop + ((minutes - start) / span) * (box.lineBottom - box.lineTop);
}

// The time at a height on the line, snapped to SNAP_MIN and kept inside the day.
export function minutesAtY(
    box: PlanBox,
    y: number,
    start: number,
    end: number,
): number {
    const ratio = (y - box.lineTop) / Math.max(1, box.lineBottom - box.lineTop);
    const raw = start + ratio * (end - start);
    const snapped = Math.round(raw / SNAP_MIN) * SNAP_MIN;
    return Math.min(end - SNAP_MIN, Math.max(start, snapped));
}

export function formatMinutes(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Reads "7:30", "07:30" or "0730". Returns null when it is not a time of day.
export function parseTime(text: string): number | null {
    const match = text.trim().match(/^(\d{1,2}):?(\d{2})$/);
    if (!match) return null;
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (m > 59 || h > 24 || (h === 24 && m > 0)) return null;
    return h * 60 + m;
}

export function todayKey(): string {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${mm}-${dd}`;
}
