export interface Level {
	price: number;
	shares: number;
}

export function estimate(levels: readonly Level[], wanted: number) {
	let shares = 0;
	let credits = 0;
	for (const level of levels) {
		const size = Math.min(level.shares, wanted - shares);
		if (size <= 0) break;
		shares += size;
		credits += size * level.price;
	}
	return { shares, credits, averagePrice: shares ? credits / shares : 0 };
}

export function affordable(levels: readonly Level[], budget: number) {
	let shares = 0;
	let left = budget;
	for (const level of levels) {
		const size = Math.min(level.shares, Math.floor(left / level.price));
		shares += size;
		left -= size * level.price;
		if (size < level.shares) break;
	}
	return shares;
}
