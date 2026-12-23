# Merry Christmas — 추억 트리

기존 크리스마스 웹앱의 14번째 수정본을 독립 배포할 수 있게 구성했습니다. Figma 기반 이미지, 서체, 모바일 레이아웃, 애니메이션, 8종 편지지와 3개 장식 테스트 모드는 그대로 사용합니다.

## 배포하기 (웹 브라우저만 있으면 됩니다)

### 1. GitHub 저장소에 소스 올리기
1. https://github.com/new 에서 로그인하고 `merry-christmas-tree`라는 새 저장소를 만듭니다.
2. 소스 공개가 필요하지 않다면 Private을 선택합니다. README 초기화를 선택해도 됩니다.
3. 받은 ZIP을 압축 해제한 후, 그 안의 파일 및 폴더를 저장소 최상위에 업로드합니다. ZIP 자체를 올리지 않습니다.
4. GitHub의 Add file → Upload files → Commit changes를 이용합니다.
5. 저장소의 루트에 `wrangler.jsonc`, `package.json`, `public/`, `worker/`가 보여야 합니다. 폴더 구조를 유지합니다.

### 2. Cloudflare Workers에 GitHub 연결하기
1. https://dash.cloudflare.com/ 에서 로그인합니다.
2. Workers & Pages → Create application → GitHub를 선택합니다.
3. GitHub 저장소를 연결하고 `merry-christmas-tree`를 선택합니다.
4. 아래처럼 설정합니다.
   - Worker name: `merry-christmas-tree` (wrangler.jsonc의 name과 동일해야 함)
   - Production branch: `main`
   - Root directory: 저장소 루트 (기본값)
   - Build command: 비워 두기 (이미 완성된 HTML/CSS/JS)
   - Deploy command: `npx wrangler deploy`
5. Save and Deploy를 누릅니다. 처음 배포할 때 `DB`라는 연결 이름의 D1 데이터베이스가 자동 생성되도록 설정되어 있습니다. 실제 테이블은 API가 최초 호출되면 자동 초기화됩니다.
6. 배포 완료 화면의 `https://merry-christmas-tree.<계정의-서브도메인>.workers.dev` 형식 URL을 복사하여 SNS에 게시합니다. 실제 서브도메인은 Cloudflare에서 확인하세요.

자동 데이터베이스 생성 권한 오류가 발생하면, Cloudflare의 D1에서 새 데이터베이스를 만든 뒤 해당 DB의 UUID와 이름을 `wrangler.jsonc`의 d1_databases에 추가하고 다시 배포하세요.

```json
"d1_databases": [{
  "binding": "DB",
  "database_name": "merry-christmas-tree-db",
  "database_id": "생성한 D1 데이터베이스 UUID"
}]
```

기존 Worker를 쓰고 싶다면 Worker 이름을 일치시켜야 합니다. 기존에 다른 앱이 동작하는 Worker 또는 데이터베이스를 덮어쓰지 않으려면 새 Worker와 새 DB로 배포하세요.

### 3. 테스트하기
- 배포 URL 뒤에 `/?demo=1`을 붙이면 3가지 랜덤 장식이 있는 테스트 트리를 볼 수 있습니다.
- 실제 주소의 트리 만들기 → 트리 이름 입력 → 공유 하기 → 복사된 링크를 다른 브라우저에서 열어 편지를 작성해 보세요.
- 트리 URL은 배포된 주소에 `?tree=<트리ID>`가 붙는 방식으로 자동 생성됩니다.
- 테스트 모드는 실제 DB에 편지를 저장하지 않습니다.

### 로컬 개발 (선택)
Node.js 22 이상이 설치된 컴퓨터의 압축을 푼 폴더에서:

```bash
npm install
npm run dev
```

개발 서버는 실행 시 표시된 URL을 사용하세요. 로컬 테스트 DB는 운영 DB와 분리됩니다. API 자동화 테스트는 다음처럼 별도 터미널에서 실행할 수 있습니다.

```bash
npm run dev -- --port 8793
# 별도 터미널
npm test
```

### 주의사항
- GitHub Pages의 정적 호스팅만으로는 다수 사용자의 편지 저장·공유를 처리할 수 없습니다. 이 프로젝트는 Cloudflare Workers와 D1을 함께 사용합니다.
- 이전 ChatGPT Site에서 생성한 트리 및 실제 편지는 포함되지 않으며 새 도메인에서는 새 트리를 만드는 방식입니다.
- 작성 중복은 원래 앱과 마찬가지로 쿠키와 정규화된 이름을 기준으로 방지합니다. 별도 회원가입이나 실제 본인 확인은 없습니다.
- 공유하는 트리 링크를 가진 사람은 장식과 편지 내용을 열 수 있습니다. 민감한 내용을 공개 링크로 공유하지 않도록 주의하세요.
- 실제 운영 URL은 사용자 계정에서 배포한 후에 발급됩니다. 무료 플랜 한도 및 이용 조건은 Cloudflare 계정에서 확인하세요.

## 디렉터리 구조
- `public/index.html`: 기존 화면
- `public/style.css`: 모바일 UI 및 모션
- `public/a/`: 기존 이미지와 글꼴
- `public/js/`: 기존 캡슐 및 장식 로직
- `worker/index.js`: 트리 생성, 조회 및 편지 저장 API
- `worker/schema.js`: DB 자동 초기화
- `wrangler.jsonc`: Cloudflare 배포 설정
- `tests/api.test.js`: 로컬 API 통합 테스트

참고:
- https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
- https://developers.cloudflare.com/workers/ci-cd/builds/
- https://developers.cloudflare.com/changelog/post/2025-10-24-automatic-resource-provisioning/
