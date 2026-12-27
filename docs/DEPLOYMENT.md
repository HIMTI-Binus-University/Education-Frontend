# Deployment

The [workflow](../.github/workflows/deploy-vps.yml) builds a Docker image, pushes it to
GHCR and restarts one service on the server. The [README](../README.md#branches-and-releases)
lists which branch goes where. A manual run can also be started from GitHub Actions;
production can only be started from `main`.

## What the workflow needs

Actions secrets: `VPS_HOST`, `VPS_USERNAME`, `VPS_SSH_KEY`, `GHCR_USERNAME` and
`GHCR_TOKEN`.

On the server, the Compose file in `/opt/himti-platform` needs these services, on the
same network as Caddy:

```yaml
services:
  education-frontend-dev:
    image: ghcr.io/himti-binus-university/himti-education-frontend:dev
    profiles: [dev]
    networks: [web]
    restart: unless-stopped
  education-frontend-prod:
    image: ghcr.io/himti-binus-university/himti-education-frontend:prod
    profiles: [prod]
    networks: [web]
    restart: unless-stopped
```

Caddy sends each address to its service:

```caddyfile
dev-education.himtibinus.or.id {
    reverse_proxy education-frontend-dev:80
}

education.himtibinus.or.id {
    reverse_proxy education-frontend-prod:80
}
```

## The image

Nginx serves the built files on port 80. Unknown paths return `index.html` so page
links work. `/healthz` answers `ok`. `/api/` returns 404, because the site calls the
backend's own address.

That address is set at build time with `VITE_PUBLIC_API_BASE_URL`. The backend must
allow the site's address in its `src/config/cors.ts`.

To try the image locally:

```bash
docker build -t himti-education .
docker run --rm -p 8080:80 himti-education
```

http://localhost:8080/healthz should answer `ok`. Pages load without data in this
setup.

## After a release

Check `/healthz` on the site, then open the home page and one summary.
