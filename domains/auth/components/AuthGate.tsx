'use client';

import { useVoidStore } from '@/shared/store/useVoidStore';
import Link from 'next/link';
import { useEffect } from 'react';
import SignInForm from './SignInForm';
import SignUpForm from './SignUpForm';

interface AuthGateProps {
    mode: 'signin' | 'signup';
}

// What a signed-out visitor sees: an empty void and a hint.
// Clicking the alien flips `authOpen`, which reveals the panel with the right form.
// Sign in and Register stay separate routes (/sign_in, /sign_up); the tabs are links.
export default function AuthGate({ mode }: AuthGateProps): React.JSX.Element {
    const authOpen = useVoidStore((state) => state.authOpen);
    const setAuthOpen = useVoidStore((state) => state.setAuthOpen);

    useEffect(() => {
        if (!authOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setAuthOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [authOpen, setAuthOpen]);

    if (!authOpen) {
        return (
            <p className="void-say">
                Signed out. Click the alien to{' '}
                {mode === 'signin' ? 'sign in' : 'register'}.
            </p>
        );
    }

    return (
        <div
            className="void-veil center"
            onClick={(e) => {
                if (e.target === e.currentTarget) setAuthOpen(false);
            }}
        >
            <div className="au" role="dialog" aria-modal="true" aria-label="Account">
                <div className="k">* who goes there</div>
                <h1 className="hd">
                    {mode === 'signin' ? 'Welcome back' : 'Join the crew'}
                </h1>
                <nav className="tg">
                    <Link
                        href="/sign_in"
                        aria-current={mode === 'signin' ? 'page' : undefined}
                    >
                        Sign in
                    </Link>
                    <Link
                        href="/sign_up"
                        aria-current={mode === 'signup' ? 'page' : undefined}
                    >
                        Register
                    </Link>
                </nav>
                {mode === 'signin' ? <SignInForm /> : <SignUpForm />}
                <div className="ft">
                    <button type="button" onClick={() => setAuthOpen(false)}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
