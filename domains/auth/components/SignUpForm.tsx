'use client';

import { INITIAL_ACTION_STATE } from '@/shared/types/action.types';
import { useVoidStore } from '@/shared/store/useVoidStore';
import { useRouter } from 'next/navigation';
import { ChangeEvent, useActionState, useEffect, useState } from 'react';
import { signUpAction } from '../actions/signup.actions';

interface FormType {
    email: string;
    name: string;
}

const initialForm: FormType = { email: '', name: '' };

export default function SignUpForm(): React.JSX.Element {
    const router = useRouter();
    const setAuthOpen = useVoidStore((state) => state.setAuthOpen);

    const [state, formAction, isPending] = useActionState(
        signUpAction,
        INITIAL_ACTION_STATE,
    );

    // Name and email are controlled so they survive a failed attempt; passwords are not kept.
    const [form, setForm] = useState(initialForm);
    const onChange = (e: ChangeEvent<HTMLInputElement>) =>
        setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

    useEffect(() => {
        if (state.success) {
            setAuthOpen(false);
            router.push('/');
            router.refresh();
        }
    }, [state.success, router, setAuthOpen]);

    return (
        <form action={formAction} noValidate autoComplete="off">
            {state.message && !state.success && (
                <p className="e" role="alert">
                    {state.message}
                </p>
            )}
            <input
                className="f"
                type="text"
                name="name"
                placeholder="Name"
                aria-label="Name"
                value={form.name}
                onChange={onChange}
            />
            {state.errors?.name && <p className="e">{state.errors.name}</p>}
            <input
                className="f"
                type="email"
                name="email"
                placeholder="Email"
                aria-label="Email"
                value={form.email}
                onChange={onChange}
            />
            {state.errors?.email && <p className="e">{state.errors.email}</p>}
            <input
                className="f"
                type="password"
                name="password"
                placeholder="Password"
                aria-label="Password"
            />
            {state.errors?.password && (
                <p className="e">{state.errors.password}</p>
            )}
            <input
                className="f"
                type="password"
                name="passwordConfirm"
                placeholder="Confirm password"
                aria-label="Confirm password"
            />
            {state.errors?.passwordConfirm && (
                <p className="e">{state.errors.passwordConfirm}</p>
            )}
            <button className="go" type="submit" disabled={isPending}>
                {isPending ? 'Creating...' : 'Create account'}
            </button>
        </form>
    );
}
