# Learnings and Interview Q&A

Based on this project: a Node.js/Express app, a Dockerfile, and a Docker Compose file with PostgreSQL and Redis.

## Key learnings from this project

1. **Layer caching order matters.** The Dockerfile copies `package.json` and `package-lock.json` and runs `npm install` *before* copying `main.js`. Code changes then don't invalidate the dependency layer, so rebuilds are fast.
2. **`.dockerignore` is important.** Excluding `node_modules` keeps the build context small and prevents host-built (possibly OS-specific) modules from being copied in.
3. **Port mapping is `host:container`.** In Compose, `5433:5432` exposes Postgres' internal 5432 on host 5433, avoiding conflicts with a local install.
4. **Configuration through environment variables.** `process.env.PORT || 8000` lets the same image run anywhere; Compose uses `environment:` for Postgres setup.
5. **`ENTRYPOINT` in exec form** (`["node", "main.js"]`) makes Node PID 1 so it receives signals such as `SIGTERM`.
6. **Compose describes multi-container setups declaratively**, replacing several long `docker run` commands with one file.

## Possible improvements

- Use a smaller base image: `FROM node:18-alpine` (or a newer LTS) instead of installing Node on `ubuntu`.
- Combine `RUN` commands and clean apt caches to reduce layers and image size.
- Use `npm ci --omit=dev` for reproducible installs.
- Use `WORKDIR /app` (an absolute path); the current `WORKDIR app` resolves to `/app` only because the default working directory is `/`.
- Run as a non-root user (`USER node`).
- Add a `EXPOSE 8000` and a `HEALTHCHECK`.
- Add `volumes:` for Postgres so data survives `docker compose down`.
- Pin image versions (`postgres:16`, `redis:7`) instead of implicit `latest`.
- Move secrets to an `.env` file or Docker secrets; add the app as a Compose service with `depends_on`.
- `version:` in `docker-compose.yml` is obsolete in Compose v2 and can be removed.

---

## Interview questions and answers

### Docker basics

**Q1. What is Docker and why use it?**
Docker packages an application with its dependencies into a container that runs the same on any machine with Docker. It gives consistent environments, fast startup, isolation and easy deployment.

**Q2. Container vs virtual machine?**
A VM virtualizes hardware and runs a full guest OS, so it is heavy. Containers share the host kernel and isolate processes using namespaces and cgroups, so they are lightweight and start in seconds.

**Q3. Image vs container?**
An image is a read-only template made of layers. A container is a running (or stopped) instance of an image with a writable layer on top.

**Q4. What is a Dockerfile?**
A text file of instructions (`FROM`, `RUN`, `COPY`, ...) that `docker build` uses to create an image.

**Q5. What does each instruction in our Dockerfile do?**
- `FROM ubuntu`: base image.
- `RUN apt-get ...`, `RUN curl ...`: install curl and Node.js 18 from NodeSource.
- `WORKDIR app`: sets the working directory (created if missing).
- `COPY package*.json`: copies manifests first for caching.
- `RUN npm install`: installs dependencies.
- `COPY main.js`: copies the source.
- `ENTRYPOINT ["node","main.js"]`: the command that runs when the container starts.

**Q6. `RUN` vs `CMD` vs `ENTRYPOINT`?**
`RUN` executes at build time and creates a layer. `CMD` sets the default command/arguments, which can be overridden at `docker run`. `ENTRYPOINT` sets the fixed executable; arguments from `CMD` or the command line are appended. They are often combined: `ENTRYPOINT ["node"]` with `CMD ["main.js"]`.

**Q7. `COPY` vs `ADD`?**
Both copy files in. `ADD` can also extract local tar archives and fetch URLs. Prefer `COPY` for clarity.

**Q8. Shell form vs exec form?**
Shell form (`CMD node main.js`) runs via `/bin/sh -c`, so the shell is PID 1 and may not forward signals. Exec form (`["node","main.js"]`) runs the process directly, which is better for graceful shutdown.

**Q9. Why copy `package.json` before the source code?**
Docker caches each layer. If `package.json` is unchanged, the `npm install` layer is reused even when source code changes, which speeds up builds.

**Q10. What is `.dockerignore` and why use it?**
It lists files excluded from the build context (like `node_modules`, `.git`, logs). This speeds up builds, reduces image size and avoids leaking secrets.

**Q11. How do image layers work?**
Each instruction that changes the filesystem creates a read-only layer. Layers are cached and shared between images. A container adds a thin writable layer on top (copy-on-write).

**Q12. How would you reduce the image size?**
Use a slim/alpine base image, multi-stage builds, combine `RUN` steps and remove caches (`rm -rf /var/lib/apt/lists/*`), install only production dependencies, and use `.dockerignore`.

**Q13. What is a multi-stage build?**
A Dockerfile with multiple `FROM` stages. You build in one stage (with compilers/dev tools) and copy only the artifacts into a small final stage.

**Q14. `EXPOSE` vs `-p`?**
`EXPOSE` is documentation of the port the app listens on. `-p host:container` actually publishes the port to the host.

