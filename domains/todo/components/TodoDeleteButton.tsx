'use client';

import { emitBurst } from '@/shared/lib/voidFx';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteTodoAction } from '../actions/todo.actions';
import { usePinStore } from '../store/usePinStore';

interface TodoDeleteButtonProps {
    id: string;
    // Lets the board close the opened planet once the todo is gone.
    onDeleted?: () => void;
}

export default function TodoDeleteButton({
    id,
    onDeleted,
}: TodoDeleteButtonProps): React.JSX.Element {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    // First press arms the button, second press deletes. No browser dialog needed.
    const [armed, setArmed] = useState(false);
    const removePin = usePinStore((state) => state.remove);

    const onDelete = () => {
        if (!armed) {
            setArmed(true);
            return;
        }

        startTransition(async () => {
            try {
                await deleteTodoAction(id);
                // The like lives in this browser (localStorage), so clear it here too.
                removePin(id);
                emitBurst(window.innerWidth / 2, window.innerHeight / 2);
                onDeleted?.();
                router.replace('/');
            } catch (error) {
                console.error('Delete failed:', error);
                setArmed(false);
                alert('Could not delete this todo. Try again in a moment.');
            }
        });
    };

    return (
        <button type="button" disabled={isPending} onClick={onDelete}>
            {isPending
                ? 'Deleting...'
                : armed
                  ? 'Press again to delete'
                  : 'Delete'}
        </button>
    );
}
