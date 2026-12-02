import { db } from '#lib/server/db/index.ts';
import { getMarketImage } from '#lib/server/markets/images.ts';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const image = getMarketImage(db, params.id);
	if (!image) error(404, 'No picture');
	return new Response(new Uint8Array(image.data), {
		headers: {
			'content-type': image.type,
			'cache-control': 'public, max-age=86400',
			'x-content-type-options': 'nosniff'
		}
	});
};
