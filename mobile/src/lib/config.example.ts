// 이 파일을 config.ts 로 복사하고 키를 채우세요:  cp config.example.ts config.ts
// config.ts 는 .gitignore 에 의해 커밋되지 않습니다.
//
// ⚠️ Phase 1 한정: 앱에서 Anthropic API 를 직접 호출하므로 키가 클라이언트에 노출됩니다.
//    Phase 3 에서 키를 숨기는 얇은 중계 백엔드로 전환합니다 (CLAUDE.md). 로컬 테스트용으로만 사용.
export const ANTHROPIC_API_KEY = 'sk-ant-...';

// 비전 평가 모델. 비용/속도 우선이면 'claude-sonnet-4-6'.
export const MODEL = 'claude-opus-4-8';
