# EventDesk: one image with the API and the built front end.
#   docker build -t eventdesk .
#   docker compose up -d            (see docker-compose.yml)

# 1. Front end
FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY app/ ./
RUN npx vite build

# 2. API (dependencies cached in their own layer)
FROM rust:1-bookworm AS api
WORKDIR /src
COPY backend/Cargo.toml backend/Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs \
    && cargo build --release --locked && rm -rf src target/release/deps/eventdesk*
COPY backend/ ./
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

# 3. Runtime
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /srv/eventdesk eventdesk
WORKDIR /srv/eventdesk
COPY --from=api /src/target/release/eventdesk /usr/local/bin/eventdesk
COPY --from=api /src/seed/*.json ./seed/
COPY --from=web /app/dist ./web
ENV HOST=0.0.0.0 PORT=8080 STATIC_DIR=/srv/eventdesk/web SEED_DIR=/srv/eventdesk/seed RUST_LOG=info
USER eventdesk
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["eventdesk", "healthcheck"]
CMD ["eventdesk", "serve"]
