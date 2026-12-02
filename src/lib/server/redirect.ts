export function safeRedirect(to: string | null, url: URL) {
	const target = new URL(to ?? '/', url);
	return target.origin === url.origin ? target.pathname + target.search : '/';
}
