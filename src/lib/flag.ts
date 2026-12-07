export function parseFlag(name: string, value: string | undefined, fallback: boolean) {
	const v = value?.trim().toLowerCase();
	if (!v) return fallback;
	if (v === 'true' || v === '1') return true;
	if (v === 'false' || v === '0') return false;
	throw new Error(`${name} must be true, false, 1 or 0`);
}
