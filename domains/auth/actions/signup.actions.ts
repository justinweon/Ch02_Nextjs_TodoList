'use server';
import { createServerClient } from '@/shared/lib/supabase';
import { ActionState } from '@/shared/types/action.types';
import { revalidatePath } from 'next/cache';
import { validateSignUpInput } from '../utils/authValidation';

export async function signUpAction(
    prevState: ActionState,
    formData: FormData,
): Promise<ActionState> {

    const name = (formData.get('name') as string) || '';
    const email = (formData.get('email') as string) || '';
    const password = (formData.get('password') as string) || '';
    const passwordConfirm = (formData.get('passwordConfirm') as string) || '';

    // 필드별 유효성 검사
    const errors = validateSignUpInput({
        name,
        email,
        password,
        passwordConfirm,
    });

    if (Object.keys(errors).length > 0) {
        return {
            success: false,
            errors,
        };
    }

    const supabase = createServerClient();

    const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        // 로그인(signInAction)과 동일하게 비밀번호를 가공하지 않고 그대로 사용
        password,
    });

    if (signUpError || !authData.user) {
        const isDuplicate =
            signUpError?.message
                ?.toLowerCase()
                .includes('already registered') ||
            signUpError?.message?.toLowerCase().includes('already exists');

        return {
            success: false,
            message: isDuplicate
                ? 'That email is already registered. Try another one.'
                : `Could not create the account: ${signUpError?.message || 'unknown error'}`,
        };
    }

    const userId = authData.user.id;

    // public.profiles 테이블에 회원 추가
    const { error: profileError } = await supabase.from('profiles').insert([
        {
            id: userId,
            name: name.trim(),
        },
    ]);

    if (profileError) {
        return {
            success: false,
            message: `Could not create the profile: ${profileError.message}`,
        };
    }

    revalidatePath('/', 'layout');

    return {
        success: true,
        message: 'Account created.',
        data: { userId },
    };
}
