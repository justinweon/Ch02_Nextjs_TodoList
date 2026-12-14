'use server';
import { getCurrentUser } from '@/domains/auth/queries/getCurrentUser.query';
import { createServerClient } from '@/shared/lib/supabase';
import { ActionState } from '@/shared/types/action.types';
import { revalidatePath } from 'next/cache';
import type { TodoStatus } from '../types/todo.types';
import { validateTodoInput } from '../utils/todoValidation';

export async function addTodoAction(
    prevState: ActionState,
    formData: FormData,
): Promise<ActionState> {
    const title = (formData.get('title') as string) ?? '';
    const content = (formData.get('content') as string) ?? '';

    const { user } = await getCurrentUser();
    if (!user) {
        return {
            success: false,
            message: 'Sign in to add todos.',
        };
    }

    // 필드별 유효성 검사
    const errors = validateTodoInput({ title, content });

    if (Object.keys(errors).length > 0) {
        return {
            success: false,
            errors,
        };
    }

    const supabase = createServerClient();

    // 할일 등록
    const { data: todo, error: todoError } = await supabase
        .from('todos')
        .insert({
            status: 'PROGRESS',
            title,
            content,
            user_id: user.id,
            user_name: user.name,
        })
        .select('id')
        .single();

    if (todoError) {
        return {
            success: false,
            message: `Could not add the todo: ${todoError.message}`,
        };
    }

    revalidatePath('/', 'page');

    return {
        success: true,
        message: 'Todo added.',
        data: { id: todo.id },
    };
}

export async function changeTodoStatus(
    id: string,
    status: TodoStatus,
): Promise<void> {
    const { user } = await getCurrentUser();
    if (!user) {
        throw new Error('Not signed in.');
    }

    const supabase = createServerClient();

    const { data, error } = await supabase
        .from('todos')
        .update({
            status,
            updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .select('id')
        .single();

    if (error || !data) {
        throw new Error(
            error?.message ??
                `Todo not found, or it is not yours. ID: ${id}`,
        );
    }

    // 목록 캐시를 무효화해 최신 상태가 props로 내려가게 함
    revalidatePath('/', 'page');
}

export async function deleteTodoAction(id: string): Promise<void> {
    const { user } = await getCurrentUser();
    if (!user) throw new Error('Not authenticated.');

    const supabase = createServerClient();
    const { error } = await supabase
        .from('todos')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', user.id)
        .is('deleted_at', null);

    if (error) throw new Error(error.message);
    revalidatePath('/', 'page');
}