import { eq } from 'drizzle-orm';
import { UserError } from '../accounts.ts';
import { market, marketImage } from '../db/market.schema.ts';
import type { Db } from '../db/types.ts';

export const MAX_IMAGE_BYTES = 512 * 1024;
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export async function readImage(file: FormDataEntryValue | null) {
	if (!(file instanceof File) || file.size === 0) return null;
	if (!imageTypes.includes(file.type))
		throw new UserError('The picture must be a PNG, JPEG, WebP or GIF');
	if (file.size > MAX_IMAGE_BYTES) throw new UserError('The picture must be smaller than 512 KB');
	return { type: file.type, data: Buffer.from(await file.arrayBuffer()) };
}

export function saveMarketImage(db: Db, marketId: string, image: { type: string; data: Buffer }) {
	db.insert(marketImage)
		.values({ marketId, ...image })
		.run();
	db.update(market).set({ hasImage: true }).where(eq(market.id, marketId)).run();
}

export const getMarketImage = (db: Db, marketId: string) =>
	db.select().from(marketImage).where(eq(marketImage.marketId, marketId)).get();
