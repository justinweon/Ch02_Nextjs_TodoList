'use client';

import { Button } from '@/shared/components/ui/button';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { deleteTodoAction } from '../actions/todo.actions';
import { usePinStore } from '../store/usePinStore';

interface TodoDeleteButtonProps {
    id: string;
}

export default function TodoDeleteButton({
    id,
}: TodoDeleteButtonProps): React.JSX.Element {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const removePin = usePinStore((state) => state.remove);

    const onDelete = () => {
        if (!confirm('이 할일을 삭제할까요?')) return;

        startTransition(async () => {
            try {
                await deleteTodoAction(id);
                // 브라우저(localStorage)에 남은 찜 데이터도 함께 정리
                removePin(id);
                router.replace('/');
            } catch (error) {
                console.error('삭제 실패:', error);
                alert('삭제에 실패했습니다. 잠시 후 다시 시도하세요.');
            }
        });
    };

    return (
        <Button variant="outline" disabled={isPending} onClick={onDelete}>
            {isPending ? '삭제 중...' : '삭제'}
        </Button>
    );
}
