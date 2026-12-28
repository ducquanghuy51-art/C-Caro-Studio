export interface BoardView { x: number; y: number; cell: number }
export interface Point { x: number; y: number }
export interface ViewSize { width: number; height: number }
export const MIN_CELL = 28, MAX_CELL = 88;
export function screenToWorld(p: Point, view: BoardView, size: ViewSize): Point {
  return { x: view.x + (p.x - size.width / 2) / view.cell, y: view.y + (p.y - size.height / 2) / view.cell };
}
export function worldToScreen(p: Point, view: BoardView, size: ViewSize): Point {
  return { x: size.width / 2 + (p.x - view.x) * view.cell, y: size.height / 2 + (p.y - view.y) * view.cell };
}
export function zoomAt(view: BoardView, size: ViewSize, from: Point, to: Point, cell: number): BoardView {
  const anchor = screenToWorld(from, view, size), next = Math.max(MIN_CELL, Math.min(MAX_CELL, cell));
  return { cell: next, x: anchor.x - (to.x - size.width / 2) / next, y: anchor.y - (to.y - size.height / 2) / next };
}
export function panBy(view: BoardView, dx: number, dy: number): BoardView {
  return { ...view, x: view.x - dx / view.cell, y: view.y - dy / view.cell };
}
export function hitCell(p: Point, view: BoardView, size: ViewSize): Point {
  const w = screenToWorld(p, view, size);
  return { x: Math.round(w.x), y: Math.round(w.y) };
}
