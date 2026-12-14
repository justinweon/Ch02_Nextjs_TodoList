import type { TodoStatus } from '../types/todo.types';

// Plain constants shared by server and client components.
// They live outside any 'use client' file so a server component can read them.
// The UI has two statuses: On it and Done. READY stays in the type only because
// older rows may still hold it; toTodo() reads those as PROGRESS.
export const TODO_STATUS_MAP: Record<TodoStatus, string> = {
    READY: 'On it',
    PROGRESS: 'On it',
    DONE: 'Done',
};

export const STATUS_ENTRIES: [TodoStatus, string][] = [
    ['PROGRESS', 'On it'],
    ['DONE', 'Done'],
];

// Tabs of the void board: every todo, one per status (On it, Done), and the liked ones.
export type VoidTab = 'ALL' | TodoStatus | 'LIKES';

export const VOID_TABS: { key: VoidTab; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'PROGRESS', label: 'On it' },
    { key: 'DONE', label: 'Done' },
    { key: 'LIKES', label: 'Likes' },
];

// Turns a `?tab=` query value into a tab, falling back to ALL for anything unknown.
export function toVoidTab(value: string | string[] | undefined): VoidTab {
    const key = (Array.isArray(value) ? value[0] : value)?.toUpperCase();
    return VOID_TABS.find((tab) => tab.key === key)?.key ?? 'ALL';
}
