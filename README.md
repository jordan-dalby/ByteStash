# ByteStash
<p align="center">
  <img src="https://raw.githubusercontent.com/jordan-dalby/ByteStash/refs/heads/main/client/public/logo192.png" />
</p>

ByteStash is a self-hosted web application designed to store, organise, and manage your code snippets efficiently. With support for creating, editing, and filtering snippets, ByteStash helps you keep track of your code in one secure place.

![ByteStash App](https://raw.githubusercontent.com/jordan-dalby/ByteStash/refs/heads/main/media/app-image.png)

## Demo
Check out the [ByteStash demo](https://bytestash-demo.pikapod.net/) powered by PikaPods!  
Username: demo  
Password: demodemo

## Features
- Create and Edit Snippets: Easily add new code snippets or update existing ones with an intuitive interface.
- Filter by Language and Content: Quickly find the right snippet by filtering based on programming language or keywords in the content.
- Secure Storage: All snippets are securely stored in a sqlite database (or optionally PostgreSQL), ensuring your code remains safe and accessible only to you.
- AI Integration (MCP): Connect AI assistants such as Claude, OpenAI and Perplexity through a built-in [Model Context Protocol](https://modelcontextprotocol.io) endpoint to search and manage your snippets, authenticated with your existing API key. See [MCP (AI assistants)](#mcp-ai-assistants).

## Howto
### Unraid
ByteStash is now on the Unraid App Store! Install it from [there](https://unraid.net/community/apps).

### PikaPods
Also available on [PikaPods](https://www.pikapods.com/) for [1-click install](https://www.pikapods.com/pods?run=bytestash) from $1/month.

### CoreHost
Also available on [CoreHost](https://corehost.io/p/bytestash?utm_source=github&utm_medium=readme) as a managed app, with automatic updates and nightly backups, in Australia, the US and Poland.

### Docker
ByteStash can also be hosted manually via the docker-compose file:
```yaml
services:
  bytestash:
    image: "ghcr.io/jordan-dalby/bytestash:latest"
    restart: always
    volumes:
      - /your/snippet/path:/data/snippets
    ports:
      - "5000:5000"
    environment:
      # See https://github.com/jordan-dalby/ByteStash/wiki/FAQ#environment-variables
      #ALLOWED_HOSTS: localhost,my.domain.com,my.domain.net
      BASE_PATH: ""
      TOKEN_EXPIRY: 24h
      ALLOW_NEW_ACCOUNTS: "true"
      DEBUG: "true"
      DISABLE_ACCOUNTS: "false"
      DISABLE_INTERNAL_ACCOUNTS: "false"

      # See https://github.com/jordan-dalby/ByteStash/wiki/Single-Sign%E2%80%90on-Setup for more info
      OIDC_ENABLED: "false"
      OIDC_DISPLAY_NAME: ""
      OIDC_ISSUER_URL: ""
      OIDC_CLIENT_ID: ""
      OIDC_CLIENT_SECRET: ""
      OIDC_SCOPES: ""
      # The address you open ByteStash at, e.g. https://bytestash.example.com
      PUBLIC_URL: ""
```

### Admin access
New accounts are never admins. To make your first admin, sign up (or sign in with single sign-on)
as usual, then run this inside the container:

```bash
# Docker Compose, using the service name from your compose file
# ("bytestash" in the example above, "server" in the repo's docker-compose.yaml)
docker compose exec bytestash node src/scripts/admin.js grant <username>

# Plain Docker
docker exec -it <container-name> node src/scripts/admin.js grant <username>

# Kubernetes / Helm
kubectl exec -it deploy/<deployment-name> -- node src/scripts/admin.js grant <username>
```

The change applies straight away, no restart needed. Sign out and back in to see the admin panel.
After that you can add or remove admins from **Admin > Users** in the web UI, or with the same script:

```bash
node src/scripts/admin.js list               # show all admins
node src/scripts/admin.js revoke <username>  # remove admin access
```

If you don't need open sign-ups, set `ALLOW_NEW_ACCOUNTS` to `false` once your accounts exist.

> **Switching from `DISABLE_ACCOUNTS: "true"` to accounts?** Keep `ALLOW_NEW_ACCOUNTS` set to `true`
> until you have created your own account. Anonymous sessions and API keys stop working once accounts
> are enabled. Older versions also let visitors register accounts while accounts
> were disabled, so check **Admin > Users** for any you don't recognise. Share links created before the
> switch keep working; review them under **Admin > Shares**.

> **Upgrading from an older version?** The `ADMIN_USERNAMES` environment variable has been removed
> and is ignored, so accounts listed in it are no longer admins. Run the `grant` command above for each
> account that should be an admin, then delete `ADMIN_USERNAMES` from your configuration. If your
> config had `ADMIN_USERNAMES=admin` (the old default) and sign-ups were open, check that you created
> the `admin` account yourself before you grant it anything.

### Single sign-on (optional)
ByteStash supports any OpenID Connect provider (Authentik, Authelia, Keycloak, Pocket ID, ...).
Register these two URLs in your provider, replacing `https://bytestash.example.com` with your
`PUBLIC_URL` (including `BASE_PATH` if you use one):

- Redirect / callback URL: `https://bytestash.example.com/api/auth/oidc/callback`
- Post-logout redirect URL: `https://bytestash.example.com/auth/logout_callback`

| Variable | Description |
| --- | --- |
| `OIDC_ISSUER_URL` | The issuer URL of your provider, e.g. `https://auth.example.com/application/o/bytestash/` for Authentik or `https://id.example.com` for Pocket ID. |
| `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | The client credentials from your provider. Leave the secret empty for a public client. |
| `OIDC_SCOPES` | Defaults to `openid profile email`. `openid` is always requested. |
| `PUBLIC_URL` | The URL users open ByteStash at. When set, the redirect URLs are built from it instead of the `X-Forwarded-*` headers of your reverse proxy. |
| `OIDC_TOKEN_ENDPOINT_AUTH_METHOD` | `client_secret_post`, `client_secret_basic` or `none`. Detected automatically, only set it if your provider insists on one. |

On startup ByteStash logs whether it could reach the provider, and failed logins log the reason
(and show it on the login page). If your provider uses a certificate from your own CA, mount the CA
certificate into the container and point `NODE_EXTRA_CA_CERTS` at it, e.g.
`NODE_EXTRA_CA_CERTS: /certs/my-ca.crt`.

### PostgreSQL (optional)
ByteStash stores everything in a SQLite database under `/data/snippets` by default. To use
PostgreSQL instead, point ByteStash at an existing database with either a connection string or
the individual settings. The tables are created automatically on first start.

```yaml
    environment:
      DATABASE_URL: "postgres://bytestash:password@postgres:5432/bytestash"
      # or
      POSTGRES_HOST: postgres
      POSTGRES_PORT: "5432"
      POSTGRES_USER: bytestash
      POSTGRES_PASSWORD: password
      POSTGRES_DB: bytestash
```

| Variable | Description |
| --- | --- |
| `DATABASE_URL` / `DATABASE_URL_FILE` | PostgreSQL connection string, or a file containing it (Docker secrets). |
| `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Used when `DATABASE_URL` is not set. Port defaults to `5432`, user and database to `bytestash`. `POSTGRES_PASSWORD_FILE` is also supported. |
| `POSTGRES_SSL` | `true` to require TLS, `no-verify` to skip certificate verification, `false` to disable. |
| `MIGRATE_SQLITE_TO_POSTGRES` | `true` copies the existing SQLite data into PostgreSQL on startup. Only runs while PostgreSQL is empty, so it is safe to leave enabled. |

If neither `DATABASE_URL` nor `POSTGRES_HOST` is set, ByteStash keeps using SQLite. Keep the
`/data/snippets` volume mounted either way: it holds the generated JWT secret (unless
`JWT_SECRET` is set) and the SQLite file used by the migration.

#### Migrating from SQLite to PostgreSQL
1. Take a backup of your `/data/snippets` volume.
2. Add the PostgreSQL settings above together with `MIGRATE_SQLITE_TO_POSTGRES: "true"` and restart
   the container. Users, snippets, shares, API keys and settings are copied across with their
   existing IDs, so share links and API keys keep working.

The migration can also be run by hand once PostgreSQL is configured:

```bash
docker compose exec bytestash node src/scripts/migrateToPostgres.js
# replace whatever is already in PostgreSQL with the SQLite data
docker compose exec bytestash node src/scripts/migrateToPostgres.js --force
```

Changes made while running on PostgreSQL are not copied back to SQLite.

## Tech Stack
- Frontend: React, Tailwind CSS
- Backend: Node.js, Express
- Database: SQLite (default) or PostgreSQL
- Containerisation: Docker

## API Documentation
Once the server is running you can explore the API via Swagger UI. Open
`/api-docs` in your browser to view the documentation for all endpoints.

## MCP (AI assistants)
ByteStash exposes a remote [Model Context Protocol](https://modelcontextprotocol.io)
endpoint so AI assistants such as **Claude** (desktop & web), **OpenAI/ChatGPT** and
**Perplexity** can search, read and manage your snippets directly.

- **Endpoint:** `https://<your-host>/mcp` (or `https://<your-host><BASE_PATH>/mcp` when a
  base path is configured). It is served on the same host/port as the app, so nothing extra
  needs to be exposed in your deployment.
- **Transport:** Streamable HTTP.
- **Auth:** the **same API key** used by the REST API. Create one under
  *Settings → API Keys* in the UI, then send it as `Authorization: Bearer <api-key>`
  (or the `x-api-key` header). The MCP tools only ever access snippets owned by that key.

### Available tools
`list_snippets`, `get_snippet`, `create_snippet`, `update_snippet`, `delete_snippet`,
`list_metadata`.

### Connecting clients
- **Claude Desktop** (`claude_desktop_config.json`):
  ```json
  {
    "mcpServers": {
      "bytestash": {
        "type": "http",
        "url": "https://your-host/mcp",
        "headers": { "Authorization": "Bearer YOUR_API_KEY" }
      }
    }
  }
  ```
- **Claude.ai / web & other custom connectors:** add a custom connector pointing at
  `https://your-host/mcp` and supply the `Authorization: Bearer YOUR_API_KEY` header.
- **OpenAI Responses API:** pass it as an MCP tool:
  ```json
  {
    "type": "mcp",
    "server_label": "bytestash",
    "server_url": "https://your-host/mcp",
    "headers": { "Authorization": "Bearer YOUR_API_KEY" }
  }
  ```
- **Perplexity:** add a remote MCP connector with the URL above and the same
  `Authorization` header.

> The endpoint requires HTTPS for remote clients — terminate TLS at your reverse
> proxy/ingress as you already do for the web UI.

## Contributing
Contributions are welcome! Please submit a pull request or open an issue for any improvements or bug fixes.

### I18n
To add phrases for a new language, follow these steps. Example for `fr` locale:
- Add the locale name to the `Locale` enum in the `client/src/i18n/types.ts` file
- Add the locale name to the `locales` array in the `client/i18next.config.ts` file
- Run translation synchronization: `cd client && npm run i18n:extract`
- Replace all `__TRANSLATE_ME__` lines with the desired phrases
- Create new resources file as `client/src/i18n/resources/fr.ts`
- Update export resources in file `client/src/i18n/resources/index.ts`
- Run the server in development mode: `npm run dev`
- Run the client in development mode: `cd client && npm run start`
