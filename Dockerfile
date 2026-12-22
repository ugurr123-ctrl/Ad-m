FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 STEPSTAMP_DB=/app/data/stepstamp.sqlite
WORKDIR /app
RUN mkdir -m 700 /app/data /app/backups && chown node:node /app/data /app/backups
COPY --from=build /app/dist ./dist
COPY server ./server
USER node
EXPOSE 8787
CMD ["node", "server/index.mjs"]
