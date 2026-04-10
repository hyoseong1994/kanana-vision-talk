import { NextRequest, NextResponse } from 'next/server'

/* ══════════════════════════════════════════════════════════
   /api/vision  — POST

   Body (JSON):
     image    string  JPEG data URL  (data:image/jpeg;base64,...)
     question string  사용자 질문

   Response (JSON):
     { text: string, isMock?: boolean }
     | { error: string }

   환경변수 KANANA_API_KEY 가 설정되어 있으면 실제 Kanana API 호출,
   없으면 mock 응답을 반환합니다.

   Kanana API 구조 (Python 레퍼런스 기준):
     endpoint: KANANA_BASE_URL/chat/completions
     model:    kanana-o
     image_url: 순수 base64 문자열 (data URL 아님)
     audio 입력:  { type: "input_audio", input_audio: { data: base64wav, format: "wav" } }
     modalities: ["text", "audio"]  — 오디오 응답도 받을 수 있음
   ══════════════════════════════════════════════════════════ */

const KANANA_BASE_URL = process.env.KANANA_BASE_URL
  ?? 'https://kanana-o.a2s-endpoint.kr-central-2.kakaocloud.com/v1'
const KANANA_MODEL = process.env.KANANA_MODEL ?? 'kanana-o'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { image?: string; question?: string }

    if (!body.image) {
      return NextResponse.json({ error: '이미지가 필요합니다.' }, { status: 400 })
    }

    const apiKey = process.env.KANANA_API_KEY

    /* ── Mock 응답 (API 키 없을 때) ──────────────────────── */
    if (!apiKey) {
      await delay(1200) // 실제 API 호출처럼 느껴지도록
      return NextResponse.json({
        text: getMockResponse(body.question),
        isMock: true,
      })
    }

    /* ── 실제 Kanana API 호출 ────────────────────────────── */

    // data URL 접두사 제거 (Kanana는 순수 base64 문자열을 받음)
    const imageBase64 = body.image.replace(/^data:image\/[a-z]+;base64,/, '')

    const payload = {
      model: KANANA_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: imageBase64 },
            },
            {
              type: 'text',
              text: body.question?.trim() || '이 장면을 한국어로 자세히 설명해주세요.',
            },
          ],
        },
      ],
      // 텍스트만 요청 (오디오 응답 추가 시 modalities: ["text", "audio"] 로 변경)
      stream: false,
    }

    const response = await fetch(`${KANANA_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      // 30초 타임아웃
      signal: AbortSignal.timeout(30_000),
    })

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText)
      console.error('Kanana API error:', response.status, errText)
      return NextResponse.json(
        { error: `AI 서비스 오류 (${response.status})` },
        { status: 502 },
      )
    }

    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>
    }

    const text =
      data.choices?.[0]?.message?.content?.trim() ||
      '응답을 받지 못했습니다. 다시 시도해주세요.'

    return NextResponse.json({ text })

  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error('Vision route error:', message)
    return NextResponse.json(
      { error: '처리 중 오류가 발생했습니다.' },
      { status: 500 },
    )
  }
}

/* ── 유틸 ──────────────────────────────────────────────── */

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

const MOCK_RESPONSES = [
  '책상 위에 노트북 컴퓨터가 놓여 있고, 옆에는 커피 머그컵이 보입니다. 화면에는 코드 에디터가 열려 있으며 현재 작업 중인 것으로 보입니다.',
  '실내 공간이 밝게 조명되어 있습니다. 벽에 그림이 걸려 있고, 바닥에는 카펫이 깔려 있습니다. 전반적으로 깔끔하고 아늑한 분위기입니다.',
  '카메라 앞에 사람이 앉아 있습니다. 편안한 자세이며, 주변 환경은 정돈되어 있습니다.',
  '창문을 통해 바깥 풍경이 보입니다. 하늘은 맑고 나무들이 보입니다. 실내에는 식물 화분이 창가에 놓여 있습니다.',
  '스마트폰과 이어폰이 테이블 위에 놓여 있습니다. 주변에 음료수 캔도 함께 있습니다.',
]

function getMockResponse(question?: string): string {
  if (question) {
    // 질문 키워드에 따라 적절한 응답 선택
    const q = question.toLowerCase()
    if (q.includes('사람') || q.includes('누구') || q.includes('몇')) {
      return '화면 앞에 한 명의 사람이 보입니다. 카메라를 바라보고 있는 것으로 보입니다.'
    }
    if (q.includes('글자') || q.includes('텍스트') || q.includes('뭐라')) {
      return '화면에서 텍스트를 정확히 읽기 어렵습니다. 좀 더 가까이 촬영해 주시면 더 잘 읽을 수 있습니다.'
    }
  }
  return MOCK_RESPONSES[Math.floor(Math.random() * MOCK_RESPONSES.length)]
}
