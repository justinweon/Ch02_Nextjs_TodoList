import Link from 'next/link';
import { TODO_STATUS_MAP } from '../constants/todo.constants';
import type { Todo } from '../types/todo.types';
import TodoDeleteButton from './TodoDeleteButton';

interface TodoDetailsProp {
    todo: Todo;
}

// 서버 컴포넌트: 데이터를 받아 그리기만 하고, 상호작용(삭제)은 작은 클라이언트 컴포넌트에 맡깁니다.
export default function TodoDetails({
    todo,
}: TodoDetailsProp): React.JSX.Element {
    return (
        <article>
            <h1 className="text-xl font-bold mb-2">{todo.title}</h1>
            <p className="text-sm text-gray-500 mb-4">
                {TODO_STATUS_MAP[todo.status]} · {todo.createdAt?.slice(0, 10)}
            </p>
            {/* 에디터(Tiptap)가 만든 HTML이며, 본인의 데이터만 조회되므로 정화(sanitize)는 생략 */}
            <div dangerouslySetInnerHTML={{ __html: todo.content }} />
            <div className="mt-6 flex items-center gap-4">
                <Link href="/" className="underline">
                    목록으로
                </Link>
                <TodoDeleteButton id={todo.id} />
            </div>
        </article>
    );
}
