import type { IncomingMessage } from 'node:http';
import {
	OAuth2Server,
	type MutableRedirectUri,
	type MutableResponse,
	type MutableToken,
	type TokenRequestIncomingMessage
} from 'oauth2-mock-server';

const PORT = 9400;
const IDENTITY_COOKIE = 'e2e_sso_identity';

interface Identity {
	sub: string;
	email: string;
	name: string;
}

const server = new OAuth2Server();
await server.issuer.keys.generate('RS256');

// Identities are picked per browser via a cookie, so parallel tests don't interfere.
const identitiesByCode = new Map<string, Identity>();

function readIdentity(req: IncomingMessage) {
	for (const cookie of req.headers.cookie?.split(/;\s*/) ?? []) {
		const [name, value] = cookie.split('=');
		if (name === IDENTITY_COOKIE && value) return JSON.parse(decodeURIComponent(value)) as Identity;
	}
}

function decodeJwt(jwt: string) {
	const payload = jwt.split('.')[1] ?? '';
	return JSON.parse(Buffer.from(payload, 'base64url').toString()) as Partial<Identity>;
}

server.service.on(
	'beforeAuthorizeRedirect',
	({ url }: MutableRedirectUri, req: IncomingMessage) => {
		const code = url.searchParams.get('code');
		const identity = readIdentity(req);
		if (code && identity) identitiesByCode.set(code, identity);
	}
);

server.service.on('beforeTokenSigning', (token: MutableToken, req: TokenRequestIncomingMessage) => {
	const identity = req.body.code && identitiesByCode.get(req.body.code);
	if (identity) Object.assign(token.payload, identity, { email_verified: true });
});

server.service.on('beforeUserinfo', (response: MutableResponse, req: IncomingMessage) => {
	const token = req.headers.authorization?.replace(/^Bearer /, '');
	if (!token) return;
	const { sub, email, name } = decodeJwt(token);
	response.body = { sub, email, name, email_verified: true };
});

await server.start(PORT, 'localhost');
console.log(`mock OIDC provider at ${server.issuer.url}`);
