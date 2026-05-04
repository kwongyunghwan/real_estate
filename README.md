# 🏠 부동산 모니터

네이버 부동산, 직방, 피터팬의 좋은 방 구해요에서 실시간으로 매물을 수집하고 모니터링하는 개인 서비스입니다.

## 주요 기능

- **실시간 모니터링**: Supabase Realtime을 통해 새 매물이 등록되면 즉시 화면에 표시
- **통합 검색**: 네이버, 직방, 피터팬 3개 사이트 통합 크롤링
- **필터링**: 출처, 거래유형, 가격, 면적, 층수별 필터
- **PWA 지원**: 모바일 홈 화면에 추가하여 앱처럼 사용 가능
- **다크 모드**: 기본 다크 테마 적용
- **30분 자동 크롤링**: Railway에서 자동으로 30분마다 신규 매물 수집

---

## 프로젝트 구조

```
real_estate/
├── frontend/          # Next.js 14 프론트엔드 (Vercel 배포)
├── crawler/           # Python 크롤러 (Railway 배포)
├── supabase/          # DB 마이그레이션 SQL
└── .env.example       # 환경변수 예시
```

---

## 로컬 개발 환경 설정

### 사전 준비

- Node.js 18+
- Python 3.12+
- Supabase 계정 (무료)

### 1. 저장소 클론

```bash
git clone <this-repo>
cd real_estate
```

### 2. Frontend 설치 및 실행

```bash
cd frontend

# 의존성 설치
npm install

# 환경변수 설정
cp ../.env.example .env.local
# .env.local 파일을 열어 Supabase 값 입력

# 개발 서버 실행
npm run dev
```

브라우저에서 http://localhost:3000 접속

### 3. Crawler 설치 및 실행

```bash
cd crawler

# Python 가상환경 생성 (권장)
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 의존성 설치
pip install -r requirements.txt

# Playwright 브라우저 설치
playwright install chromium

# 환경변수 설정
cp ../.env.example .env
# .env 파일을 열어 SUPABASE_URL, SUPABASE_SERVICE_KEY 입력

# 크롤러 실행 (단일 실행)
python main.py

# 특정 지역 크롤링
python main.py 강남구 monthly

# 스케줄러 실행 (30분마다 자동 실행)
python scheduler.py
```

---

## Supabase 설정

### 1. Supabase 프로젝트 생성

1. [supabase.com](https://supabase.com) 접속 후 회원가입
2. "New Project" 클릭하여 새 프로젝트 생성
3. 프로젝트 이름과 데이터베이스 비밀번호 설정

### 2. 마이그레이션 실행

Supabase 대시보드 > SQL Editor에서 아래 파일 내용을 붙여넣고 실행:

```
supabase/migrations/001_initial.sql
```

또는 Supabase CLI 사용:

```bash
# Supabase CLI 설치
npm install -g supabase

# 마이그레이션 적용
supabase db push
```

### 3. Realtime 활성화

Supabase 대시보드 > Database > Replication에서 `properties` 테이블의 Realtime을 활성화하거나, SQL Editor에서 실행:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE properties;
```

### 4. API 키 확인

Supabase 대시보드 > Project Settings > API에서:
- `Project URL` → `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL`
- `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `service_role` key → `SUPABASE_SERVICE_KEY` (절대 외부 노출 금지!)

---

## Vercel 배포 (프론트엔드)

### 1. Vercel CLI 사용

```bash
cd frontend
npm install -g vercel
vercel deploy
```

### 2. Vercel 대시보드 사용

1. [vercel.com](https://vercel.com) 접속
2. "New Project" > GitHub 저장소 연결
3. Root Directory를 `frontend`로 설정
4. Environment Variables 추가:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Deploy 클릭

---

## Railway 배포 (크롤러)

### 1. Railway 계정 설정

1. [railway.app](https://railway.app) 접속 후 GitHub 계정으로 로그인
2. "New Project" > "Deploy from GitHub repo" 선택

### 2. 서비스 설정

1. 저장소 연결 후 Root Directory를 `crawler`로 설정
2. Environment Variables 추가:
   - `SUPABASE_URL`: Supabase 프로젝트 URL
   - `SUPABASE_SERVICE_KEY`: Supabase service role key
3. Railway가 자동으로 `Dockerfile`을 감지하여 빌드

### 3. 배포 확인

Railway 대시보드에서 로그 확인:
```
Scheduler initialized. Running every 30 minutes.
Running initial crawl now...
```

---

## 환경변수 목록

| 변수명 | 설명 | 사용처 |
|--------|------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL | Frontend |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon 키 (공개) | Frontend |
| `SUPABASE_URL` | Supabase 프로젝트 URL | Crawler |
| `SUPABASE_SERVICE_KEY` | Supabase service role 키 (비밀) | Crawler |

---

## 기술 스택

### Frontend
- **Next.js 14** (App Router)
- **React 18**
- **TypeScript**
- **Tailwind CSS**
- **@supabase/supabase-js** (Realtime 구독)
- **next-pwa** (PWA 지원)
- **lucide-react** (아이콘)

### Crawler
- **Python 3.12**
- **Playwright** (브라우저 자동화)
- **supabase-py** (DB 연동)
- **schedule** (크론 스케줄링)
- **loguru** (로깅)

### Infrastructure
- **Supabase** (PostgreSQL + Realtime)
- **Vercel** (Frontend 호스팅)
- **Railway** (Crawler 호스팅)

---

## 주의사항

- 본 서비스는 개인 사용 목적으로 제작되었습니다.
- 크롤링은 해당 사이트의 이용약관을 확인 후 사용하세요.
- Supabase service role key는 절대 외부에 노출하지 마세요.
- 과도한 크롤링은 IP 차단으로 이어질 수 있습니다.

---

## 라이선스

MIT License - 개인 사용 목적으로 자유롭게 사용 가능
