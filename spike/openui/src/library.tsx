import { defineComponent } from '@openuidev/react-lang';
import { openuiLibrary } from '@openuidev/react-ui/genui-lib';
import { z } from 'zod/v4';

/**
 * Custom component: proves we can add our own components (map, heatmap) next to the
 * built-in library, and that they receive Query data by reference.
 */
export const ClusterMap = defineComponent({
    name: 'ClusterMap',
    description: 'Map of places as dots, positioned by latitude/longitude. Pass the rows of a Query result.',
    props: z.object({
        points: z.array(z.object({ lat: z.number(), lng: z.number(), label: z.string(), highlight: z.boolean().optional() })),
        caption: z.string().optional(),
    }),
    component: ({ props }) => {
        const pts = props.points ?? [];
        if (pts.length === 0) return <div style={{ padding: 16, color: '#5B6270' }}>No data</div>;
        const lats = pts.map((p) => p.lat);
        const lngs = pts.map((p) => p.lng);
        const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
        const W = 560;
        const H = 360;
        const x = (lng: number) => 20 + ((lng - minLng) / (maxLng - minLng || 1)) * (W - 40);
        const y = (lat: number) => 20 + (1 - (lat - minLat) / (maxLat - minLat || 1)) * (H - 40);
        return (
            <figure style={{ margin: 0 }}>
                <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label={props.caption ?? 'Map of places'}>
                    <rect x={0} y={0} width={W} height={H} rx={10} fill="#EEF1F5" />
                    {pts.map((p, i) => (
                        <circle key={i} cx={x(p.lng)} cy={y(p.lat)} r={p.highlight ? 6 : 4} fill={p.highlight ? '#D9661A' : '#2F5BD8'} fillOpacity={0.8}>
                            <title>{p.label}</title>
                        </circle>
                    ))}
                </svg>
                {props.caption ? <figcaption style={{ fontSize: 12, color: '#5B6270' }}>{props.caption}</figcaption> : null}
            </figure>
        );
    },
});

export const library = openuiLibrary.extend({
    components: { add: [{ component: ClusterMap, slots: ['Card.children'] }] },
});

/** Curated subset, to measure how much removing components shrinks the system prompt. */
const keep = new Set(['Stack', 'Card', 'CardHeader', 'TextContent', 'Callout', 'Table', 'Col', 'HorizontalBarChart', 'BarChart', 'Series', 'ScatterChart', 'ScatterSeries', 'Point', 'PieChart', 'Tabs', 'TabItem', 'ClusterMap']);
export function slim() {
    const remove = Object.keys(library.components).filter((n) => !keep.has(n));
    return library.extend({ components: { remove } });
}
