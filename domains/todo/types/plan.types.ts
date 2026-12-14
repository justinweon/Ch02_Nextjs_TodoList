// Today's plan: which todos sit on the "plan today?" line, and at what time.
// Times are minutes after midnight (0..1440).
export interface PlanState {
    day: string; // local date (YYYY-MM-DD) the plan belongs to
    start: number;
    end: number;
    slots: Record<string, number>; // todo id -> minutes
    done: string[]; // ticked off after the plan was confirmed
    confirmed: boolean;
    finished: boolean; // every planned todo was done and has poofed away
    _hasHydrated: boolean;
}

export interface PlanActions {
    setHasHydrated: (state: boolean) => void;
    startDay: (day: string) => void; // drops a plan left over from another day
    setRange: (start: number, end: number) => void;
    place: (id: string, minutes: number) => void;
    unplace: (id: string) => void;
    toggleDone: (id: string) => void;
    setConfirmed: (confirmed: boolean) => void;
    finish: () => void;
    clear: () => void; // a fresh plan for the rest of the day
}

export type PlanStore = PlanState & PlanActions;
