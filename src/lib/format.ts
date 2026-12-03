const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en');

export const credits = (n: number) => whole.format(n);
export const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + credits(Math.abs(n));

export const trend = (n: number) => (n > 0 ? 'text-yes' : n < 0 ? 'text-no' : 'text-muted');

export const volume = (n: number) => compact.format(n);

export function percent(chance: number) {
	if (chance > 0 && chance < 1) return '<1%';
	if (chance < 100 && chance > 99) return '>99%';
	return `${Math.round(chance)}%`;
}

const sizeUnits = ['B', 'KB', 'MB', 'GB'];

export function fileSize(bytes: number) {
	const unit = Math.min(
		Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1024)),
		sizeUnits.length - 1
	);
	return `${Math.round((bytes / 1024 ** unit) * 10) / 10} ${sizeUnits[unit]}`;
}

export const time = (d: Date) => d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });

export const shortDate = (d: Date) =>
	d.toLocaleDateString('en', { month: 'short', day: 'numeric' });

export const date = (d: Date) =>
	d.toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });

export const dateTime = (d: Date) =>
	d.toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
