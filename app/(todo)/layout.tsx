import AlienHost from '@/shared/components/AlienHost';
import RocketCursor from '@/shared/components/RocketCursor';
import StarField from '@/shared/components/StarField';
import { Suspense } from 'react';

interface TodoLayoutProps {
    children: React.ReactNode;
}

// The void shell shared by every page: stars, rocket cursor and the alien.
// The static parts render immediately; the two parts that read the session
// (the alien and the page itself) stream in behind their own Suspense boundaries.
export default function TodoLayout({
    children,
}: TodoLayoutProps): React.ReactNode {
    return (
        <div className="void">
            <StarField />
            <RocketCursor />
            <Suspense fallback={null}>
                <AlienHost />
            </Suspense>
            <Suspense fallback={<p className="void-say">Scanning the void...</p>}>
                <main>{children}</main>
            </Suspense>
        </div>
    );
}
