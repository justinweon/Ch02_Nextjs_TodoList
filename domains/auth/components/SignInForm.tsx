'use client';

import { INITIAL_ACTION_STATE } from '@/shared/types/action.types';
import { useVoidStore } from '@/shared/store/useVoidStore';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChangeEvent, useActionState, useEffect, useState } from 'react';
import { signInAction } from '../actions/login.action';

export default function SignInForm(): React.JSX.Element {
    const router = useRouter();
    const searchParams = useSearchParams();
    const setAuthOpen = useVoidStore((state) => state.setAuthOpen);

    // Only allow paths inside this app, never an outside address such as //evil.com.
    const rawRedirect = searchParams.get('redirectUrl') || '/';
    const redirectUrl =
        rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
            ? rawRedirect
            : '/';

    const [state, formAction, isPending] = useActionState(
        signInAction,
        INITIAL_ACTION_STATE,
    );

    // Email is controlled so it survives a failed attempt; the password is not kept.
    const [email, setEmail] = useState('');
    const onEmailChange = (e: ChangeEvent<HTMLInputElement>) =>
        setEmail(e.target.value);

    useEffect(() => {
        if (state.success) {
            setAuthOpen(false);
            router.push(redirectUrl);
            router.refresh();
        }
    }, [state.success, redirectUrl, router, setAuthOpen]);

    return (
        <form action={formAction} noValidate autoComplete="off">
            {state.message && !state.success && (
                <p className="e" role="alert">
                    {state.message}
                </p>
            )}
            <input
                className="f"
                type="email"
                name="email"
                placeholder="Email"
                aria-label="Email"
                value={email}
                onChange={onEmailChange}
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
            <button className="go" type="submit" disabled={isPending}>
                {isPending ? 'Entering...' : 'Enter the void'}
            </button>
        </form>
    );
}
