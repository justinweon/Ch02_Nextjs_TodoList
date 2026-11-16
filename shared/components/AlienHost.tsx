import Alien from '@/domains/auth/components/Alien';
import { getCurrentUser } from '@/domains/auth/queries/getCurrentUser.query';
import { connection } from 'next/server';

// Server component: reads the session on the server and hands only the name
// to the interactive alien (a client component).
export default async function AlienHost(): Promise<React.JSX.Element> {
    // The session lives in cookies, so this must render per request.
    await connection();
    const { user } = await getCurrentUser();

    return <Alien userName={user?.name ?? null} />;
}
