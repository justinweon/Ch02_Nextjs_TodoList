import type { TodoStatus } from '../types/todo.types';

// Plain constants shared by server and client components.
// They live outside any 'use client' file so a server component can read them.
export const TODO_STATUS_MAP: Record<TodoStatus, string> = {
    READY: 'Ready',
    PROGRESS: 'Ongoing',
    DONE: 'Done',
};

export const STATUS_ENTRIES = Object.entries(TODO_STATUS_MAP) as [
    TodoStatus,
    string,
][];

// Tabs of the void board: every todo, one per status, and the liked ones.
export type VoidTab = 'ALL' | TodoStatus | 'LIKES';

export const VOID_TABS: { key: VoidTab; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'READY', label: 'Ready' },
    { key: 'PROGRESS', label: 'Ongoing' },
    { key: 'DONE', label: 'Done' },
    { key: 'LIKES', label: 'Likes' },
];

// Turns a `?tab=` query value into a tab, falling back to ALL for anything unknown.
export function toVoidTab(value: string | string[] | undefined): VoidTab {
    const key = (Array.isArray(value) ? value[0] : value)?.toUpperCase();
    return VOID_TABS.find((tab) => tab.key === key)?.key ?? 'ALL';
}
