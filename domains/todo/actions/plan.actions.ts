'use server';

import { getCurrentUser } from '@/domains/auth/queries/getCurrentUser.query';
import { createServerClient } from '@/shared/lib/supabase';
import type { DayPlan } from '../types/plan.types';

// Today's plan is saved per user and per local date (the browser sends its own
// date, since the server does not know the user's time zone).
// Tables: day_plans and plan_slots (see supabase/plan_today.sql).

const DEFAULT_START = 6 * 60;
const DEFAULT_END = 24 * 60;

function checkDay(day: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Bad day: ${day}`);
}

function checkMinutes(value: number, max: number): void {
    if (!Number.isInteger(value) || value < 0 || value > max) {
        throw new Error(`Bad time: ${value}`);
    }
}

async function signedIn() {
    const { user } = await getCurrentUser();
    if (!user) throw new Error('Not signed in.');
    return { supabase: createServerClient(), userId: user.id };
}

// The day's row must exist before a slot can point at it.
async function ensureDay(
    supabase: ReturnType<typeof createServerClient>,
    userId: string,
    day: string,
): Promise<void> {
    const { error } = await supabase
        .from('day_plans')
        .upsert(
            { user_id: userId, day },
            { onConflict: 'user_id,day', ignoreDuplicates: true },
        );
    if (error) throw new Error(error.message);
}

export async function getDayPlanAction(day: string): Promise<DayPlan> {
    checkDay(day);
    const { supabase, userId } = await signedIn();

    const [planResult, slotResult] = await Promise.all([
        supabase
            .from('day_plans')
            .select('start_min, end_min, confirmed, finished')
            .eq('user_id', userId)
            .eq('day', day)
            .maybeSingle(),
        supabase
            .from('plan_slots')
            .select('todo_id, minutes, done')
            .eq('user_id', userId)
            .eq('day', day),
    ]);
    if (planResult.error) throw new Error(planResult.error.message);
    if (slotResult.error) throw new Error(slotResult.error.message);

    const plan = planResult.data;
    const slots: Record<string, number> = {};
    const done: string[] = [];
    for (const slot of slotResult.data ?? []) {
        slots[slot.todo_id] = slot.minutes;
        if (slot.done) done.push(slot.todo_id);
    }

    return {
        start: plan?.start_min ?? DEFAULT_START,
        end: plan?.end_min ?? DEFAULT_END,
        confirmed: plan?.confirmed ?? false,
        finished: plan?.finished ?? false,
        slots,
        done,
    };
}

export async function updateDayPlanAction(
    day: string,
    patch: {
        start?: number;
        end?: number;
        confirmed?: boolean;
        finished?: boolean;
    },
): Promise<void> {
    checkDay(day);
    if (patch.start !== undefined) checkMinutes(patch.start, 1440);
    if (patch.end !== undefined) checkMinutes(patch.end, 1440);
    const { supabase, userId } = await signedIn();
    await ensureDay(supabase, userId, day);

    const { error } = await supabase
        .from('day_plans')
        .update({
            ...(patch.start !== undefined && { start_min: patch.start }),
            ...(patch.end !== undefined && { end_min: patch.end }),
            ...(patch.confirmed !== undefined && { confirmed: patch.confirmed }),
            ...(patch.finished !== undefined && { finished: patch.finished }),
            updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('day', day);
    if (error) throw new Error(error.message);
}

export async function placePlanSlotAction(
    day: string,
    todoId: string,
    minutes: number,
): Promise<void> {
    checkDay(day);
    checkMinutes(minutes, 1439);
    const { supabase, userId } = await signedIn();
    await ensureDay(supabase, userId, day);

    // Moving a planet keeps its tick; only the time changes.
    const { error } = await supabase
        .from('plan_slots')
        .upsert(
            { user_id: userId, day, todo_id: todoId, minutes },
            { onConflict: 'user_id,day,todo_id' },
        );
    if (error) throw new Error(error.message);
}

export async function removePlanSlotAction(
    day: string,
    todoId: string,
): Promise<void> {
    checkDay(day);
    const { supabase, userId } = await signedIn();
    const { error } = await supabase
        .from('plan_slots')
        .delete()
        .eq('user_id', userId)
        .eq('day', day)
        .eq('todo_id', todoId);
    if (error) throw new Error(error.message);
}

export async function setPlanSlotDoneAction(
    day: string,
    todoId: string,
    done: boolean,
): Promise<void> {
    checkDay(day);
    const { supabase, userId } = await signedIn();
    const { error } = await supabase
        .from('plan_slots')
        .update({ done })
        .eq('user_id', userId)
        .eq('day', day)
        .eq('todo_id', todoId);
    if (error) throw new Error(error.message);
}

// "plan more": a fresh line for the rest of the day; the range stays.
export async function clearDayPlanAction(day: string): Promise<void> {
    checkDay(day);
    const { supabase, userId } = await signedIn();
    const { error: slotError } = await supabase
        .from('plan_slots')
        .delete()
        .eq('user_id', userId)
        .eq('day', day);
    if (slotError) throw new Error(slotError.message);
    await updateDayPlanAction(day, { confirmed: false, finished: false });
}
