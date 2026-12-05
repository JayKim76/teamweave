# 팀위브 (TeamWeave)

플로우(`flow.team`)형 올인원 협업 UX에 **AI 업무 추출 · 위키 Q&A · OKR 자동 진척**을 결합한 AI-Native 협업 SaaS MVP입니다.

## 주요 기능
- **랜딩 & 요금제 (`/`)**: 5인 이하 무료, 최소 인원 제한 없는 Starter(6,900원/인), Pro(11,900원/인) 안내
- **올인원 협업 워크스페이스 (`/app`)**:
  - **5단계 업무 피드 & 칸반**: `요청` · `진행` · `피드백` · `완료` · `보류` 상태 관리 및 AI 회의록 업무 자동 추출
  - **팀 메신저**: 채널 채팅 및 메시지 원클릭 업무 카드 전환
  - **팀 위키 & AI Q&A**: 사내 규정/매뉴얼 작성 및 문서 근거 AI 질의응답
  - **OKR & AI 주간 리포트**: 연결된 업무 완료율에 따른 OKR 진척률 자동 계산 및 주간 보고서 생성

## 실행 방법
```bash
npm install
npm run dev
```

`http://localhost:3000`에서 실행됩니다.
`.env.example`을 참고해 `OPENAI_API_KEY` / `GEMINI_API_KEY` 및 Supabase 키를 설정할 수 있으며, 미설정 시에도 내장 데모 엔진으로 모든 기능을 체험할 수 있습니다.

## Supabase 연동 (Phase 1: 상태 영속화)

미설정 시 데이터는 로컬 JSON 파일(`.teamweave-data.json`, Vercel에서는 `/tmp`)에 저장되어 재배포하면 사라집니다. Supabase를 연결하면 전체 워크스페이스 상태가 `workspace_state` 테이블(JSONB)에 저장되어 유지됩니다.

1. Supabase 프로젝트 생성 후 SQL Editor에서 `supabase/schema.sql` 전체를 한 번 실행
2. 환경변수 설정: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (서버 전용 권장)
3. 재배포하면 첫 접속 시 시드 데이터가 자동 등록됩니다

## Phase 2: 행 단위 테이블 + Auth + RLS

1. SQL Editor에서 `supabase/phase2.sql` 실행 (Phase 2 테이블을 앱 id와 맞는 TEXT 기본키로 재생성 + `workspace_access` + RLS 정책)
2. 환경변수 설정: `TEAMWEAVE_STORAGE=tables` (행 단위 저장; 첫 조회 시 Phase 1 상태가 자동 이관됩니다), `TEAMWEAVE_AUTH=on` (로그인 강제)
3. 재배포 후 `/login`에서 첫 계정을 가입하면 기본 워크스페이스에 자동 참여됩니다

인증이 켜지면 `/app`과 `/api/*`(공개 위키·로그인 제외)는 세션 쿠키가 있어야 열리고, 워크스페이스 API는 Supabase 토큰 검증 + `workspace_access` 행 확인까지 통과해야 데이터를 돌려줍니다.
