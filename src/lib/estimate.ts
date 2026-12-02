export interface Level {
	price: number;
	shares: number;
}

export function estimate(levels: readonly Level[], side: 'buy' | 'sell', amount: number) {
	let shares = 0;
	let credits = 0;
	let left = amount;
	for (const level of levels) {
		if (left <= 0) break;
		const size =
			side === 'buy'
				? Math.min(level.shares, Math.floor(left / level.price))
				: Math.min(level.shares, left);
		if (size <= 0) break;
		shares += size;
		credits += size * level.price;
		left -= side === 'buy' ? size * level.price : size;
	}
	return { shares, credits, averagePrice: shares ? credits / shares : 0 };
}
