# -*- coding: utf-8 -*-
"""
Box Phase 0 — 평가 엔진 검증 스크립트

전신사진 1장 + 아이템 이미지들 → Claude Vision → 구조화 JSON 판정.
매운맛/순한맛 두 톤. JSON은 tool-use로 강제해서 절대 안 깨짐.

사용법:
    python evaluate.py                # 기본 폴더, 매운맛+순한맛 둘 다
    python evaluate.py --tone spicy   # 매운맛만
    python evaluate.py --tone mild    # 순한맛만
    python evaluate.py --full-body test_images/full_body/me.jpg --items test_images/items
    python evaluate.py --save         # 결과를 results/ 에 JSON 파일로도 저장

준비:
    1) pip install -r requirements.txt
    2) .env 만들기 (.env.example 복사) → ANTHROPIC_API_KEY 채우기
    3) test_images/full_body/ 에 전신사진 1장, test_images/items/ 에 아이템 이미지들
"""

import argparse
import base64
import json
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
import anthropic

from prompts import build_system_prompt, JUDGE_NAME

# Windows 콘솔(cp949)에서도 한글이 안 깨지게 stdout/stderr UTF-8 강제
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

load_dotenv()

# ─────────────────────────────────────────────────────────────
# 설정
# ─────────────────────────────────────────────────────────────
# 비용/속도가 중요하면 "claude-sonnet-4-6" 으로 바꾸세요. 미묘한 평론 품질은 opus가 위.
DEFAULT_MODEL = os.getenv("MODEL", "claude-opus-4-8")
SCALE = 10  # 점수 만점 (/10). 바이럴 클립의 "순한맛 7점 → 매운맛 4점" 포맷.

# 점수 → 티어 라벨. 코드에서 강제 부여 → 카드 라벨 일관성 (모델이 라벨을 즉흥으로 안 지음).
# (하한 점수, 라벨) — 높은 것부터.
TIER_LADDER = [
    (9, "런웨이 직행"),
    (8, "거리의 셀럽"),
    (7, "감각 합격"),
    (6, "무난 통과"),
    (5, "분발 요망"),
    (4, "옷장 점검 필요"),
    (3, "스타일 응급실"),
    (0, "긴급 구조 요청"),
]


def tier_for(score: int) -> str:
    """점수(0~10) → 티어 라벨."""
    for threshold, label in TIER_LADDER:
        if score >= threshold:
            return label
    return TIER_LADDER[-1][1]

ROOT = Path(__file__).parent
FULL_BODY_DIR = ROOT / "test_images" / "full_body"
ITEMS_DIR = ROOT / "test_images" / "items"
RESULTS_DIR = ROOT / "results"

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MEDIA_TYPES = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
}

# ─────────────────────────────────────────────────────────────
# 출력 JSON 스키마 (tool-use 로 강제 → JSON 절대 안 깨짐)
# CLAUDE.md 확정 스키마: score, tier, one_liner, items[], alternative, tone
# ─────────────────────────────────────────────────────────────
JUDGEMENT_TOOL = {
    "name": "submit_judgement",
    "description": "패션 핏 판정 결과를 구조화해 제출합니다.",
    "input_schema": {
        "type": "object",
        "properties": {
            "tone": {"type": "string", "enum": ["spicy", "mild"],
                     "description": "이번 판정의 톤"},
            "score": {"type": "integer", "minimum": 0, "maximum": SCALE,
                      "description": f"종합 점수 0~{SCALE}"},
            "one_liner": {"type": "string",
                          "description": "카드에 박힐 한 줄 판정. 짧고 강하게."},
            "items": {
                "type": "array",
                "description": "담긴 아이템별 평가",
                "items": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string", "description": "한국어로 추정한 아이템 이름"},
                        "score": {"type": "integer", "minimum": 0, "maximum": SCALE},
                        "comment": {"type": "string", "description": "이 아이템에 대한 한 줄 코멘트"},
                    },
                    "required": ["name", "score", "comment"],
                },
            },
            "alternative": {"type": "string",
                            "description": "실행 가능한 대안 1개. '이걸 이렇게/대신 이걸' 식."},
        },
        "required": ["tone", "score", "one_liner", "items", "alternative"],
    },
}


def encode_image(path: Path) -> dict:
    """이미지 파일 → Claude image content block (base64)."""
    ext = path.suffix.lower()
    media_type = MEDIA_TYPES.get(ext)
    if not media_type:
        raise ValueError(f"지원하지 않는 이미지 형식: {path.name}")
    data = base64.standard_b64encode(path.read_bytes()).decode("utf-8")
    return {
        "type": "image",
        "source": {"type": "base64", "media_type": media_type, "data": data},
    }


def list_images(folder: Path) -> list[Path]:
    if not folder.exists():
        return []
    return sorted(p for p in folder.iterdir()
                  if p.is_file() and p.suffix.lower() in IMAGE_EXTS)


