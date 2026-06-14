// Phase 3: Claude 직접 호출 → 서버 중계로 전환.
// 서버가 API 키를 숨기고, 티어 부여, rate limiting 을 담당합니다.
import { SERVER_URL } from './config';
import type { Tone } from './prompts';
import type { ImageAsset } from './store';

export type ItemJudgement = { name: string; score: number; comment: string };
export type Judgement = {
  tone: Tone;
  score: number;
  tier: string;
  one_liner: string;
  items: ItemJudgement[];
  alternative: string;
};

export async function evaluate(
  tone: Tone,
  basePhoto: ImageAsset,
  items: ImageAsset[],
): Promise<Judgement> {
  const res = await fetch(`${SERVER_URL}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tone,
      full_body: { data: basePhoto.base64, media_type: basePhoto.mediaType },
      items: items.map((it) => ({ data: it.base64, media_type: it.mediaType })),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`서버 오류 ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data as Judgement;
}
