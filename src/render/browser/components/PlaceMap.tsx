import type { ComponentRenderProps } from '@openuidev/react-lang';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { MAP_HIGHLIGHTED_ROWS } from '../../components-spec.js';
import { formatNumber } from '../../format.js';
import { fitZoom, isValidPoint, pixelBounds, project, TILE_SIZE, type Point } from '../../map/projection.js';
import { fillText } from '../../texts.js';
import { asArray, textOf, useReport } from '../context.js';

const FRAME_W = 1024;
const FRAME_H = 640;
const PADDING = 32;
const CLUSTER_PX = 26;
const ZOOMS = [1, 1.5, 2];

interface MapPoint extends Point {
    name: string;
    highlighted: boolean;
    x: number;
    y: number;
}

interface Frame {
    zoom: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
}

interface Cluster {
    x: number;
    y: number;
    points: MapPoint[];
}

/** Groups points closer than CLUSTER_PX on screen (FR-023). */
function cluster(points: MapPoint[], unit: number): Cluster[] {
    const cells = new Map<string, Cluster>();
    for (const p of points) {
        const key = `${Math.floor(p.x / unit)}:${Math.floor(p.y / unit)}`;
        const c = cells.get(key);
        if (c) c.points.push(p);
        else cells.set(key, { x: 0, y: 0, points: [p] });
    }
    return [...cells.values()].map((c) => ({
        points: c.points,
        x: c.points.reduce((s, p) => s + p.x, 0) / c.points.length,
        y: c.points.reduce((s, p) => s + p.y, 0) / c.points.length,
    }));
}

export function PlaceMap({ props }: ComponentRenderProps<{ rows: unknown; caption?: string }>) {
    const { texts, basemap, numberLocale } = useReport();
    const rows = asArray(props.rows) as Record<string, unknown>[];
    const valid = rows.map((r, i) => ({ r, i })).filter(({ r }) => r && isValidPoint({ lat: r.lat, lng: r.lng }));
    const hidden = rows.length - valid.length;

    const frame: Frame | undefined = useMemo(() => {
        const pts = valid.map(({ r }) => ({ lat: r.lat as number, lng: r.lng as number }));
        if (pts.length === 0) return undefined;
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
        const zoom = fitZoom(pts, FRAME_W, FRAME_H, PADDING, 17);
        const b = pixelBounds(pts, zoom);
        return {
            zoom,
            originX: (b.minX + b.maxX) / 2 - FRAME_W / 2,
            originY: (b.minY + b.maxY) / 2 - FRAME_H / 2,
            width: FRAME_W,
            height: FRAME_H,
        };
    }, [rows, basemap]);

    const points: MapPoint[] = useMemo(() => {
        if (!frame) return [];
        return valid.map(({ r, i }) => {
            const p = { lat: r.lat as number, lng: r.lng as number };
            const g = project(p, frame.zoom);
            return {
                ...p,
                name: textOf(r.name) || textOf(r.title),
                highlighted: i < MAP_HIGHLIGHTED_ROWS,
                x: g.x - frame.originX,
                y: g.y - frame.originY,
            };
        });
    }, [frame]);

    const [zoomIndex, setZoomIndex] = useState(0);
    const [center, setCenter] = useState<{ x: number; y: number } | null>(null);
    const [selected, setSelected] = useState<Cluster | null>(null);
    const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);

    if (!frame) {
        return (
            <figure className="r-map">
                <p className="r-empty">{texts['chart.empty']}</p>
                {hidden > 0 ? (
                    <figcaption className="r-map-note">
                        {fillText(texts['map.notShown'], { count: formatNumber(hidden, 'count', numberLocale) })}
                    </figcaption>
                ) : null}
            </figure>
        );
    }

    const factor = ZOOMS[zoomIndex]!;
    const viewW = frame.width / factor;
    const viewH = frame.height / factor;
    const c = center ?? { x: frame.width / 2, y: frame.height / 2 };
    const clamp = (v: number, size: number, total: number) => Math.min(Math.max(v, size / 2), total - size / 2);
    const cx = clamp(c.x, viewW, frame.width);
    const cy = clamp(c.y, viewH, frame.height);
    const viewBox = `${cx - viewW / 2} ${cy - viewH / 2} ${viewW} ${viewH}`;
    const unit = CLUSTER_PX / factor;
    const clusters = cluster(points, unit);
    const r = 6 / factor;

    const toFrame = (e: PointerEvent) => {
        const rect = svgRef.current?.getBoundingClientRect();
        return rect ? { sx: viewW / rect.width, sy: viewH / rect.height } : { sx: 1, sy: 1 };
    };
    const onDown = (e: PointerEvent<SVGSVGElement>) => {
        drag.current = { x: e.clientX, y: e.clientY, cx, cy, moved: false };
    };
    const onMove = (e: PointerEvent<SVGSVGElement>) => {
        const d = drag.current;
        if (!d || factor === 1) return;
        const { sx, sy } = toFrame(e);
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
                    aria-label={props.caption ?? ''}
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
                    {clusters.map((cl, i) => {
                        const hl = cl.points.some((p) => p.highlighted);
                        const many = cl.points.length > 1;
                        return (
                            <g
                                key={i}
                                className={`r-map-point${hl ? ' r-map-hl' : ''}`}
                                onClick={() => {
                                    if (!drag.current?.moved) setSelected(cl);
                                }}
                            >
                                <title>{cl.points.map((p) => p.name).join(', ')}</title>
                                <circle cx={cl.x} cy={cl.y} r={many ? r * 1.8 : r} />
                                {many ? (
                                    <text x={cl.x} y={cl.y} dy="0.35em" textAnchor="middle" fontSize={11 / factor}>
                                        {String(cl.points.length)}
                                    </text>
                                ) : null}
                            </g>
                        );
                    })}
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
            <figcaption className="r-map-caption">
                {props.caption ? <span>{props.caption}</span> : null}
                <span className="r-map-note">
                    <span className="r-map-key" /> {texts['map.highlighted']}
                </span>
                {basemap?.kind !== 'tiles' ? <span className="r-map-note">{texts['map.neutral']}</span> : null}
                {hidden > 0 ? (
                    <span className="r-map-note">
                        {fillText(texts['map.notShown'], { count: formatNumber(hidden, 'count', numberLocale) })}
                    </span>
                ) : null}
                {selected ? (
                    <span className="r-map-selected">{selected.points.map((p) => p.name).join(', ')}</span>
                ) : null}
            </figcaption>
        </figure>
    );
}
