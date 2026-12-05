type Point = {
  x: number;
  y: number;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function cameraFocusPoint(point: Point, view: Point, frame: Point): Point {
  const scale = Math.max(view.x / frame.x, view.y / frame.y);
  const shownWidth = frame.x * scale;
  const shownHeight = frame.y * scale;
  return {
    x: clamp((point.x - (view.x - shownWidth) / 2) / shownWidth),
    y: clamp((point.y - (view.y - shownHeight) / 2) / shownHeight),
  };
}
