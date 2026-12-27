# FinPilot application image.
# Build:  docker build -t finpilot .
# Run:    use docker-compose.yml (starts Postgres and the app together).
#
# Vercel does not run Docker images. Vercel deploys from vercel.json and api/index.js,
# so this file is for local use and for container hosts (Render, Railway, Fly.io, Cloud Run, a VPS).

# ---- Step 1: install production dependencies only ----
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- Step 2: the runtime image ----
FROM node:20-alpine
ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

# Run as a non-root user
RUN addgroup -S finpilot && adduser -S finpilot -G finpilot

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY sql ./sql
COPY public ./public

USER finpilot
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1

# Applies any pending SQL migrations at startup, then starts the server
CMD ["node", "server/index.js"]
