import Link from 'next/link';
import { STATUS_ENTRIES } from '../constants/todo.constants';
import type { Todo } from '../types/todo.types';
import { planetLook, toPlainText } from '../utils/planetLook';
import PlanetArt from './PlanetArt';
import TodoDeleteButton from './TodoDeleteButton';

interface TodoDetailsProp {
    todo: Todo;
}

// Server component: the detail page (/todo/[id]/view) shows one planet, enlarged
// and standing still. Only the delete button needs the browser, so only that
// small piece is a client component.
export default function TodoDetails({
    todo,
}: TodoDetailsProp): React.JSX.Element {
    const look = planetLook(todo.id);

    return (
        <div className="void-page">
            <article
                className={`pl static open${todo.status === 'DONE' ? ' done' : ''}`}
            >
                <PlanetArt id={todo.id} kind={look.kind} />
                <div className="tx">
                    <div className="m">
                        * todo {todo.id.slice(0, 4)} ·{' '}
                        {todo.createdAt?.slice(0, 10)}
                    </div>
                    <h1 className="h">{todo.title}</h1>
                    {/* Shown as plain text, so stored HTML is never injected into the page. */}
                    <p className="d">{toPlainText(todo.content)}</p>
                    <div className="s">
                        {STATUS_ENTRIES.map(([value, label], index) => (
                            <span key={value}>
                                {index > 0 && '/ '}
                                <span
                                    className={
                                        value === todo.status ? 'on' : undefined
                                    }
                                >
                                    {label}
                                </span>
                            </span>
                        ))}
                    </div>
                    <div className="x">
                        <Link href="/">Back to the void</Link>
                        <TodoDeleteButton id={todo.id} />
                    </div>
                </div>
            </article>
        </div>
    );
}
