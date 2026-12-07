const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const cents = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '');

export const count = (n: number) => whole.format(n);
export const signed = (n: number) => sign(n) + count(Math.abs(n));

export const money = (amount: number) => dollars.format(amount / 100);
export const signedMoney = (amount: number) => sign(amount) + money(Math.abs(amount));
export const price = (amount: number) => `${cents.format(amount)}¢`;

export const toAmount = (value: number) => Math.round(value * 100);
export const fromAmount = (amount: number) => amount / 100;

export const trend = (n: number) => (n > 0 ? 'text-yes' : n < 0 ? 'text-no' : 'text-muted');

export const volume = (amount: number) => `$${compact.format(amount / 100)}`;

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
