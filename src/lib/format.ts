const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en');

export const credits = (n: number) => whole.format(n);
export const volume = (n: number) => compact.format(n);

export function percent(chance: number) {
	if (chance > 0 && chance < 1) return '<1%';
	if (chance < 100 && chance > 99) return '>99%';
	return `${Math.round(chance)}%`;
}

export const date = (d: Date) =>
	d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });

export const dateTime = (d: Date) =>
	d.toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
