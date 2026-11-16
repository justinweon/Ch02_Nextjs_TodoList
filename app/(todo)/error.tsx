'use client';

// 이 라우트 그룹 안에서 던져진 오류를 잡는 경계입니다. (Header는 유지되고 본문만 대체됩니다.)
export default function TodoError({
    reset,
}: {
    error: Error;
    reset: () => void;
}): React.JSX.Element {
    return (
        <div className="p-4">
            <p>할일을 불러오지 못했습니다.</p>
            <button type="button" onClick={reset} className="underline">
                다시 시도
            </button>
        </div>
    );
}
