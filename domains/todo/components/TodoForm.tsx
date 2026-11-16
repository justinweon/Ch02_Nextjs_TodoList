'use client';

import {
    INITIAL_ACTION_STATE,
    type ActionState,
} from '@/shared/types/action.types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChangeEvent, useActionState, useState } from 'react';
import { addTodoAction } from '../actions/todo.actions';

interface TodoFormProps {
    // inline: the command line at the bottom of the board.
    // default: the standalone form on /todo/new.
    inline?: boolean;
}

interface FormState {
    title: string;
    content: string;
}

const emptyForm: FormState = { title: '', content: '' };

export default function TodoForm({
    inline = false,
}: TodoFormProps): React.JSX.Element {
    const router = useRouter();
    const [show, setShow] = useState(false);
    // Controlled inputs: what you typed stays put when the server rejects it.
    const [form, setForm] = useState(emptyForm);
    const onChange = (e: ChangeEvent<HTMLInputElement>) =>
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

    const [state, formAction, isPending] = useActionState(
        async (prev: ActionState, formData: FormData) => {
            const result = await addTodoAction(prev, formData);
            if (result.success) {
                setForm(emptyForm);
                // The board refreshes itself (the action revalidates "/");
                // the standalone page goes back to the board.
                if (!inline) router.replace('/');
            }
            return result;
        },
        INITIAL_ACTION_STATE,
    );

    const error =
        state.errors?.title ||
        state.errors?.content ||
        (!state.success && state.message) ||
        '';

    const fields = (
        <form
            action={formAction}
            className="void-form"
            noValidate
            autoComplete="off"
        >
            <input
                className="void-input"
                name="title"
                placeholder="Title"
                aria-label="Title"
                maxLength={32}
                value={form.title}
                onChange={onChange}
            />
            <input
                className="void-input"
                name="content"
                placeholder="What needs doing"
                aria-label="Description"
                maxLength={120}
                value={form.content}
                onChange={onChange}
            />
            <button className="void-pill" type="submit" disabled={isPending}>
                {isPending ? 'Adding...' : 'Add'}
            </button>
            {error && (
                <p className="void-err" role="alert">
                    {error}
                </p>
            )}
        </form>
    );

    if (inline) {
        return (
            <>
                <button
                    type="button"
                    aria-expanded={show}
                    onClick={() => setShow((prev) => !prev)}
                >
                    &gt; new todo_
                </button>
                {show && fields}
            </>
        );
    }

    return (
        <div className="void-page">
            <section className="void-card">
                <p className="void-link">* new todo</p>
                <h1>Launch a todo</h1>
                {fields}
                <p style={{ marginTop: 14 }}>
                    <Link href="/" className="void-link">
                        Back to the void
                    </Link>
                </p>
            </section>
        </div>
    );
}
