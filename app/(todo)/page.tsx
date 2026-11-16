import TodoDashBoard from '@/domains/todo/components/TodoDashBoard';
import { toVoidTab } from '@/domains/todo/constants/todo.constants';
import { getTodos } from '@/domains/todo/queries/getTodos.query';
import { connection } from 'next/server';

export const instant = false;

interface TodoPageProps {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

// Server component: fetches the signed-in user's todos on the server and hands
// them to the interactive board. `?tab=likes` (used by /todo/pin) preselects a tab.
export default async function TodoPage({
    searchParams,
}: TodoPageProps): Promise<React.JSX.Element> {
    // Todos depend on the session cookie, so render at request time.
    await connection();
    const [initialItems, params] = await Promise.all([getTodos(), searchParams]);

    return (
        <TodoDashBoard
            initialItems={initialItems}
            initialTab={toVoidTab(params.tab)}
        />
    );
}
