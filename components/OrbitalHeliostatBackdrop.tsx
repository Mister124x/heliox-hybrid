'use client'

import { useEffect, useRef } from 'react'

/**
 * OrbitalHeliostatBackdrop
 * Signature non-conventional live space-weather field layer:
 * - Renders subtle dipole magnetic field lines & solar-wind particle drift at 60fps
 * - Reacts smoothly to pointer parallax without interfering with DOM interactions
 */
export default function OrbitalHeliostatBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pointerRef = useRef({ x: 0.5, y: 0.35 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const handleResize = () => {
      if (!canvas) return
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }

    const handlePointer = (e: MouseEvent) => {
      pointerRef.current = {
        x: e.clientX / Math.max(window.innerWidth, 1),
        y: e.clientY / Math.max(window.innerHeight, 1),
      }
    }

    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('mousemove', handlePointer, { passive: true })

    // Solar wind plasma stream particles
    const particles = Array.from({ length: 68 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 0.35 + (i % 5) * 0.22,
      vy: (Math.random() - 0.5) * 0.16,
      size: i % 7 === 0 ? 2.1 : 1.15,
      hue: i % 4 === 0 ? '#38bdf8' : i % 3 === 0 ? '#f97316' : '#a855f7',
      alpha: 0.16 + Math.random() * 0.32,
    }))

    let rafId = 0
    let t = 0

    const render = () => {
      t += 0.008
      ctx.clearRect(0, 0, width, height)

      const px = (pointerRef.current.x - 0.5) * 36
      const py = (pointerRef.current.y - 0.5) * 28

      // 1. Subtle Orbital Astrolabe Horizon Arcs
      const cx = width * 0.5 + px * 0.4
      const cy = height * 0.22 + py * 0.4

      ctx.save()
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.055)'
      ctx.lineWidth = 1
      for (let r = 240; r <= 780; r += 180) {
        ctx.beginPath()
        ctx.setLineDash(r === 420 ? [4, 8] : [2, 14])
        ctx.arc(cx, cy, r, t * (r % 360 === 0 ? -0.4 : 0.3), t * (r % 360 === 0 ? -0.4 : 0.3) + Math.PI * 1.45)
        ctx.stroke()
      }

      // 2. Dipole magnetospheric flux arcs sweeping horizontally
      ctx.setLineDash([])
      for (let band = -2; band <= 2; band++) {
        ctx.beginPath()
        const yBase = height * 0.52 + band * 115 + py * (band * 0.35)
        ctx.moveTo(0, yBase)
        ctx.bezierCurveTo(
          width * 0.33 + px * 1.2,
          yBase - 60 + Math.sin(t + band) * 24,
          width * 0.67 - px * 1.2,
          yBase + 60 + Math.cos(t - band) * 24,
          width,
          yBase - band * 14
        )
        ctx.strokeStyle =
          band === 0
            ? 'rgba(249, 115, 22, 0.055)'
            : 'rgba(56, 189, 248, 0.035)'
        ctx.lineWidth = band === 0 ? 1.4 : 0.9
        ctx.stroke()
      }

      // 3. Drifting solar wind ion stream
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy + Math.sin(t + p.x * 0.004) * 0.14
        if (p.x > width + 10) p.x = -10
        if (p.y < -10) p.y = height + 10
        if (p.y > height + 10) p.y = -10

        ctx.globalAlpha = p.alpha
        ctx.fillStyle = p.hue
        ctx.beginPath()
        ctx.arc(p.x + px * 0.15, p.y + py * 0.15, p.size, 0, Math.PI * 2)
        ctx.fill()

        if (p.size > 1.8) {
          ctx.strokeStyle = p.hue
          ctx.lineWidth = 0.7
          ctx.beginPath()
          ctx.moveTo(p.x + px * 0.15, p.y + py * 0.15)
          ctx.lineTo(p.x + px * 0.15 - 16, p.y + py * 0.15)
          ctx.stroke()
        }
      }
      ctx.restore()

      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handlePointer)
    }
  }, [])

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full opacity-90" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% -10%, rgba(6, 182, 212, 0.09) 0%, transparent 52%), radial-gradient(circle at 85% 95%, rgba(249, 115, 22, 0.07) 0%, transparent 45%)',
        }}
      />
    </div>
  )
}
