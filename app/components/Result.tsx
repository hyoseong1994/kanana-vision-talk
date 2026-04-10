'use client'

import { useEffect, useRef } from 'react'

interface ResultProps {
  text: string
  isLoading?: boolean
}

export default function Result({ text, isLoading }: ResultProps) {
  const spokenTextRef = useRef<string>('')

  /* ── 응답 텍스트 수신 시 자동 TTS ────────────────────── */
  useEffect(() => {
    if (!text || isLoading) return
    if (text === spokenTextRef.current) return  // 중복 방지
    spokenTextRef.current = text
    speak(text)
  }, [text, isLoading])

  /* ── 컴포넌트 언마운트 시 TTS 취소 ──────────────────── */
  useEffect(() => {
    return () => { window.speechSynthesis?.cancel() }
  }, [])

  /* ── TTS 헬퍼 ────────────────────────────────────────── */
  const speak = (content: string) => {
    if (!window.speechSynthesis) return
    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(content)
    utterance.lang  = 'ko-KR'
    utterance.rate  = 0.92
    utterance.pitch = 1.0

    // 한국어 음성 우선 선택
    const voices = window.speechSynthesis.getVoices()
    const koVoice = voices.find(v => v.lang.startsWith('ko'))
    if (koVoice) utterance.voice = koVoice

    window.speechSynthesis.speak(utterance)
  }

  /* ── 로딩 상태 ───────────────────────────────────────── */
  if (isLoading) {
    return (
      <div className="glass-card loading-card">
        <div className="spinner" />
        <span className="loading-text">AI가 분석 중입니다...</span>
      </div>
    )
  }

  /* ── 결과 없음 ───────────────────────────────────────── */
  if (!text) return null

  /* ── 결과 표시 ───────────────────────────────────────── */
  return (
    <div className="glass-card result-card">
      <div className="result-card-header">
        <span className="card-label">AI 응답</span>
        <button
          className="result-speak-btn"
          onClick={() => speak(text)}
          title="다시 듣기"
          aria-label="응답 다시 듣기"
        >
          🔊
        </button>
      </div>
      <p className="card-text">{text}</p>
    </div>
  )
}
