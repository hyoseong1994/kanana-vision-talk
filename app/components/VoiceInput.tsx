'use client'

import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'

export interface VoiceInputHandle {
  startRecording: () => void
  stopRecording: () => void
}

interface VoiceInputProps {
  onTranscript: (text: string) => void
  onRecordingStart: () => void
  onRecordingStop: (audioBlob?: Blob) => void
  isRecording: boolean
  disabled?: boolean
}

const VoiceInput = forwardRef<VoiceInputHandle, VoiceInputProps>(function VoiceInput({
  onTranscript,
  onRecordingStart,
  onRecordingStop,
  isRecording,
  disabled,
}: VoiceInputProps, ref) {
  const recognitionRef  = useRef<SpeechRecognition | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef  = useRef<Blob[]>([])
  const [noSpeechApi, setNoSpeechApi] = useState(false)

  /* ── 지원 MIME 타입 탐색 ─────────────────────────────── */
  const getSupportedMimeType = (): string => {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
    return candidates.find(t => MediaRecorder.isTypeSupported(t)) ?? ''
  }

  /* ── 녹음 시작 ───────────────────────────────────────── */
  const startRecording = useCallback(async () => {
    if (disabled || isRecording) return
    onRecordingStart()

    // 1) Web Speech API (STT)
    const SpeechRecognitionCtor =
      (window as Window).SpeechRecognition ??
      (window as Window).webkitSpeechRecognition

    if (SpeechRecognitionCtor) {
      const recognition = new SpeechRecognitionCtor()
      recognition.lang = 'ko-KR'
      recognition.continuous = false
      recognition.interimResults = true

      recognition.onresult = (e: SpeechRecognitionEvent) => {
        const text = Array.from(e.results)
          .map(r => r[0].transcript)
          .join('')
        onTranscript(text)
      }

      recognition.onerror = () => {
        // 무시 (네트워크 없는 환경 등)
      }

      try {
        recognition.start()
        recognitionRef.current = recognition
      } catch {
        // 이미 실행 중이거나 권한 거부
      }
    } else {
      setNoSpeechApi(true)
    }

    // 2) MediaRecorder (Kanana API에 오디오 직접 전달 시 사용)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = getSupportedMimeType()
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)

      audioChunksRef.current = []
      recorder.ondataavailable = e => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }

      recorder.start()
      mediaRecorderRef.current = recorder
    } catch {
      // 마이크 권한 거부 — Speech API만으로 동작
    }
  }, [disabled, isRecording, onRecordingStart, onTranscript])

  /* ── 녹음 종료 ───────────────────────────────────────── */
  const stopRecording = useCallback(() => {
    if (!isRecording) return

    // SpeechRecognition 종료
    try { recognitionRef.current?.stop() } catch { /* no-op */ }
    recognitionRef.current = null

    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const blob = audioChunksRef.current.length
          ? new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
          : undefined
        onRecordingStop(blob)
        recorder.stream.getTracks().forEach(t => t.stop())
        mediaRecorderRef.current = null
      }
      recorder.stop()
    } else {
      onRecordingStop()
      mediaRecorderRef.current = null
    }
  }, [isRecording, onRecordingStop])

  /* ── 외부 제어용 핸들 ───────────────────────────────── */
  useImperativeHandle(ref, () => ({ startRecording, stopRecording }))

  /* ── 렌더 ────────────────────────────────────────────── */
  return (
    <div className="mic-section">
      <button
        className={`mic-btn${isRecording ? ' recording' : ''}`}
        onPointerDown={startRecording}
        onPointerUp={stopRecording}
        onPointerLeave={stopRecording}
        disabled={disabled}
        aria-label={isRecording ? '녹음 중 — 손을 떼면 종료' : '누르고 말하기'}
      >
        <MicIcon isRecording={isRecording} />
      </button>

      <span className="mic-label">
        {isRecording
          ? '손을 떼면 분석 시작'
          : noSpeechApi
          ? '음성 인식 미지원 (캡처만 가능)'
          : '누르고 말하기'}
      </span>
    </div>
  )
})

export default VoiceInput

function MicIcon({ isRecording }: { isRecording: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      {/* 마이크 바디 */}
      <rect
        x="9" y="2" width="6" height="11" rx="3"
        fill={isRecording ? '#fff' : '#fff'}
      />
      {/* 마이크 암 */}
      <path
        d="M5 11a7 7 0 0 0 14 0"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* 스탠드 */}
      <line x1="12" y1="18" x2="12" y2="22" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <line x1="8"  y1="22" x2="16" y2="22" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
