import type { AddTodoInput, ChangeTodoInput } from '../types/todo.types';

export function validateTodoInput(
    input: AddTodoInput | ChangeTodoInput,
): Record<string, string> {
    const errors: Record<string, string> = {};

    if ('id' in input && (!input.id || !input.id.trim())) {
        errors.id = 'That todo id is not valid.';
    }

    if (!input.title || !input.title.trim()) {
        errors.title = 'Give the todo a title first.';
    }

    // 에디터가 비어 있어도 '<p></p>' 같은 HTML이 오므로 태그를 제거한 순수 텍스트로 검사
    // const plainContent = (input.content ?? '').replace(/<[^>]*>/g, '').trim();
    // if (!plainContent) {
    //     errors.content = 'Add a short description too.';
    // }

    return errors;
}
