import AuthGate from '@/domains/auth/components/AuthGate';

export default function SignUpPage(): React.JSX.Element {
    return <AuthGate mode="signup" />;
}
