FROM oven/bun:1-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN bun install --frozen-lockfile || bun install
COPY . .
ENV NITRO_PRESET=bun
RUN bun run build

FROM oven/bun:1-alpine
WORKDIR /app
RUN apk add --no-cache libstdc++ libgcc ca-certificates
COPY --from=builder /app/.output /app/.output
COPY --from=builder /app/package.json ./package.json

VOLUME /app/data
EXPOSE 3000

ENV PORT=3000
CMD ["bun", "--smol", "run", ".output/server/index.mjs"]
