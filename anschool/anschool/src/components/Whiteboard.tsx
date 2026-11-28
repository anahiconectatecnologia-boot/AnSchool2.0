'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from 'react';
import { Eraser, PenLine, Redo2, Trash2, Undo2 } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  tool: 'pen' | 'eraser';
  color: string;
  size: number;
  points: Point[];
}

export interface WhiteboardHandle {
  exportImage: () => string | null;
  clear: () => void;
  isEmpty: () => boolean;
}

interface WhiteboardProps {

  onChange?: (strokeCount: number) => void;

  onIdle?: () => void;
  idleMs?: number;
  height?: number;
}

const INKS = [
  { id: 'negro', color: '#111827', label: 'Tinta negra' },
  { id: 'rosa', color: '#e0187a', label: 'Tinta rosa' },
  { id: 'azul', color: '#2563eb', label: 'Tinta azul' },
  { id: 'verde', color: '#059669', label: 'Tinta verde' }
];
const SIZES = [2.5, 4.5, 8];
const MAX_EXPORT_SIDE = 1024;

const Whiteboard = forwardRef<WhiteboardHandle, WhiteboardProps>(function Whiteboard(
  { onChange, onIdle, idleMs = 6000, height = 440 },
  ref
) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const redoRef = useRef<Stroke[]>([]);
  const currentRef = useRef<Stroke | null>(null);
  const penSeenRef = useRef(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dprRef = useRef(1);

  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState(INKS[0].color);
  const [size, setSize] = useState(SIZES[1]);
  const [count, setCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  const syncCounts = useCallback(() => {
    setCount(strokesRef.current.length);
    setRedoCount(redoRef.current.length);
    if (onChange) onChange(strokesRef.current.length);
  }, [onChange]);

  const drawSegment = (ctx: CanvasRenderingContext2D, s: Stroke, from: Point, to: Point) => {
    ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.tool === 'eraser' ? '#000' : s.color;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = s.tool === 'eraser' ? s.size * 4 : s.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  const redrawAll = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = dprRef.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of strokesRef.current) {
      if (s.points.length === 1) {
        drawSegment(ctx, s, s.points[0], { x: s.points[0].x + 0.01, y: s.points[0].y });
        continue;
      }
      for (let i = 1; i < s.points.length; i++) drawSegment(ctx, s, s.points[i - 1], s.points[i]);
    }
    ctx.globalCompositeOperation = 'source-over';
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      dprRef.current = dpr;
      const w = Math.max(200, wrap.clientWidth);
      const h = Math.max(200, wrap.clientHeight);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      redrawAll();
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    observer?.observe(wrap);
    window.addEventListener('resize', resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [redrawAll]);

  const pointFrom = (e: { clientX: number; clientY: number }): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const scheduleIdle = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    if (!onIdle) return;
    idleTimer.current = setTimeout(() => onIdle(), idleMs);
  };

  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen') penSeenRef.current = true;
    if (e.pointerType === 'touch' && penSeenRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {

    }
    if (idleTimer.current) clearTimeout(idleTimer.current);
    const p = pointFrom(e);
    currentRef.current = { tool, color, size, points: [p] };
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
      drawSegment(ctx, currentRef.current, p, { x: p.x + 0.01, y: p.y });
    }
  };

  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const cur = currentRef.current;
    if (!cur) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dprRef.current, 0, 0, dprRef.current, 0, 0);
    const native = e.nativeEvent as PointerEvent;
    const events = typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [];
    const list = events.length > 0 ? events : [native];
    for (const ev of list) {
      const p = pointFrom(ev);
      const prev = cur.points[cur.points.length - 1];
      if (Math.hypot(p.x - prev.x, p.y - prev.y) < 0.6) continue;
      cur.points.push(p);
      drawSegment(ctx, cur, prev, p);
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  const onUp = () => {
    const cur = currentRef.current;
    currentRef.current = null;
    if (!cur) return;
    strokesRef.current.push(cur);
    redoRef.current = [];
    syncCounts();
    scheduleIdle();
  };

  const undo = () => {
    const s = strokesRef.current.pop();
    if (!s) return;
    redoRef.current.push(s);
    redrawAll();
    syncCounts();
  };

  const redo = () => {
    const s = redoRef.current.pop();
    if (!s) return;
    strokesRef.current.push(s);
    redrawAll();
    syncCounts();
  };

  const clear = useCallback(() => {
    strokesRef.current = [];
    redoRef.current = [];
    redrawAll();
    syncCounts();
  }, [redrawAll, syncCounts]);

  useImperativeHandle(
    ref,
    () => ({
      isEmpty: () => strokesRef.current.filter((s) => s.tool === 'pen').length === 0,
      clear,
      exportImage: () => {
        const canvas = canvasRef.current;
        const pens = strokesRef.current.filter((s) => s.tool === 'pen');
        if (!canvas || pens.length === 0) return null;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const s of pens) {
          for (const p of s.points) {
            minX = Math.min(minX, p.x - s.size);
            minY = Math.min(minY, p.y - s.size);
            maxX = Math.max(maxX, p.x + s.size);
            maxY = Math.max(maxY, p.y + s.size);
          }
        }
        const pad = 28;
        const cssW = canvas.width / dprRef.current;
        const cssH = canvas.height / dprRef.current;
        const x0 = Math.max(0, minX - pad);
        const y0 = Math.max(0, minY - pad);
        const x1 = Math.min(cssW, maxX + pad);
        const y1 = Math.min(cssH, maxY + pad);
        const w = Math.max(160, x1 - x0);
        const h = Math.max(120, y1 - y0);
        const scale = Math.min(2, MAX_EXPORT_SIDE / Math.max(w, h));
        const out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(w * scale));
        out.height = Math.max(1, Math.round(h * scale));
        const octx = out.getContext('2d');
        if (!octx) return null;
        octx.fillStyle = '#ffffff';
        octx.fillRect(0, 0, out.width, out.height);
        const dpr = dprRef.current;
        octx.drawImage(canvas, x0 * dpr, y0 * dpr, w * dpr, h * dpr, 0, 0, out.width, out.height);
        return out.toDataURL('image/jpeg', 0.85);
      }
    }),
    [clear]
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Herramientas de la pizarra">
        <button
          type="button"
          className={`btn !min-h-9 !px-3 text-xs ${tool === 'pen' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setTool('pen')}
          aria-pressed={tool === 'pen'}
        >
          <PenLine size={15} aria-hidden="true" />
          Lápiz
        </button>
        <button
          type="button"
          className={`btn !min-h-9 !px-3 text-xs ${tool === 'eraser' ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setTool('eraser')}
          aria-pressed={tool === 'eraser'}
        >
          <Eraser size={15} aria-hidden="true" />
          Borrador
        </button>
        <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
        {INKS.map((ink) => (
          <button
            key={ink.id}
            type="button"
            aria-label={ink.label}
            aria-pressed={color === ink.color && tool === 'pen'}
            onClick={() => {
              setColor(ink.color);
              setTool('pen');
            }}
            className="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
            style={{
              backgroundColor: ink.color,
              borderColor: color === ink.color && tool === 'pen' ? 'var(--accent)' : 'var(--line)',
              boxShadow: color === ink.color && tool === 'pen' ? '0 0 0 2px var(--card)' : undefined
            }}
          />
        ))}
        <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
        {SIZES.map((s) => (
          <button
            key={s}
            type="button"
            aria-label={`Grosor ${s}`}
            aria-pressed={size === s}
            onClick={() => setSize(s)}
            className="flex h-7 w-7 items-center justify-center rounded-full border"
            style={{ borderColor: size === s ? 'var(--accent)' : 'var(--line)' }}
          >
            <span className="rounded-full" style={{ width: s + 2, height: s + 2, backgroundColor: 'var(--ink)' }} />
          </button>
        ))}
        <div className="ml-auto flex gap-1.5">
          <button type="button" className="btn btn-ghost !min-h-9 !w-9 !px-0" onClick={undo} disabled={count === 0} aria-label="Deshacer">
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-ghost !min-h-9 !w-9 !px-0" onClick={redo} disabled={redoCount === 0} aria-label="Rehacer">
            <Redo2 size={15} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-ghost !min-h-9 !w-9 !px-0" onClick={clear} disabled={count === 0} aria-label="Borrar todo">
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="relative w-full overflow-hidden rounded-2xl border-2"
        style={{
          height,
          borderColor: 'var(--accent)',
          backgroundColor: '#ffffff',
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.28) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          boxShadow: 'var(--glow)'
        }}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{ touchAction: 'none', cursor: tool === 'eraser' ? 'cell' : 'crosshair' }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label="Pizarra para escribir a mano"
          role="img"
        />
        {count === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-sm font-bold text-slate-400">
            Escribe aquí tu procedimiento con el dedo, el mouse o un lápiz digital
          </div>
        )}
      </div>
    </div>
  );
});

export default Whiteboard;
