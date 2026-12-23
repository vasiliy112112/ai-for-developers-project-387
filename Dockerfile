# syntax=docker/dockerfile:1
# One image, one process: the API serves the built UI. Data lives in memory and is lost on restart;
# run a single container/replica (decision 06).

FROM node:22.19.0-bookworm-slim AS base
# Node 22.19.0 ships npm 10.9.3; the project pins npm 11 (engine-strict).
RUN npm install --global npm@11.18.0
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contract/package.json packages/contract/
RUN npm ci
COPY . .
# Contract first, then the builds that depend on it.
RUN npm run generate && npm run build

FROM base AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package.json package-lock.json .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contract/package.json packages/contract/
RUN npm ci --omit=dev --workspace @call-calendar/api && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/web/dist apps/web/dist
USER node
EXPOSE 3000
CMD ["node", "apps/api/dist/server.js"]
