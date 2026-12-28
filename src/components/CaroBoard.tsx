import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { coordKey } from '../game/engine';
import { hitCell, panBy, screenToWorld, worldToScreen, zoomAt, type BoardView, type Point, type ViewSize } from '../game/boardView';
import type { GameState, PieceColors } from '../game/types';
import type { ThemeConfig } from '../game/themes';

export interface BoardHandle { center: () => void; zoom: (factor: number) => void }
interface Props {
  game: GameState; theme: ThemeConfig; colors: PieceColors; interactive: boolean;
  onPlace: (x: number, y: number) => void;
}
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x+b.x)/2, y: (a.y+b.y)/2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y);
export const CaroBoard = forwardRef<BoardHandle, Props>(function CaroBoard({ game, theme, colors, interactive, onPlace }, ref) {
  const host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<ViewSize>({width: 1, height: 1});
  const [view, setView] = useState<BoardView>({x: 0, y: 0, cell: 44});
  const viewRef = useRef(view), sizeRef = useRef(size);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{start: Point; moved: boolean} | null>(null);
  const last = game.currentIndex >= 0 ? game.moves[game.currentIndex] : null;
  const lastKey = last ? last.key : '';
  const update = (next: BoardView) => { viewRef.current = next; setView(next); };
  useLayoutEffect(() => {
    const el = host.current; if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect(), s = {width: r.width, height: r.height};
      sizeRef.current = s; setSize(s);
    };
    measure(); const observer = new ResizeObserver(measure); observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useImperativeHandle(ref, () => ({
    center: () => update({...viewRef.current, x: last?.x ?? 0, y: last?.y ?? 0}),
    zoom: factor => {
      const s = sizeRef.current, mid = {x:s.width/2,y:s.height/2}, v = viewRef.current;
      update(zoomAt(v, s, mid, mid, v.cell * factor));
    },
  }), [lastKey]);
  useLayoutEffect(() => {
    if (!lastKey) return;
    const s = sizeRef.current, v = viewRef.current;
    const p = worldToScreen({x: last!.x, y: last!.y}, v, s);
    if (p.x < s.width*.12 || p.x > s.width*.88 || p.y < s.height*.12 || p.y > s.height*.88)
      update({...v, x: last!.x, y: last!.y});
  }, [lastKey]);
  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el || size.width < 2 || size.height < 2) return;
    const frame = requestAnimationFrame(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.round(size.width*dpr); el.height = Math.round(size.height*dpr);
      const ctx = el.getContext('2d'); if (!ctx) return;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const {width:w,height:h} = size, cell = view.cell;
      ctx.fillStyle = theme.boardBaseHex; ctx.fillRect(0,0,w,h);
      const wash = ctx.createLinearGradient(0,0,w,h);
      wash.addColorStop(0, theme.isDark ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.17)');
      wash.addColorStop(1, 'rgba(0,0,0,.065)'); ctx.fillStyle = wash; ctx.fillRect(0,0,w,h);
      const lo = screenToWorld({x:0,y:0}, view, size), hi = screenToWorld({x:w,y:h}, view, size);
      ctx.lineWidth = 1; ctx.strokeStyle = theme.gridLineHex; ctx.globalAlpha = Math.max(.48, theme.gridLineOpacity);
      ctx.beginPath();
      for (let x=Math.ceil(lo.x-.5); x<=hi.x+.5; x++) {
        const px = worldToScreen({x:x+.5,y:0},view,size).x;
        ctx.moveTo(px,0); ctx.lineTo(px,h);
      }
      for (let y=Math.ceil(lo.y-.5); y<=hi.y+.5; y++) {
        const py = worldToScreen({x:0,y:y+.5},view,size).y;
        ctx.moveTo(0,py); ctx.lineTo(w,py);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
      const lastKey = last?.key;
      for (let y=Math.ceil(lo.y-.5); y<=Math.floor(hi.y+.5); y++) {
        for (let x=Math.ceil(lo.x-.5); x<=Math.floor(hi.x+.5); x++) {
          const key = coordKey(x,y), player = game.board.get(key);
          if (!player) continue;
          const p = worldToScreen({x,y},view,size), r = cell*.29;
          ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          if (key === lastKey) {
            ctx.fillStyle = theme.uiAccent; ctx.globalAlpha = .2;
            ctx.beginPath(); ctx.roundRect(p.x-cell*.46,p.y-cell*.46,cell*.92,cell*.92,cell*.14); ctx.fill();
            ctx.globalAlpha = 1; ctx.strokeStyle = theme.uiAccent; ctx.lineWidth = 1.5; ctx.stroke();
          }
          ctx.strokeStyle = colors[player]; ctx.lineWidth = Math.max(3,cell*.105);
          ctx.shadowColor = 'rgba(0,0,0,.24)'; ctx.shadowBlur = cell*.07; ctx.shadowOffsetY = cell*.035;
          ctx.beginPath();
          if (player === 'X') {
            ctx.moveTo(p.x-r,p.y-r); ctx.lineTo(p.x+r,p.y+r);
            ctx.moveTo(p.x+r,p.y-r); ctx.lineTo(p.x-r,p.y+r);
          } else ctx.arc(p.x,p.y,r,0,Math.PI*2);
          ctx.stroke(); ctx.restore();
        }
      }
      if (game.win && game.win.cells.length > 1) {
        const cells = game.win.cells, a = worldToScreen(cells[0],view,size), b = worldToScreen(cells[cells.length-1],view,size);
        ctx.save(); ctx.lineCap='round'; ctx.strokeStyle=theme.uiAccent; ctx.globalAlpha=.85;
        ctx.shadowColor=theme.uiAccent; ctx.shadowBlur=cell*.18; ctx.lineWidth=cell*.11;
        ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); ctx.restore();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [size, view, game, theme, colors, lastKey]);
  const point = (e: {currentTarget: HTMLDivElement; clientX: number; clientY: number}): Point => {
    const r = e.currentTarget.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top};
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = point(e); pointers.current.set(e.pointerId,p);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 1) gesture.current = {start:p,moved:false};
    else if (gesture.current) gesture.current.moved = true;
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const old = pointers.current.get(e.pointerId); if (!old) return;
    const p = point(e), before = [...pointers.current.values()];
    pointers.current.set(e.pointerId,p);
    const after = [...pointers.current.values()], v = viewRef.current;
    if (after.length >= 2) {
      const d0 = distance(before[0],before[1]), d1 = distance(after[0],after[1]);
      if (d0 > 1 && d1 > 1) update(zoomAt(v,sizeRef.current,midpoint(before[0],before[1]),midpoint(after[0],after[1]),v.cell*d1/d0));
      if (gesture.current) gesture.current.moved = true;
    } else if (gesture.current) {
      if (distance(p,gesture.current.start) > 8) gesture.current.moved = true;
      if (gesture.current.moved) update(panBy(v,p.x-old.x,p.y-old.y));
    }
  };
  const end = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!pointers.current.has(e.pointerId)) return;
    const tap = !cancelled && pointers.current.size === 1 && gesture.current && !gesture.current.moved &&
      distance(point(e),gesture.current.start) <= 8;
    pointers.current.delete(e.pointerId);
    if (tap && interactive) {
      const p = hitCell(point(e),viewRef.current,sizeRef.current); onPlace(p.x,p.y);
    }
    if (!pointers.current.size) gesture.current = null;
    else if (gesture.current) gesture.current.moved = true;
  };
  return <div className="caro-board" ref={host} role="application" tabIndex={0}
    aria-label="Bàn cờ vô hạn. Kéo để di chuyển, chụm để thu phóng. Dùng phím mũi tên để di chuyển, Enter để đánh."
    onPointerDown={down} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)}
    onLostPointerCapture={e=>end(e,true)}
    onWheel={e=>{ const p=point(e); update(zoomAt(viewRef.current,sizeRef.current,p,p,viewRef.current.cell*Math.exp(-e.deltaY*.002))); }}
    onKeyDown={e=>{
      const d: Record<string,Point> = {ArrowLeft:{x:1,y:0},ArrowRight:{x:-1,y:0},ArrowUp:{x:0,y:1},ArrowDown:{x:0,y:-1}};
      if (d[e.key]) {e.preventDefault(); update(panBy(viewRef.current,d[e.key].x*viewRef.current.cell,d[e.key].y*viewRef.current.cell));}
      else if (e.key === 'Enter' && interactive) {e.preventDefault(); onPlace(Math.round(viewRef.current.x),Math.round(viewRef.current.y));}
    }}>
    <canvas ref={canvas} aria-hidden="true"/>
    <span className="caro-board-crosshair" aria-hidden="true"/>
  </div>;
});
