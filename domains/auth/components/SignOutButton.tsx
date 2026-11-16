'use client';

import { logoutAction } from '@/domains/auth/actions/logout.action';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function SignOutButton(): React.JSX.Element {
    const router = useRouter();
    const [isSigningOut, setIsSigningOut] = useState(false);

    const onLogout = async () => {
        setIsSigningOut(true);
        const result = await logoutAction();
        if (result.success) {
            router.push('/');
            router.refresh();
        } else {
            alert(result.message || 'Could not log out. Try again.');
            setIsSigningOut(false);
        }
    };

    return (
        <button
            type="button"
            className="go"
            disabled={isSigningOut}
            onClick={onLogout}
        >
            {isSigningOut ? 'Logging out...' : 'Log out'}
        </button>
    );
}
