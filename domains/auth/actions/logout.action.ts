'use server';

import { createServerClient } from '@/shared/lib/supabase';
import { ActionState } from '@/shared/types/action.types';
import { revalidatePath } from 'next/cache';

export async function logoutAction(): Promise<ActionState> {
    const supabase = createServerClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
        return {
            success: false,
            message: `Could not log out: ${error.message}`,
        };
    }

    
    revalidatePath('/', 'layout');

    return {
        success: true,
    };
}
