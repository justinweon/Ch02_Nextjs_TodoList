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
                ? '이미 가입된 이메일 주소입니다. 다른 이메일을 사용해 주세요.'
                : `회원가입에 실패했습니다: ${signUpError?.message || '알 수 없는 오류'}`,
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
            message: `회원 프로필 생성에 실패했습니다: ${profileError.message}`,
        };
    }

    revalidatePath('/', 'layout');

    return {
        success: true,
        message: '회원가입이 완료되었습니다.',
        data: { userId },
    };
}
