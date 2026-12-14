'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import {
    clearDayPlanAction,
    getDayPlanAction,
    placePlanSlotAction,
    removePlanSlotAction,
    setPlanSlotDoneAction,
    updateDayPlanAction,
} from '../actions/plan.actions';
import type { DayPlan, PlanStore } from '../types/plan.types';

const EMPTY_PLAN: DayPlan = {
    start: 6 * 60,
    end: 24 * 60,
    slots: {},
    done: [],
    confirmed: false,
    finished: false,
};

const LOAD_ERROR = 'Could not load today’s plan.';
const SAVE_ERROR = 'Could not save the plan. Try again in a moment.';

// Today's plan is saved in Supabase (day_plans, plan_slots).
// Every change shows on screen right away and is saved right after; if a save
// fails, the plan is loaded again from the server so the screen matches it.
export const usePlanStore = create<PlanStore>()(
    immer((set, get) => {
        const load = async (day: string) => {
            try {
                const plan = await getDayPlanAction(day);
                if (get().day !== day) return; // the day moved on meanwhile
                set((s) => {
                    Object.assign(s, plan);
                    s.loaded = true;
                    s.syncError = '';
                });
            } catch (error) {
                console.error('Loading the plan failed:', error);
                set((s) => {
                    s.loaded = true;
                    s.syncError = LOAD_ERROR;
                });
            }
        };

        // Runs a save; on failure shows a note and reloads the server's version.
        const save = (request: () => Promise<void>) => {
            const day = get().day;
            request()
                .then(() => {
                    if (get().syncError === SAVE_ERROR) {
                        set((s) => {
                            s.syncError = '';
                        });
                    }
                })
                .catch((error) => {
                    console.error('Saving the plan failed:', error);
                    set((s) => {
                        s.syncError = SAVE_ERROR;
                    });
                    load(day);
                });
        };

        return {
            ...EMPTY_PLAN,
            day: '',
            loaded: false,
            syncError: '',

            startDay: (day) => {
                if (get().day === day) return;
                set((s) => {
                    Object.assign(s, EMPTY_PLAN);
                    s.day = day;
                    s.loaded = false;
                    s.syncError = '';
                });
                // The plan used to live in localStorage; drop that old copy.
                localStorage.removeItem('todo-plan-storage');
                load(day);
            },
            setRange: (start, end) => {
                set((s) => {
                    s.start = start;
                    s.end = end;
                });
                save(() => updateDayPlanAction(get().day, { start, end }));
            },
            place: (id, minutes) => {
                set((s) => {
                    s.slots[id] = minutes;
                });
                save(() => placePlanSlotAction(get().day, id, minutes));
            },
            unplace: (id) => {
                set((s) => {
                    delete s.slots[id];
                    s.done = s.done.filter((doneId) => doneId !== id);
                });
                save(() => removePlanSlotAction(get().day, id));
            },
            toggleDone: (id) => {
                const done = !get().done.includes(id);
                set((s) => {
                    if (done) s.done.push(id);
                    else s.done = s.done.filter((doneId) => doneId !== id);
                });
                save(() => setPlanSlotDoneAction(get().day, id, done));
            },
            setConfirmed: (confirmed) => {
                set((s) => {
                    s.confirmed = confirmed;
                });
                save(() => updateDayPlanAction(get().day, { confirmed }));
            },
            finish: () => {
                set((s) => {
                    s.finished = true;
                });
                save(() => updateDayPlanAction(get().day, { finished: true }));
            },
            clear: () => {
                set((s) => {
                    s.slots = {};
                    s.done = [];
                    s.confirmed = false;
                    s.finished = false;
                });
                save(() => clearDayPlanAction(get().day));
            },
        };
    }),
);
