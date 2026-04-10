'use client'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

export interface CameraHandle {
  /** 현재 프레임을 JPEG data URL로 반환. 실패 시 null */
  captureImage: () => string | null
}

interface CameraProps {
  isCapturing?: boolean
}

const Camera = forwardRef<CameraHandle, CameraProps>(function Camera(
  { isCapturing },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [flash, setFlash] = useState(false)

  /* ── 카메라 시작 ─────────────────────────────────────── */
  useEffect(() => {
    let mounted = true

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' }, // 후면 카메라 우선
            width:  { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        })

        if (!mounted) {
          stream.getTracks().forEach(t => t.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      } catch {
        if (!mounted) return
        // 후면 카메라 실패 → 전면 또는 임의 카메라 재시도
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          })
          if (!mounted) { stream.getTracks().forEach(t => t.stop()); return }
          streamRef.current = stream
          if (videoRef.current) videoRef.current.srcObject = stream
        } catch {
          if (mounted) setError('카메라 접근이 허용되지 않았습니다.\n브라우저 설정에서 카메라 권한을 허용해주세요.')
        }
      }
    }

    startCamera()
    return () => {
      mounted = false
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, [])

  /* ── 캡처 플래시 효과 ────────────────────────────────── */
  useEffect(() => {
    if (isCapturing) {
      setFlash(true)
      const t = setTimeout(() => setFlash(false), 300)
      return () => clearTimeout(t)
    }
  }, [isCapturing])

  /* ── 외부에 captureImage 노출 ────────────────────────── */
  useImperativeHandle(ref, () => ({
    captureImage() {
      const video  = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || video.readyState < 2) return null

      canvas.width  = video.videoWidth
      canvas.height = video.videoHeight

      const ctx = canvas.getContext('2d')
      if (!ctx) return null

      ctx.drawImage(video, 0, 0)
      return canvas.toDataURL('image/jpeg', 0.85)
    },
  }))

  /* ── 렌더 ────────────────────────────────────────────── */
  if (error) {
    return (
      <div className="camera-wrapper">
        <div className="camera-error">
          <span className="camera-error-icon">📷</span>
          <p style={{ whiteSpace: 'pre-line' }}>{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="camera-wrapper">
      <video
        ref={videoRef}
        className={`camera-video${flash ? ' flash' : ''}`}
        autoPlay
        playsInline
        muted
      />
      {/* 캡처 전용 캔버스 — 숨김 */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  )
})

export default Camera
