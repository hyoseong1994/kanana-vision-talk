'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Camera, { CameraHandle } from './components/Camera'
import VoiceInput, { VoiceInputHandle } from './components/VoiceInput'
import Result from './components/Result'

type AppState = 'idle' | 'listening' | 'capturing' | 'loading' | 'result'

export default function Home() {
  const cameraRef    = useRef<CameraHandle>(null)
  const voiceInputRef = useRef<VoiceInputHandle>(null)

  const [appState,  setAppState]  = useState<AppState>('idle')
  const [transcript, setTranscript] = useState('')
  const [result,    setResult]    = useState('')
  const [isRecording, setIsRecording] = useState(false)

  /* ── 앱 진입 시 TTS 안내 ─────────────────────────────── */
  useEffect(() => {
    if (!window.speechSynthesis) return
    const utterance = new SpeechSynthesisUtterance(
      '화면을 누르고 질문하면 AI가 눈이 되어 드립니다.'
    )
    utterance.lang = 'ko-KR'
    utterance.rate = 0.9
    const trySpeak = () => {
      const voices = window.speechSynthesis.getVoices()
      const koVoice = voices.find(v => v.lang.startsWith('ko'))
      if (koVoice) utterance.voice = koVoice
      window.speechSynthesis.speak(utterance)
    }
    if (window.speechSynthesis.getVoices().length > 0) {
      trySpeak()
    } else {
      window.speechSynthesis.onvoiceschanged = trySpeak
    }
  }, [])

  /* ── 화면 전체 탭 → 녹음 시작/종료 ─────────────────── */
  const handleScreenPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    if (appState !== 'idle' && appState !== 'result') return
    voiceInputRef.current?.startRecording()
  }, [appState])

  const handleScreenPointerUp = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    if (!isRecording) return
    voiceInputRef.current?.stopRecording()
  }, [isRecording])

  /* ── 공통: 이미지 캡처 + API 호출 ───────────────────── */
  const captureAndAnalyze = useCallback(async (question: string) => {
    setAppState('capturing')
    // 플래시 효과가 보이도록 짧은 지연
    await new Promise(r => setTimeout(r, 250))

    const imageBase64 = cameraRef.current?.captureImage()
    if (!imageBase64) {
      setAppState('idle')
      return
    }

    setAppState('loading')

    try {
      const res = await fetch('/api/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image:    imageBase64,
          question: question || '이 장면을 자세히 설명해주세요.',
        }),
      })

      const data = await res.json()
      setResult(data.error ? '오류가 발생했습니다. 잠시 후 다시 시도해주세요.' : data.text)
    } catch {
      setResult('네트워크 오류가 발생했습니다. 연결 상태를 확인해주세요.')
    }

    setAppState('result')
  }, [])

  /* ── 마이크 시작 ─────────────────────────────────────── */
  const handleRecordingStart = useCallback(() => {
    setIsRecording(true)
    setAppState('listening')
    setResult('')
    setTranscript('')
    window.speechSynthesis?.cancel()
  }, [])

  /* ── 마이크 종료 → 자동 캡처 + 분석 ────────────────── */
  const handleRecordingStop = useCallback(
    (_audioBlob?: Blob) => {
      setIsRecording(false)
      captureAndAnalyze(transcript)
    },
    [transcript, captureAndAnalyze],
  )

  /* ── 수동 캡처 버튼 ──────────────────────────────────── */
  const handleManualCapture = useCallback(() => {
    if (appState !== 'idle' && appState !== 'result') return
    setResult('')
    captureAndAnalyze(transcript || '이 장면을 설명해주세요.')
  }, [appState, transcript, captureAndAnalyze])

  /* ── 다시 시작 ───────────────────────────────────────── */
  const handleReset = useCallback(() => {
    setAppState('idle')
    setResult('')
    setTranscript('')
    window.speechSynthesis?.cancel()
  }, [])

  const isProcessing = appState === 'capturing' || appState === 'loading'

  /* ── 상태 메시지 ─────────────────────────────────────── */
  const statusMessage: Record<AppState, string> = {
    idle:      '버튼을 누르고 말하면 AI가 분석합니다',
    listening: '말하는 중…',
    capturing: '촬영 중…',
    loading:   'AI가 분석 중입니다…',
    result:    '분석 완료 — 다시 시작하려면 ↺를 누르세요',
  }

  const isPulsingStatus = appState === 'listening' || appState === 'loading'

  /* ── 렌더 ────────────────────────────────────────────── */
  return (
    <main
      className="app"
      onPointerDown={handleScreenPointerDown}
      onPointerUp={handleScreenPointerUp}
    >

      {/* 카메라 레이어 (배경 전체) */}
      <Camera ref={cameraRef} isCapturing={appState === 'capturing'} />

      {/* 상단 헤더 */}
      <div className="overlay-top">
        <h1 className="app-title">Kanana Vision Talk</h1>
        <p className="app-subtitle">주변을 보여주고 AI에게 질문해보세요</p>
      </div>

      {/* 하단 컨트롤 오버레이 */}
      <div className="overlay-bottom">

        {/* 질문 (Transcript) */}
        {transcript && appState !== 'idle' && (
          <div className="glass-card">
            <span className="card-label">질문</span>
            <p className="card-text">{transcript}</p>
          </div>
        )}

        {/* AI 응답 */}
        <Result text={result} isLoading={appState === 'loading'} />

        {/* 컨트롤 버튼 행 */}
        <div className="controls-row">
          {/* 왼쪽: 수동 캡처 */}
          <div className="control-slot">
            <button
              className="capture-btn"
              onClick={handleManualCapture}
              disabled={isProcessing || isRecording}
              title="캡처하여 분석"
              aria-label="카메라 캡처"
            >
              <CameraIcon />
            </button>
          </div>

          {/* 가운데: 마이크 (크게) */}
          <VoiceInput
            ref={voiceInputRef}
            onTranscript={setTranscript}
            onRecordingStart={handleRecordingStart}
            onRecordingStop={handleRecordingStop}
            isRecording={isRecording}
            disabled={isProcessing}
          />

          {/* 오른쪽: 리셋 or 빈 슬롯 */}
          <div className="control-slot">
            {appState === 'result' ? (
              <button
                className="reset-btn"
                onClick={handleReset}
                title="다시 시작"
                aria-label="다시 시작"
              >
                <ResetIcon />
              </button>
            ) : null}
          </div>
        </div>

        {/* 상태 텍스트 */}
        <p className={`status-bar${isProcessing || isRecording ? ' active' : ''}`}>
          <span className={isPulsingStatus ? 'pulse-anim' : undefined}>
            {statusMessage[appState]}
          </span>
        </p>

      </div>
    </main>
  )
}

/* ── 아이콘 컴포넌트 ──────────────────────────────────── */

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path
        d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="4" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path
        d="M1 4v6h6"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
      <path
        d="M3.51 15a9 9 0 1 0 .49-4.5L1 10"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  )
}
