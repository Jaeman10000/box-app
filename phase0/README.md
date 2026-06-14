# Phase 0 — 평가 엔진 검증

CLAUDE.md의 핵심: **"여기서 승부가 난다."** 앱이 멋져도 판정이 시시하면 끝.
이 폴더는 서버·앱 없이 **로컬 파이썬 스크립트로 심사위원 프롬프트 2종(매운맛/순한맛)을 반복 검증**하기 위한 것.

## 빠른 시작

```bash
cd phase0
python -m venv .venv && source .venv/Scripts/activate   # Windows Git Bash
pip install -r requirements.txt

cp .env.example .env          # 그리고 .env 에 ANTHROPIC_API_KEY 채우기

# 전신사진 1장 → test_images/full_body/
# 아이템 이미지들 → test_images/items/

python evaluate.py            # 매운맛 + 순한맛 둘 다 출력
```

## 옵션

```bash
python evaluate.py --tone spicy        # 매운맛만
python evaluate.py --tone mild         # 순한맛만
python evaluate.py --save              # results/ 에 JSON도 저장
python evaluate.py --model claude-sonnet-4-6   # 더 싸고 빠르게
python evaluate.py --full-body test_images/full_body/me.jpg --items test_images/items
```

## 폴더 구조

```
phase0/
├── evaluate.py        # 메인 스크립트 (이미지 → Vision → JSON, 카드 미리보기)
├── prompts.py         # 심사위원 페르소나 (BASE + 매운맛/순한맛 다이얼) ← 여기 제일 많이 손댐
├── requirements.txt
├── .env.example
├── test_images/
│   ├── full_body/     # 전신사진 1장 (여러 장이면 첫 파일 사용)
│   └── items/         # 아이템 이미지 여러 장
└── results/           # --save 시 JSON 저장 (git 무시)
```

## 출력 JSON 스키마 (확정 — CLAUDE.md)

```json
{
  "tone": "spicy",
  "score": 7,
  "tier": "감각 합격",
  "one_liner": "한 줄 판정...",
  "items": [{ "name": "와이드 슬랙스", "score": 8, "comment": "..." }],
  "alternative": "상의를 한 톤 어둡게 가면 코히런스가 살아납니다."
}
```
- 점수는 **0~10**(바이럴 클립 "순한맛 7 → 매운맛 4" 포맷). `evaluate.py` 의 `SCALE`.
- `tier` 는 **점수→라벨 매핑(`TIER_LADDER`)으로 코드에서 강제** → 카드 라벨 일관성. 모델은 점수만 매김.
- `score` / 톤은 **tool-use 로 강제**되므로 JSON 파싱 깨질 일 없음 (CLAUDE.md "JSON 안 깨지나" 해소).

### 티어 사다리 (`evaluate.py` `TIER_LADDER`)
`9~10 런웨이 직행 · 8 거리의 셀럽 · 7 감각 합격 · 6 무난 통과 · 5 분발 요망 · 4 옷장 점검 필요 · 3 스타일 응급실 · 0~2 긴급 구조 요청`

## 검증 체크리스트 (사진 10~20세트 돌리며)

- [ ] 판정이 **납득**되나? (점수 근거가 5축 — 비율/색/소재/코히런스/핏밸런스 — 에서 읽히나)
- [ ] 매운맛이 **진짜 맵나?** (공유하고 싶은 한 줄인가)
- [ ] **잘 입은 핏엔 높은 점수**를 주나? (억지 디스 = 신뢰 상실)
- [ ] 외모/체형 비하 **선을 넘지 않나?** (핏·안목만)
- [ ] 존댓말 + 유머 **보이스가 일관**되나? (매운맛↔순한맛이 같은 인물로 읽히나)

> 산출물: 검증된 프롬프트 2개(`prompts.py`) + 확정 JSON 스키마(`evaluate.py`의 `JUDGEMENT_TOOL`).
> 이게 끝나면 Phase 1(Expo 앱 셸)로.
