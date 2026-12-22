FROM node:24-bookworm-slim AS web
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY server/public ./public
COPY client/products.json ../client/products.json
COPY --from=web /app/client/dist ../client/dist
ENV NODE_ENV=production
USER node
EXPOSE 4000
CMD ["node","src/server.js"]