def build_user_content(full_body: Path, items: list[Path]) -> list[dict]:
    """전신사진 + 아이템들을 라벨과 함께 하나의 user 메시지로 구성."""
    content: list[dict] = []

    content.append({"type": "text",
                    "text": "다음은 평가 대상 인물의 [전신사진]입니다. "
                            "이 사람의 신체·외모가 아니라 입은 옷의 핏과 안목만 평가하세요."})
    content.append(encode_image(full_body))

    if items:
        content.append({"type": "text",
                        "text": f"\n다음은 이 사람이 'Box'에 담은 [아이템 이미지] {len(items)}개입니다. "
                                "전신사진의 코디와 함께 고려해 평가하세요."})
        for i, item in enumerate(items, 1):
            content.append({"type": "text", "text": f"아이템 {i}: {item.name}"})
            content.append(encode_image(item))

    content.append({"type": "text",
                    "text": "\n위 핏을 평가하고 반드시 submit_judgement 도구로 결과를 제출하세요."})
    return content


def evaluate(client: anthropic.Anthropic, model: str, tone: str,
             full_body: Path, items: list[Path]) -> dict:
    """단일 톤 평가 → 검증된 dict 반환."""
    resp = client.messages.create(
        model=model,
        max_tokens=2000,
        system=build_system_prompt(tone),
        tools=[JUDGEMENT_TOOL],
        tool_choice={"type": "tool", "name": "submit_judgement"},  # JSON 강제
        messages=[{"role": "user", "content": build_user_content(full_body, items)}],
    )
    for block in resp.content:
        if block.type == "tool_use" and block.name == "submit_judgement":
            raw = dict(block.input)
            # 깔끔한 키 순서로 재구성 (+ 톤 고정, 티어 코드 강제 부여)
            return {
                "tone": tone,
                "score": raw["score"],
                "tier": tier_for(raw["score"]),
                "one_liner": raw["one_liner"],
                "items": raw["items"],
                "alternative": raw["alternative"],
            }
    raise RuntimeError("모델이 submit_judgement 도구를 호출하지 않았습니다.")


def print_card(result: dict) -> None:
    """콘솔에 카드 미리보기 + raw JSON 출력."""
    flame = "🌶️ 매운맛" if result["tone"] == "spicy" else "🍼 순한맛"
    bar = "─" * 46
    print(f"\n┌{bar}┐")
    print(f"  {flame}   |   {JUDGE_NAME}")
    print(f"  점수: {result['score']}/{SCALE}   [{result['tier']}]")
    print(f"  \"{result['one_liner']}\"")
    print(f"{bar}")
    for it in result["items"]:
        print(f"  · {it['name']} ({it['score']}/{SCALE}) — {it['comment']}")
    print(f"{bar}")
    print(f"  💡 대안: {result['alternative']}")
    print(f"└{bar}┘")
    print("\n[raw JSON]")
    print(json.dumps(result, ensure_ascii=False, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Box Phase 0 평가 엔진 검증")
    parser.add_argument("--tone", choices=["spicy", "mild", "both"], default="both",
                        help="평가 톤 (기본: both = 둘 다, 매운맛↔순한맛 대조용)")
    parser.add_argument("--full-body", type=Path, default=None,
                        help="전신사진 경로 (기본: test_images/full_body/ 첫 파일)")
    parser.add_argument("--items", type=Path, default=ITEMS_DIR,
                        help="아이템 이미지 폴더 (기본: test_images/items/)")
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"모델 (기본: {DEFAULT_MODEL})")
    parser.add_argument("--save", action="store_true", help="결과를 results/ 에 JSON으로도 저장")
    args = parser.parse_args()

    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        sys.exit("✗ ANTHROPIC_API_KEY 가 없습니다. .env.example 을 .env 로 복사해 키를 넣으세요.")

    # 전신사진 결정
    if args.full_body:
        full_body = args.full_body
        if not full_body.exists():
            sys.exit(f"✗ 전신사진을 찾을 수 없습니다: {full_body}")
    else:
        candidates = list_images(FULL_BODY_DIR)
        if not candidates:
            sys.exit(f"✗ {FULL_BODY_DIR} 에 전신사진이 없습니다. 한 장 넣어주세요.")
        full_body = candidates[0]
        if len(candidates) > 1:
            print(f"ℹ 전신사진 여러 장 발견 → 첫 파일 사용: {full_body.name}")

    items = list_images(args.items)
    if not items:
        print(f"⚠ {args.items} 에 아이템 이미지가 없습니다. 전신사진만으로 평가합니다.")

    print(f"전신사진: {full_body.name}")
    print(f"아이템: {[p.name for p in items] or '(없음)'}")
    print(f"모델: {args.model}")

    client = anthropic.Anthropic(api_key=api_key)
    tones = ["spicy", "mild"] if args.tone == "both" else [args.tone]

    results = []
    for tone in tones:
        try:
            result = evaluate(client, args.model, tone, full_body, items)
        except Exception as e:
            print(f"\n✗ {tone} 평가 실패: {e}")
            continue
        print_card(result)
        results.append(result)

    if args.save and results:
        RESULTS_DIR.mkdir(exist_ok=True)
        out = RESULTS_DIR / f"{full_body.stem}.json"
        out.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\n💾 저장됨: {out}")


if __name__ == "__main__":
    main()
