"use client"

import { useRef } from "react"
import { Button } from "@/components/ui/button"

type Props = { onChange: (drawing: string | null) => void }

export function HanziDrawing({ onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * event.currentTarget.width / rect.width, y: (event.clientY - rect.top) * event.currentTarget.height / rect.height }
  }
  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault()
    const canvas = event.currentTarget
    canvas.setPointerCapture(event.pointerId)
    const context = canvas.getContext("2d")
    if (!context) return
    const { x, y } = point(event)
    context.strokeStyle = getComputedStyle(canvas).color
    context.lineWidth = 9
    context.lineCap = "round"
    context.lineJoin = "round"
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + 0.01, y + 0.01)
    context.stroke()
    drawingRef.current = true
  }
  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const context = event.currentTarget.getContext("2d")
    if (!context) return
    const { x, y } = point(event)
    context.lineTo(x, y)
    context.stroke()
  }
  const end = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    drawingRef.current = false
    onChange(event.currentTarget.toDataURL())
  }
  const clear = () => {
    const canvas = canvasRef.current
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height)
    onChange(null)
  }
  return <div className="flex w-full flex-col items-center gap-2"><canvas ref={canvasRef} width={600} height={600} aria-label="Área para desenhar o caractere com mouse ou toque" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className="aspect-square w-full max-w-48 touch-none rounded-lg border border-dashed border-border bg-background text-foreground" /><Button type="button" variant="ghost" size="sm" onClick={clear}>Limpar desenho</Button></div>
}
