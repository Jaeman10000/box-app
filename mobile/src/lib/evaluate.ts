// 전신사진 + 아이템 → Claude Vision → 구조화 판정.
// phase0/evaluate.py 의 로직을 그대로 옮김 (tool-use 로 JSON 강제).
import { ANTHROPIC_API_KEY, MODEL } from './config';
import { buildSystemPrompt, Tone } from './prompts';
import { SCALE, tierFor } from './tiers';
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

const JUDGEMENT_TOOL = {
  name: 'submit_judgement',
  description: '패션 핏 판정 결과를 구조화해 제출합니다.',
  input_schema: {
    type: 'object',
    properties: {
      score: { type: 'integer', minimum: 0, maximum: SCALE, description: `종합 점수 0~${SCALE}` },
      one_liner: { type: 'string', description: '카드에 박힐 한 줄 판정. 짧고 강하게.' },
      items: {
        type: 'array',
        description: '담긴 아이템별 평가',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '한국어로 추정한 아이템 이름' },
            score: { type: 'integer', minimum: 0, maximum: SCALE },
            comment: { type: 'string', description: '이 아이템에 대한 한 줄 코멘트' },
          },
          required: ['name', 'score', 'comment'],
        },
      },
      alternative: { type: 'string', description: "실행 가능한 대안 1개. '이걸 이렇게/대신 이걸' 식." },
    },
    required: ['score', 'one_liner', 'items', 'alternative'],
  },
};

type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } };

function imageBlock(img: ImageAsset): ContentBlock {
  return { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.base64 } };
}

function buildUserContent(basePhoto: ImageAsset, items: ImageAsset[]): ContentBlock[] {
  const content: ContentBlock[] = [
    {
      type: 'text',
      text: '다음은 평가 대상 인물의 [전신사진]입니다. 이 사람의 신체·외모가 아니라 입은 옷의 핏과 안목만 평가하세요.',
    },
    imageBlock(basePhoto),
  ];
  if (items.length > 0) {
    content.push({
      type: 'text',
      text: `\n다음은 이 사람이 'Box'에 담은 [아이템 이미지] ${items.length}개입니다. 전신사진의 코디와 함께 고려해 평가하세요.`,
    });
    items.forEach((item, i) => {
      content.push({ type: 'text', text: `아이템 ${i + 1}` });
      content.push(imageBlock(item));
    });
  }
  content.push({ type: 'text', text: '\n위 핏을 평가하고 반드시 submit_judgement 도구로 결과를 제출하세요.' });
  return content;
}

export async function evaluate(
  tone: Tone,
  basePhoto: ImageAsset,
  items: ImageAsset[],
): Promise<Judgement> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2000,
      system: buildSystemPrompt(tone),
      tools: [JUDGEMENT_TOOL],
      tool_choice: { type: 'tool', name: 'submit_judgement' },
      messages: [{ role: 'user', content: buildUserContent(basePhoto, items) }],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const block = (data.content ?? []).find(
    (b: any) => b.type === 'tool_use' && b.name === 'submit_judgement',
  );
  if (!block) throw new Error('모델이 submit_judgement 도구를 호출하지 않았습니다.');

  const raw = block.input;
  return {
    tone,
    score: raw.score,
    tier: tierFor(raw.score), // 티어는 코드에서 강제 부여
    one_liner: raw.one_liner,
    items: raw.items,
    alternative: raw.alternative,
  };
}
