import AuthGate from '@/domains/auth/components/AuthGate';

export default function SignInPage(): React.JSX.Element {
    return <AuthGate mode="signin" />;
}
