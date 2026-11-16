'use client';

import { Button } from '@/shared/components/ui/button';
import Link from 'next/link';
import { useOptimistic, useTransition } from 'react';
import { changeTodoStatus } from '../actions/todo.actions';
import type { Todo, TodoStatus } from '../types/todo.types';
import TodoItems from './TodoItems';

interface TodoDashBoardProps {
    initialItems: Todo[];
}

interface OptimisticUpdateType {
    id: string;
    nextStatus: TodoStatus;
}

export default function TodoDashBoard({
    initialItems,
}: TodoDashBoardProps): React.JSX.Element {
    const [isPending, startTransition] = useTransition();

    // 서버가 내려준 props(initialItems)를 유일한 진실의 원천으로 사용합니다.
    // useState(initialItems)로 복사해 두면 최초 렌더 값만 쓰여서, 등록/삭제 후
    // 서버 데이터가 갱신돼도 화면이 옛 값에 머무르는 문제가 생깁니다.
    const [optimisticItems, setOptimisticItems] = useOptimistic(
        initialItems,
        (currentItems, { id, nextStatus }: OptimisticUpdateType) =>
            currentItems.map((item) =>
                item.id === id ? { ...item, status: nextStatus } : item,
            ),
    );

    const onClick = (id: string, status: TodoStatus) => {
        // 이미 동일한 상태인 경우 불필요한 요청 방지
        const currentItem = initialItems.find((item) => item.id === id);
        if (currentItem && currentItem.status === status) {
            return;
        }

        startTransition(async () => {
            // UI 즉시 반영(낙관적 상태로 선반영)
            setOptimisticItems({ id, nextStatus: status });
            try {
                // 서버에 상태 반영 (액션이 revalidatePath로 최신 props를 내려줌)
                await changeTodoStatus(id, status);
            } catch (error) {
                // 실패 시 startTransition이 종료 되면서 initialItems(원래 상태)로 자동 롤백됨
                console.error('상태 변경 실패:', error);
                alert(
                    '할일 상태 변경에 실패하였습니다. 잠시 후 다시 시도하세요.',
                );
            }
        });
    };

    return (
        <>
            <div className="border-b pb-3 mb-4 flex justify-between">
                <Link href="/todo/pin">
                    <Button variant="outline">찜한 작업</Button>
                </Link>
                <Link href="/todo/new">
                    <Button>할일 등록하기</Button>
                </Link>
            </div>
            {/* 백그라운드 동기화 상태 표시 */}
            {isPending && (
                <span className="text-sm text-muted-foreground animate-pulse">
                    서버와 동기화 중...
                </span>
            )}
            <div className="border-b p-4 m-4">
                <h2>준비중</h2>
                <TodoItems
                    status="READY"
                    items={optimisticItems}
                    onClick={onClick}
                />
            </div>
            <div className="border-b p-4 m-4">
                <h2>진행중</h2>
                <TodoItems
                    status="PROGRESS"
                    items={optimisticItems}
                    onClick={onClick}
                />
            </div>
            <div className="border-b p-4 m-4">
                <h2>완료</h2>
                <TodoItems
                    status="DONE"
                    items={optimisticItems}
                    onClick={onClick}
                />
            </div>
        </>
    );
}
