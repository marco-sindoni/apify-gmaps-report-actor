import type { ComponentRenderProps } from '@openuidev/react-lang';
import { useId, useMemo, useState } from 'react';
import type { NumberFormat } from '../../../modules/types.js';
import { formatNumber } from '../../format.js';
import { isValidPoint } from '../../map/projection.js';
import { fillText } from '../../texts.js';
import { asArray, textOf, useReport } from '../context.js';
import { MapStage, toFrame, useFrame } from './MapStage.js';

/** Sequential palette, light to dark (5 equal-interval classes, spec 007 research R7). */
export const ZONE_COLORS = ['#dbeafe', '#93c5fd', '#60a5fa', '#2563eb', '#1e3a8a'];

interface ZoneCell {
    label: string;
    value: number | null;
    x: number;
    y: number;
    w: number;
    h: number;
}

interface ZoneRow {
    south: number;
    west: number;
    north: number;
    east: number;
}

function boundsOf(r: Record<string, unknown>): ZoneRow | undefined {
    const { south, west, north, east } = r;
    if (!isValidPoint({ lat: south, lng: west }) || !isValidPoint({ lat: north, lng: east })) return undefined;
    const b = { south, west, north, east } as ZoneRow;
    return b.north > b.south && b.east > b.west ? b : undefined;
}

/** Equal-interval classes between min and max; one class when every value is the same. */
export function zoneClasses(values: readonly number[]): { min: number; max: number; count: number } | undefined {
    if (values.length === 0) return undefined;
    const min = Math.min(...values);
    const max = Math.max(...values);
    return { min, max, count: min === max ? 1 : ZONE_COLORS.length };
}

export function classOf(v: number, c: { min: number; max: number; count: number }): number {
    if (c.count === 1) return ZONE_COLORS.length - 1;
    return Math.min(c.count - 1, Math.floor(((v - c.min) / (c.max - c.min)) * c.count));
}

export function ZoneMap({
    props,
}: ComponentRenderProps<{ rows: unknown; value: string; caption?: string; format?: NumberFormat }>) {
    const { texts, basemap, numberLocale } = useReport();
    const patternId = `r-zone-na-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
    const rows = asArray(props.rows) as Record<string, unknown>[];
    const valid = rows
        .map((r) => ({ r, b: r && typeof r === 'object' ? boundsOf(r) : undefined }))
        .filter((x): x is { r: Record<string, unknown>; b: ZoneRow } => x.b !== undefined);
    const hidden = rows.length - valid.length;
    const frame = useFrame(
        valid.flatMap(({ b }) => [
            { lat: b.south, lng: b.west },
            { lat: b.north, lng: b.east },
        ]),
        [rows],
    );
    const format = props.format ?? 'decimal';
    const fmt = (v: number | null) => (v === null ? texts['zoneMap.noValue'] : formatNumber(v, format, numberLocale));

    const cells: ZoneCell[] = useMemo(() => {
        if (!frame) return [];
        return valid.map(({ r, b }) => {
            const nw = toFrame({ lat: b.north, lng: b.west }, frame);
            const se = toFrame({ lat: b.south, lng: b.east }, frame);
            const raw = r[props.value];
            return {
                label: textOf(r.label) || textOf(r.ref),
                value: typeof raw === 'number' && Number.isFinite(raw) ? raw : null,
                x: nw.x,
                y: nw.y,
                w: se.x - nw.x,
                h: se.y - nw.y,
            };
        });
    }, [frame, props.value]);
    const classes = zoneClasses(cells.map((c) => c.value).filter((v): v is number => v !== null));
    const hasNull = cells.some((c) => c.value === null);
    const [selected, setSelected] = useState<ZoneCell | null>(null);
    const notShown =
        hidden > 0 ? fillText(texts['zoneMap.notShown'], { count: formatNumber(hidden, 'count', numberLocale) }) : null;

    if (!frame) {
        return (
            <figure className="r-map">
                <p className="r-empty">{texts['chart.empty']}</p>
                {notShown ? <figcaption className="r-map-note">{notShown}</figcaption> : null}
            </figure>
        );
    }

    const legend = classes
        ? Array.from({ length: classes.count }, (_, k) => {
              const step = (classes.max - classes.min) / classes.count;
              const from = classes.min + step * k;
              const to = classes.count === 1 ? classes.max : classes.min + step * (k + 1);
              return {
                  color: ZONE_COLORS[classes.count === 1 ? ZONE_COLORS.length - 1 : k]!,
                  text: classes.count === 1 ? fmt(from) : `${fmt(from)} – ${fmt(to)}`,
              };
          })
        : [];

    return (
        <MapStage
            frame={frame}
            ariaLabel={props.caption ?? ''}
            draw={({ dragging }) => (
                <>
                    <defs>
                        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
                            <rect width="8" height="8" className="r-zone-na-bg" />
                            <path d="M0 8 L8 0" className="r-zone-na-line" />
                        </pattern>
                    </defs>
                    {cells.map((c, i) => (
                        <rect
                            key={i}
                            className={`r-zone${selected === c ? ' r-zone-selected' : ''}`}
                            x={c.x}
                            y={c.y}
                            width={c.w}
                            height={c.h}
                            fill={
                                c.value === null || !classes
                                    ? `url(#${patternId})`
                                    : ZONE_COLORS[
                                          classes.count === 1 ? ZONE_COLORS.length - 1 : classOf(c.value, classes)
                                      ]
                            }
                            onClick={() => {
                                if (!dragging()) setSelected(c);
                            }}
                        >
                            <title>{`${c.label}: ${fmt(c.value)}`}</title>
                        </rect>
                    ))}
                </>
            )}
            caption={
                <>
                    {props.caption ? <span>{props.caption}</span> : null}
                    <span className="r-zone-legend" aria-label={texts['zoneMap.legend']}>
                        {legend.map((l, k) => (
                            <span key={k} className="r-zone-legend-item">
                                <span className="r-zone-swatch" style={{ background: l.color }} />
                                {l.text}
                            </span>
                        ))}
                        {hasNull ? (
                            <span className="r-zone-legend-item">
                                <span className="r-zone-swatch r-zone-swatch-na" />
                                {texts['zoneMap.noValue']}
                            </span>
                        ) : null}
                    </span>
                    {basemap?.kind !== 'tiles' ? <span className="r-map-note">{texts['map.neutral']}</span> : null}
                    {notShown ? <span className="r-map-note">{notShown}</span> : null}
                    {selected ? (
                        <span className="r-map-selected">{`${selected.label}: ${fmt(selected.value)}`}</span>
                    ) : null}
                </>
            }
        />
    );
}
