'use server';

import { createServerClient } from '@/shared/lib/supabase';
import { ActionState } from '@/shared/types/action.types';
import { revalidatePath } from 'next/cache';
import { validateSignInInput } from '../utils/authValidation';

export async function signInAction(
    prevState: ActionState,
    formData: FormData,
): Promise<ActionState> {
    const email = (formData.get('email') as string) || '';
    const password = (formData.get('password') as string) || '';

    // 입력값 유효성 검증
    const errors = validateSignInInput({ email, password });
    if (Object.keys(errors).length > 0) {
        return {
            success: false,
            errors,
        };
    }

    const supabase = createServerClient();

    // Supabase 이메일/비밀번호 로그인 요청
    const { data: authData, error: signInError } =
        await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
        });

    if (signInError || !authData.user) {
        return {
            success: false,
            message: 'Wrong email or password.',
        };
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();

    if (!profile || profile.deleted_at) {
        await supabase.auth.signOut();
        return {
            success: false,
            message: 'This account is closed or has no profile.',
        };
    }

    revalidatePath('/', 'layout');

    return {
        success: true,
        message: 'Signed in.',       
    };
}
