# Stonks

A self-hosted prediction market for you and your friends, played with free credits instead of money.

## Running

Configuration is read from the environment at startup (see [`.env.example`](.env.example)):

| Variable              | Description                                                           |
| --------------------- | --------------------------------------------------------------------- |
| `DATABASE_URL`        | Path to the SQLite database file. Migrations run automatically.       |
| `ORIGIN`              | Public URL of the app, e.g. `https://stonks.example.com`.             |
| `BETTER_AUTH_SECRET`  | Random secret, e.g. from `openssl rand -base64 32`.                   |
| `AUTH_RATE_LIMIT`     | Set to `false` to disable login rate limiting.                        |
| `AUTH_PASSWORD_LOGIN` | Set to `false` to disable password login.                             |
| `OIDC_ISSUER`         | Issuer URL of an OIDC provider.                                       |
| `OIDC_CLIENT_ID`      | OIDC client ID.                                                       |
| `OIDC_CLIENT_SECRET`  | OIDC client secret.                                                   |
| `OIDC_PROVIDER_NAME`  | Name on the login button, default `SSO`.                              |
| `OIDC_SCOPES`         | Requested scopes, default `openid profile email`.                     |
| `OIDC_AUTO_LAUNCH`    | Set to `true` for automatic SSO login.`/login?autoLaunch=0` skips it. |

With Docker:

```sh
docker run -d -p 3000:3000 -v stonks:/data \
  -e ORIGIN=http://localhost:3000 -e BETTER_AUTH_SECRET=... \
  ghcr.io/koyfm/stonks:latest
```

With Nix:

```sh
nix build
DATABASE_URL=/var/lib/stonks/stonks.db ORIGIN=http://localhost:3000 BETTER_AUTH_SECRET=... ./result/bin/stonks
```

## Developing

```sh
nix develop
cp .env.example .env
npm install
npm run db:seed      # optional demo data
npm run dev
```

### Tests

The e2e tests run against a temporary database. The `user` fixture in [`e2e/fixtures.ts`](e2e/fixtures.ts) signs up a fresh, logged-in user with any role in one line, and [`e2e/db.ts`](e2e/db.ts) can move time along (close a market, expire a proposal) so multi-user flows run in seconds:

```ts
test('example', async ({ user }) => {
	const alice = await user('Alice');
	const bob = await user('Bob', 'resolver');
	const id = await createMarket(alice.page, 'Will it work?');
	closeMarket(id);
	await bob.page.goto(`/market/${id}`);
});
```

To watch a run: `E2E_SLOWMO=1000 npm run test:e2e -- --headed --workers=1`. After a failure, `npx playwright show-report` opens the report, with a screenshot and a step-by-step trace of each failed test.
