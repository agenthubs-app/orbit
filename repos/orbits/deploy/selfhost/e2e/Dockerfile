FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
# compose mounts an isolated source export; no environment files enter this image.
