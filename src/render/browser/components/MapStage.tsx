/**
 * Frame, zoom, drag and street background shared by PlaceMap and ZoneMap (spec 005 FR-023, spec 007 R7).
 * The content is drawn by the caller in frame coordinates.
 */
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { fitZoom, pixelBounds, project, TILE_SIZE, type Point } from '../../map/projection.js';
import { useReport } from '../context.js';

const FRAME_W = 1024;
const FRAME_H = 640;
const PADDING = 32;
export const ZOOMS = [1, 1.5, 2];

export interface Frame {
    zoom: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
}

/** The frame of the map: the embedded tiles when there are, otherwise the points fitted in a fixed box. */
export function useFrame(points: readonly Point[], deps: readonly unknown[]): Frame | undefined {
    const { basemap } = useReport();
    return useMemo(() => {
        if (points.length === 0) return undefined;
        if (basemap?.kind === 'tiles' && basemap.tiles.length > 0) {
            const xs = basemap.tiles.map((t) => t.x);
            const ys = basemap.tiles.map((t) => t.y);
            return {
                zoom: basemap.zoom,
                originX: basemap.origin.x,
                originY: basemap.origin.y,
                width: (Math.max(...xs) - Math.min(...xs) + 1) * TILE_SIZE,
                height: (Math.max(...ys) - Math.min(...ys) + 1) * TILE_SIZE,
            };
        }
        const zoom = fitZoom(points, FRAME_W, FRAME_H, PADDING, 17);
        const b = pixelBounds(points, zoom);
        return {
            zoom,
            originX: (b.minX + b.maxX) / 2 - FRAME_W / 2,
            originY: (b.minY + b.maxY) / 2 - FRAME_H / 2,
            width: FRAME_W,
            height: FRAME_H,
        };
    }, [...deps, basemap]);
}

/** Position of a point in frame coordinates. */
export function toFrame(p: Point, frame: Frame): { x: number; y: number } {
    const g = project(p, frame.zoom);
    return { x: g.x - frame.originX, y: g.y - frame.originY };
}

export interface StageView {
    frame: Frame;
    /** Current zoom factor (1, 1.5, 2). */
    factor: number;
    /** True while the pointer gesture is a drag, so a click at its end is not a selection. */
    dragging(): boolean;
}

export function MapStage(props: {
    frame: Frame;
    ariaLabel: string;
    draw: (view: StageView) => ReactNode;
    caption: ReactNode;
}) {
    const { frame } = props;
    const { texts, basemap } = useReport();
    const [zoomIndex, setZoomIndex] = useState(0);
    const [center, setCenter] = useState<{ x: number; y: number } | null>(null);
    const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);

    const factor = ZOOMS[zoomIndex]!;
    const viewW = frame.width / factor;
    const viewH = frame.height / factor;
    const c = center ?? { x: frame.width / 2, y: frame.height / 2 };
    const clamp = (v: number, size: number, total: number) => Math.min(Math.max(v, size / 2), total - size / 2);
    const cx = clamp(c.x, viewW, frame.width);
    const cy = clamp(c.y, viewH, frame.height);
    const viewBox = `${cx - viewW / 2} ${cy - viewH / 2} ${viewW} ${viewH}`;

    const scale = () => {
        const rect = svgRef.current?.getBoundingClientRect();
        return rect ? { sx: viewW / rect.width, sy: viewH / rect.height } : { sx: 1, sy: 1 };
    };
    const onDown = (e: PointerEvent<SVGSVGElement>) => {
        drag.current = { x: e.clientX, y: e.clientY, cx, cy, moved: false };
    };
    const onMove = (e: PointerEvent<SVGSVGElement>) => {
        const d = drag.current;
        if (!d || factor === 1) return;
        const { sx, sy } = scale();
        const dx = (e.clientX - d.x) * sx;
        const dy = (e.clientY - d.y) * sy;
        if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
        setCenter({ x: d.cx - dx, y: d.cy - dy });
    };
    const onUp = () => {
        drag.current = null;
    };

    return (
        <figure className="r-map">
            <div className="r-map-stage">
                <svg
                    ref={svgRef}
                    viewBox={viewBox}
                    preserveAspectRatio="xMidYMid slice"
                    role="img"
                    aria-label={props.ariaLabel}
                    onPointerDown={onDown}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerLeave={onUp}
                    style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
                >
                    <rect x="0" y="0" width={frame.width} height={frame.height} className="r-map-bg" />
                    {basemap?.kind === 'tiles'
                        ? basemap.tiles.map((t) => (
                              <image
                                  key={`${t.x}:${t.y}`}
                                  href={t.dataUri}
                                  x={t.x * TILE_SIZE - frame.originX}
                                  y={t.y * TILE_SIZE - frame.originY}
                                  width={TILE_SIZE}
                                  height={TILE_SIZE}
                              />
                          ))
                        : null}
                    {props.draw({ frame, factor, dragging: () => drag.current?.moved ?? false })}
                </svg>
                <div className="r-map-controls">
                    <button
                        type="button"
                        aria-label={texts['map.zoomIn']}
                        title={texts['map.zoomIn']}
                        disabled={zoomIndex >= ZOOMS.length - 1}
                        onClick={() => setZoomIndex(zoomIndex + 1)}
                    >
                        +
                    </button>
                    <button
                        type="button"
                        aria-label={texts['map.zoomOut']}
                        title={texts['map.zoomOut']}
                        disabled={zoomIndex === 0}
                        onClick={() => {
                            setZoomIndex(zoomIndex - 1);
                            if (zoomIndex - 1 === 0) setCenter(null);
                        }}
                    >
                        −
                    </button>
                </div>
                {basemap?.kind === 'tiles' ? <div className="r-map-attribution">{basemap.attribution}</div> : null}
            </div>
            <figcaption className="r-map-caption">{props.caption}</figcaption>
        </figure>
    );
}
