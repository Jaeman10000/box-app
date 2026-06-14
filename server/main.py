# -*- coding: utf-8 -*-
"""
Box API 서버 — API 키 중계 + rate limiting.
Phase 3: 앱이 이 서버를 통해 Claude Vision 을 호출. API 키는 환경변수로만.
"""

import os
from contextlib import asynccontextmanager
from typing import Literal

import anthropic
from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from engine import EvalError, evaluate

load_dotenv()

limiter = Limiter(key_func=get_remote_address, default_limits=["10/minute"])


@asynccontextmanager
async def lifespan(app: FastAPI):
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY 환경변수가 없습니다.")
    app.state.client = anthropic.Anthropic(api_key=api_key)
    app.state.model = os.getenv("MODEL", "claude-opus-4-8")
    yield


app = FastAPI(title="Box API", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ─── 요청 스키마 ───────────────────────────────────────────────
class ImagePayload(BaseModel):
    data: str        # base64 문자열
    media_type: str  # "image/jpeg" | "image/png" | "image/webp"


class EvaluateRequest(BaseModel):
    tone: Literal["spicy", "mild"]
    full_body: ImagePayload
    items: list[ImagePayload] = []


# ─── 엔드포인트 ────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/evaluate")
@limiter.limit("10/minute")
async def evaluate_endpoint(request: Request, body: EvaluateRequest):
    client: anthropic.Anthropic = request.app.state.client
    model: str = request.app.state.model

    items = [{"data": it.data, "media_type": it.media_type} for it in body.items]

    try:
        result = evaluate(
            client=client,
            model=model,
            tone=body.tone,
            full_body_data=body.full_body.data,
            full_body_media_type=body.full_body.media_type,
            items=items,
        )
        return result
    except EvalError as e:
        return JSONResponse({"error": str(e)}, status_code=502)
    except anthropic.APIStatusError as e:
        return JSONResponse({"error": f"Claude API 오류: {e.status_code}"}, status_code=502)
    except Exception:
        return JSONResponse({"error": "평가 중 오류가 발생했습니다."}, status_code=500)