**Q15. Why must the app listen on `0.0.0.0` in a container?**
Listening only on `127.0.0.1` makes it reachable just inside the container. Express's `app.listen(PORT)` without a host binds to all interfaces, so published ports work.

**Q16. How do you pass configuration to a container?**
`-e KEY=value`, `--env-file`, Compose `environment:`/`env_file:`, or secrets/configs for sensitive data. Our app reads `PORT` this way.

**Q17. Do containers keep data after removal?**
No. The writable layer is deleted with the container. Use volumes (or bind mounts) for persistence, e.g. a volume at `/var/lib/postgresql/data`.

**Q18. Volume vs bind mount?**
A volume is managed by Docker (`/var/lib/docker/volumes`) and is preferred for persistent data. A bind mount maps a specific host path, handy for development.

**Q19. Useful commands?**
`docker build -t name .`, `docker run -d -p 8000:8000 name`, `docker ps [-a]`, `docker logs -f <c>`, `docker exec -it <c> sh`, `docker stop/rm <c>`, `docker images`, `docker rmi`, `docker system prune`.

**Q20. Bridge, host and none networks?**
Bridge (default) gives containers a private network with NAT. Host shares the host's network stack. None disables networking.

### Docker Compose

**Q21. What is Docker Compose?**
A tool to define and run multi-container applications with a YAML file, using one command (`docker compose up`).

**Q22. How do containers in Compose talk to each other?**
Compose creates a default network where services reach each other by service name. A Node app in the same Compose file would connect to Postgres at `postgres:5432` and Redis at `redis:6379`, not `localhost` and not the host ports.

**Q23. Explain `ports: "5433:5432"`.**
Host port 5433 forwards to container port 5432. External tools use `localhost:5433`; other containers still use `postgres:5432`.

**Q24. What does `depends_on` do?**
It controls start order, not readiness. For readiness use `healthcheck` with `condition: service_healthy`, or retry logic in the app.

**Q25. How would you persist Postgres data in Compose?**
```yaml
services:
  postgres:
    volumes:
      - pgdata:/var/lib/postgresql/data
volumes:
  pgdata:
```

**Q26. How do you handle secrets such as `POSTGRES_PASSWORD`?**
Do not hardcode them. Use an `.env` file (git-ignored), `env_file`, Docker/Compose secrets, or an external secrets manager.

**Q27. `docker compose down` vs `down -v`?**
`down` removes containers and networks. `-v` also removes named volumes (deleting data).

**Q28. Why pin image tags?**
`postgres` with no tag means `latest`, which can change and break things. Pin versions (e.g. `postgres:16`) for reproducible builds.

### Node.js in Docker

**Q29. Why use `npm ci` instead of `npm install` in images?**
`npm ci` installs exactly what is in the lockfile, is faster and fails on mismatches, giving reproducible builds. Add `--omit=dev` for production.

**Q30. Why avoid running as root?**
If the app is compromised, root in the container increases the damage. Use `USER node` and drop privileges.

**Q31. How do you handle graceful shutdown?**
Use exec-form `ENTRYPOINT`/`CMD` so Node gets `SIGTERM`, and handle it in code (`process.on('SIGTERM', ...)` to close the server). `docker run --init` can also help with zombie processes.

**Q32. How do you do hot reload in development?**
Bind-mount the source directory and run `nodemon` (or `node --watch`), keeping `node_modules` in the container with an anonymous volume.

**Q33. How do you check container health?**
Add a `HEALTHCHECK` in the Dockerfile or Compose, e.g. `curl -f http://localhost:8000/ || exit 1`.

**Q34. Why does `"type": "module"` matter here?**
It makes Node treat `.js` files as ES modules, so `import express from "express"` works instead of `require`.

### Scenario questions

**Q35. The container starts but `curl localhost:8000` fails. What do you check?**
1. Was the port published (`-p 8000:8000`)? 2. Is the app listening on the same port (`PORT` env)? 3. `docker logs` for crashes. 4. `docker ps` to confirm it is running. 5. Is the host port already in use?

**Q36. The build re-installs dependencies every time. Why?**
Likely `COPY . .` comes before `npm install`, or the lockfile changes. Copy manifests first, then install, then copy source.

**Q37. The app cannot connect to Postgres from another container using `localhost:5433`.**
Inside a container `localhost` is itself. Use the service name and container port: `postgres:5432`.

**Q38. How would you deploy this to production?**
Build a slim, pinned, non-root image, push it to a registry, inject config via env/secrets, add health checks and resource limits, and run it on an orchestrator (Kubernetes, ECS, Swarm) with CI/CD building and scanning images.

**Q39. How would you scan or secure the image?**
Use minimal base images, update regularly, scan with tools like Trivy or Docker Scout, avoid secrets in layers, run as non-root, and use a read-only filesystem where possible.

**Q40. Docker vs Kubernetes?**
Docker builds and runs containers. Kubernetes orchestrates many containers across machines (scaling, self-healing, rolling updates, service discovery).
