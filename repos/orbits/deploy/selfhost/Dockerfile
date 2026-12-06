# Build from the app root: docker build -f deploy/selfhost/Dockerfile .
FROM node:24-bookworm-slim AS build
WORKDIR /app
ARG ORBIT_RELEASE_SHA
ENV ORBIT_RELEASE_SHA=$ORBIT_RELEASE_SHA
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_TELEMETRY_DISABLED=1 ORBIT_RUNTIME_TARGET=selfhost NODE_ENV=production NODE_OPTIONS=--max-old-space-size=5120
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build && node deploy/selfhost/precompress-static.mjs .next/static && cp -r public .next/standalone/public && cp -r .next/static .next/standalone/.next/static

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ARG ORBIT_RELEASE_SHA
ENV ORBIT_RELEASE_SHA=$ORBIT_RELEASE_SHA
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 ORBIT_RUNTIME_TARGET=selfhost HOSTNAME=0.0.0.0 PORT=3000
ENV KEEP_ALIVE_TIMEOUT=130000
# Worker runs shared TypeScript processing code with tsx from this same image.
# Keep build dependencies until a separately verified worker bundling change.
COPY --from=build --chown=node:node /app /app
USER node
EXPOSE 3000
CMD ["node", ".next/standalone/server.js"]
