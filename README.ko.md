<p align="center">
  <img src="docs/banner.svg" alt="Dotos: 우주를 떠다니는 할일" width="100%">
</p>

# \* dotos

[English](README.md) | **한국어**

> 모든 할일이 작은 행성이 되어 우주를 떠다니는 회원 전용 할일 관리 앱입니다.

Dotos는 React로 만든 할일 앱을 Next.js로 옮긴 프로젝트입니다. 할일은 사용자별로 Supabase에 저장하고, 페이지는 서버에서 렌더링하며, 화면은 검은 우주 하나로 구성했습니다.

| | |
|---|---|
| **배포 주소** | [ch02-nextjs-todo-list-giie.vercel.app](https://ch02-nextjs-todo-list-giie.vercel.app) |
| **기술 스택** | Next.js 16 (App Router), React 19, TypeScript, Supabase (Auth + Postgres), Zustand, Tailwind CSS 4 |

## 🪐 할 수 있는 것

- **행성.** 할일 하나가 행성 하나로 떠다닙니다. 행성의 `R`, `O`, `D`를 누르면 준비중(Ready), 진행중(Ongoing), 완료(Done)로 바뀝니다.
- **탭.** `All`, `Ready`, `Ongoing`, `Done`, `Likes`가 있습니다. 탭을 누르면 해당 행성들이 2초 동안 가운데로 모입니다.
- **펑.** 완료한 할일은 펑 하고 사라집니다. `Done` 탭을 누르면 잠깐 다시 나타납니다.
- **열기, 찜, 삭제.** 행성을 누르면 크게 열립니다. 하트를 누르면 `Likes` 탭에 고정됩니다.
- **외계인.** 화면 아래를 걸어 다니며, 누르면 로그인, 회원가입, 로그아웃 창이 열립니다.

## 🛰️ 백엔드 구성

별도의 백엔드 서버는 없습니다. **Supabase**(데이터베이스와 계정)와 **Next.js 안의 서버 코드**가 백엔드 역할을 합니다.

```mermaid
flowchart LR
    B[브라우저] -->|모든 요청| M[middleware.ts]
    M -->|비로그인| S[/sign_in/]
    M -->|로그인| P[서버 컴포넌트]
    P -->|조회| DB[(Supabase Postgres)]
    B -->|폼 제출, 클릭| A[서버 액션]
    A -->|추가 / 수정| DB
    M -. 세션 확인 .-> AU[Supabase Auth]
    A -. 로그인 / 가입 / 로그아웃 .-> AU
```

**계정과 세션.** 회원가입, 로그인, 로그아웃은 Supabase Auth를 호출하는 서버 액션입니다. 세션은 `@supabase/ssr`이 쿠키에 보관합니다. `middleware.ts`가 모든 요청에서 사용자를 검증하고, 로그인하지 않은 방문자를 `/sign_in`으로 보냅니다.

**데이터베이스.** Postgres 테이블 두 개를 사용합니다.

| 테이블 | 컬럼 |
|---|---|
| `profiles` | `id` (Auth 사용자 id), `name`, `created_at`, `updated_at`, `deleted_at` |
| `todos` | `id`, `user_id`, `user_name`, `status` (`READY`, `PROGRESS`, `DONE`), `title`, `content`, `created_at`, `updated_at`, `deleted_at` |

삭제는 소프트 삭제입니다. `deleted_at`에 시간을 기록하고, 모든 조회에서 그 행을 제외합니다. `todos`에는 행 단위 보안(RLS)을 적용해서, 각 사용자는 `user_id = auth.uid()`인 행에만 접근할 수 있습니다.

**조회.** `domains/*/queries`의 쿼리는 서버에서만 실행되고, 항상 로그인한 사용자 기준으로 걸러 냅니다. `getCurrentUser`는 React `cache`로 감싸서, 한 번의 요청에서 세션을 한 번만 확인합니다.

**쓰기.** `domains/*/actions`의 서버 액션(`addTodoAction`, `changeTodoStatus`, `deleteTodoAction`)은 사용자를 다시 확인하고, 입력값을 검증한 뒤 Supabase에 저장하고 페이지를 갱신합니다.

## 🌌 렌더링 방식 선택

**원칙: 데이터는 서버에서 가져오고, 상호작용은 브라우저에서 처리합니다.**

| 대상 | 실행 위치 | 이유 |
|---|---|---|
| `page.tsx`, `TodoDetails`, `AlienHost` | 서버 컴포넌트 | 세션과 데이터베이스를 읽고, 완성된 HTML을 보냅니다. |
| `TodoDashBoard`, `TodoPlanet`, `Alien`, `StarField` | 클라이언트 컴포넌트 | 상태, 포인터 이벤트, 애니메이션 프레임이 필요합니다. |

- **스트리밍.** 레이아웃에 `Suspense` 경계가 두 개 있습니다. 별은 바로 나타나고, 외계인과 페이지는 준비되는 대로 따로 도착합니다.
- **낙관적 업데이트.** 상태 변경에 `useOptimistic`을 사용해서, 누르는 즉시 반영되고 저장에 실패하면 원래대로 돌아갑니다.
- **상태 밖에서 처리하는 애니메이션.** 행성의 위치는 `ref`에 두고 `requestAnimationFrame` 루프 하나로 움직입니다. 루프는 effect의 클린업에서 멈춥니다.
- **네 가지 목록 상태.** 로딩, 오류(`error.tsx`), 빈 목록, 행성 목록을 모두 처리합니다.

## 🧭 라우트

| 경로 | 용도 |
|---|---|
| `/` | 보드 |
| `/todo/[id]/view` | 할일 하나를 크게 보여 주는 상세 화면 (동적 라우트) |
| `/todo/new` | 새 할일 등록 화면 |
| `/todo/pin` | `/?tab=likes`로 이동 |
| `/sign_in`, `/sign_up` | 외계인의 로그인, 회원가입 창 |

코드는 `domains/` 아래에 기능별로 묶었고, 규칙은 하나입니다. **queries는 읽고, actions는 쓰고, components는 그립니다.**

## 🚀 실행 방법

```bash
npm install
```

프로젝트 루트에 `.env.local` 파일을 만들고 Supabase 값을 넣습니다. 이 파일은 커밋하지 않습니다.

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

```bash
npm run dev
```

http://localhost:3000 을 열고 외계인을 눌러 로그인합니다.
