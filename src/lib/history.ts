export interface PricePoint {
	t: Date;
	price: number;
}

const HOUR = 3_600_000;

export const ranges = {
	'1H': HOUR,
	'6H': 6 * HOUR,
	'1D': 24 * HOUR,
	'1W': 7 * 24 * HOUR,
	'1M': 30 * 24 * HOUR,
	All: null
} as const;

export type Range = keyof typeof ranges;

export function priceWindow(
	points: readonly PricePoint[],
	{ end, span, current }: { end: Date; span: number | null; current?: number }
): PricePoint[] {
	const first = points[0];
	if (!first) return [];

	const start = span === null ? first.t : new Date(end.getTime() - span);
	const before = points.findLast((p) => p.t <= start);
	const line = points.filter((p) => p.t > start && p.t <= end);
	if (before) line.unshift({ t: start, price: before.price });

	const last = line.at(-1);
	if (!last) return [];
	line.push({ t: end, price: current ?? last.price });
	return thin(line, (end.getTime() - line[0]!.t.getTime()) / MAX_POINTS);
}

const MAX_POINTS = 200;

function thin(line: PricePoint[], gap: number) {
	const out: PricePoint[] = [];
	for (const p of line) {
		const prev = out.at(-1);
		if (prev && out.length > 1 && p.t.getTime() - prev.t.getTime() < gap) out[out.length - 1] = p;
		else out.push(p);
	}
	return out;
}

export const priceAt = (points: readonly PricePoint[], t: Date) =>
	points.findLast((p) => p.t <= t) ?? points[0];
