// 이 파일을 config.ts 로 복사하고 키를 채우세요:  cp config.example.ts config.ts
// config.ts 는 .gitignore 에 의해 커밋되지 않습니다.

// Phase 3+: 앱은 이 백엔드를 통해 Claude 를 호출합니다 (API 키는 서버 환경변수로만).
export const SERVER_URL = 'https://box-app-server-production.up.railway.app';

// RevenueCat 공개 SDK 키 (플랫폼별). RevenueCat 콘솔 → Project Settings → API Keys.
// ⚠️ 여기 들어가는 건 "공개 키"(appl_/goog_)지 비밀 키가 아닙니다. 클라이언트 노출 정상.
export const REVENUECAT_IOS_API_KEY = 'appl_...';
export const REVENUECAT_ANDROID_API_KEY = 'goog_...';
