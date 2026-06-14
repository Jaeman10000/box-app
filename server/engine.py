# -*- coding: utf-8 -*-
"""
Box 평가 엔진 — Claude Vision 호출 + 티어 부여.
phase0/evaluate.py 로직을 서버용으로 포팅:
  - 이미지를 파일 경로 대신 base64 문자열로 받음.
  - CLI 출력/argparse 제거, 순수 함수만 노출.
"""

import anthropic
from prompts import build_system_prompt

SCALE = 10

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

JUDGEMENT_TOOL = {
    "name": "submit_judgement",
    "description": "패션 핏 판정 결과를 구조화해 제출합니다.",
    "input_schema": {
        "type": "object",
        "properties": {
            "tone": {"type": "string", "enum": ["spicy", "mild"]},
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
                        "name": {"type": "string"},
                        "score": {"type": "integer", "minimum": 0, "maximum": SCALE},
                        "comment": {"type": "string"},
                    },
                    "required": ["name", "score", "comment"],
                },
            },
            "alternative": {"type": "string",
                            "description": "실행 가능한 대안 1개."},
        },
        "required": ["tone", "score", "one_liner", "items", "alternative"],
    },
}


class EvalError(Exception):
    pass


def tier_for(score: int) -> str:
    for threshold, label in TIER_LADDER:
        if score >= threshold:
            return label
    return TIER_LADDER[-1][1]


def _image_block(data: str, media_type: str) -> dict:
    return {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": data}}


def _build_user_content(full_body_data: str, full_body_media_type: str,
                        items: list[dict]) -> list[dict]:
    content: list[dict] = [
        {"type": "text",
         "text": "다음은 평가 대상 인물의 [전신사진]입니다. "
                 "이 사람의 신체·외모가 아니라 입은 옷의 핏과 안목만 평가하세요."},
        _image_block(full_body_data, full_body_media_type),
    ]
    if items:
        content.append({"type": "text",
                        "text": f"\n다음은 이 사람이 'Box'에 담은 [아이템 이미지] {len(items)}개입니다. "
                                "전신사진의 코디와 함께 고려해 평가하세요."})
        for i, item in enumerate(items, 1):
            content.append({"type": "text", "text": f"아이템 {i}"})
            content.append(_image_block(item["data"], item["media_type"]))
    content.append({"type": "text",
                    "text": "\n위 핏을 평가하고 반드시 submit_judgement 도구로 결과를 제출하세요."})
    return content


def evaluate(
    client: anthropic.Anthropic,
    model: str,
    tone: str,
    full_body_data: str,
    full_body_media_type: str,
    items: list[dict],
) -> dict:
    """
    Claude Vision 호출 → 구조화 판정 dict 반환.
    items: [{"data": "<base64>", "media_type": "<mime>"}]
    """
    resp = client.messages.create(
        model=model,
        max_tokens=2000,
        system=build_system_prompt(tone),
        tools=[JUDGEMENT_TOOL],
        tool_choice={"type": "tool", "name": "submit_judgement"},
        messages=[{
            "role": "user",
            "content": _build_user_content(full_body_data, full_body_media_type, items),
        }],
    )
    for block in resp.content:
        if block.type == "tool_use" and block.name == "submit_judgement":
            raw = dict(block.input)
            return {
                "tone": tone,
                "score": raw["score"],
                "tier": tier_for(raw["score"]),
                "one_liner": raw["one_liner"],
                "items": raw["items"],
                "alternative": raw["alternative"],
            }
    raise EvalError("모델이 submit_judgement 도구를 호출하지 않았습니다.")
