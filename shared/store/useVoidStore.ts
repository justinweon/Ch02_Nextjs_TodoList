'use client';

import { create } from 'zustand';

interface VoidStore {
    // Whether the sign in / register panel is open.
    // The alien (in the layout) opens it, the auth pages render it.
    authOpen: boolean;
    setAuthOpen: (open: boolean) => void;
}

export const useVoidStore = create<VoidStore>()((set) => ({
    authOpen: false,
    setAuthOpen: (open) => set({ authOpen: open }),
}));
