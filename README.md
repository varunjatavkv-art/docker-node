# docker-node

A small learning project that containerizes a Node.js (Express 5) app with Docker and uses Docker Compose to run supporting services (PostgreSQL and Redis).

## Project structure

| File | Purpose |
| --- | --- |
| `main.js` | Express server. `GET /` returns a JSON message. Port comes from `PORT` (default `8000`). |
| `package.json` | ES module project (`"type": "module"`), depends on `express` and `cors`. |
| `Dockerfile` | Builds the app image from `ubuntu`, installs Node.js 18, installs dependencies, runs `node main.js`. |
| `docker-compose.yml` | Starts PostgreSQL and Redis for local development. |
| `.dockerignore` | Keeps `node_modules/` out of the build context. |
| `LEARNINGS.md` | Interview questions, answers and lessons from this project. |

## Prerequisites

- Docker (and Docker Compose v2)
- Node.js 18+ (only if running without Docker)

## Run locally (without Docker)

```bash
npm install
node main.js
# http://localhost:8000
```

## Run with Docker

```bash
# build the image
docker build -t docker-node .

# run it, mapping container port 8000 to host port 8000
docker run -p 8000:8000 docker-node

# use a different port
docker run -e PORT=3000 -p 3000:3000 docker-node
```

Test it:

```bash
curl http://localhost:8000
# {"message":"Hey I am nodejs in container v3"}
```

## Run PostgreSQL and Redis with Docker Compose

```bash
docker compose up -d     # start in background
docker compose ps        # check status
docker compose logs -f   # follow logs
docker compose down      # stop and remove containers
```

| Service | Image | Host port | Container port | Notes |
| --- | --- | --- | --- | --- |
| postgres | `postgres` | 5433 | 5432 | user `postgres`, password `password`, db `review` |
| redis | `redis` | 6380 | 6379 | |

Host ports 5433/6380 avoid clashing with Postgres/Redis already running locally on the default ports.

Connect examples:

```bash
psql -h localhost -p 5433 -U postgres -d review
redis-cli -p 6380
```

> The credentials are for local development only. Do not use them in production.

## Notes

- The Compose file currently does not include the Node app itself; build and run it with `docker build` / `docker run`.
- `node_modules/` is excluded from the build context, so dependencies are always installed fresh inside the image.

See [LEARNINGS.md](LEARNINGS.md) for interview Q&A and key takeaways.
