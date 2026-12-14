'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { PlanStore } from '../types/plan.types';

const DEFAULT_START = 6 * 60;
const DEFAULT_END = 24 * 60;

// Today's plan lives in localStorage, like the likes: it is a personal,
// one-day layout, so it needs no table on the server.
export const usePlanStore = create<PlanStore>()(
    persist(
        immer((set) => ({
            day: '',
            start: DEFAULT_START,
            end: DEFAULT_END,
            slots: {},
            done: [],
            confirmed: false,
            finished: false,
            _hasHydrated: false,
            setHasHydrated: (state) => {
                set((s) => {
                    s._hasHydrated = state;
                });
            },
            startDay: (day) => {
                set((s) => {
                    if (s.day === day) return;
                    s.day = day;
                    s.slots = {};
                    s.done = [];
                    s.confirmed = false;
                    s.finished = false;
                });
            },
            setRange: (start, end) => {
                set((s) => {
                    s.start = start;
                    s.end = end;
                });
            },
            place: (id, minutes) => {
                set((s) => {
                    s.slots[id] = minutes;
                });
            },
            unplace: (id) => {
                set((s) => {
                    delete s.slots[id];
                    s.done = s.done.filter((doneId) => doneId !== id);
                });
            },
            toggleDone: (id) => {
                set((s) => {
                    if (s.done.includes(id)) {
                        s.done = s.done.filter((doneId) => doneId !== id);
                    } else {
                        s.done.push(id);
                    }
                });
            },
            setConfirmed: (confirmed) => {
                set((s) => {
                    s.confirmed = confirmed;
                });
            },
            finish: () => {
                set((s) => {
                    s.finished = true;
                });
            },
            clear: () => {
                set((s) => {
                    s.slots = {};
                    s.done = [];
                    s.confirmed = false;
                    s.finished = false;
                });
            },
        })),
        {
            name: 'todo-plan-storage',
            partialize: ({ day, start, end, slots, done, confirmed, finished }) => ({
                day,
                start,
                end,
                slots,
                done,
                confirmed,
                finished,
            }),
            onRehydrateStorage: () => (state) => {
                state?.setHasHydrated(true);
            },
        },
    ),
);
