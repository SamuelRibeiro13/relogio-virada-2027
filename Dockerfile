# ---------- Stage 1: build do frontend ----------
FROM node:20-alpine AS builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm install --no-audit --no-fund
COPY client/ ./
RUN npm run build

# ---------- Stage 2: runtime ----------
FROM node:20-alpine AS runner
ENV NODE_ENV=production
ENV TZ=America/Sao_Paulo
WORKDIR /app/server
COPY server/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server/ ./
COPY --from=builder /app/client/dist /app/client/dist
EXPOSE 3000
USER node
CMD ["node", "index.js"]
