import type { TodoStatus } from '../types/todo.types';

// 서버/클라이언트 컴포넌트가 함께 쓰는 순수 상수입니다.
// 'use client' 파일 안에 두면 서버 컴포넌트에서 값을 읽을 수 없으므로 별도 파일로 분리합니다.
export const TODO_STATUS_MAP: Record<TodoStatus, string> = {
    READY: '준비중',
    PROGRESS: '진행중',
    DONE: '완료',
};

export const STATUS_ENTRIES = Object.entries(TODO_STATUS_MAP) as [
    TodoStatus,
    string,
][];
