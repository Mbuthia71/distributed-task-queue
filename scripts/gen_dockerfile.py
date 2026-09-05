#!/usr/bin/env python3
"""Generate a framework-specific Dockerfile for the Savannah runner."""
import os
import sys
from pathlib import Path
from string import Template


def build_info():
    root = Path(".")
    try:
        from build_info import (
            find_wsgi_module,
            find_fastapi_module,
            find_python_entrypoint,
        )

        return {
            "DJANGO_WSGI": find_wsgi_module(root),
            "APP_MODULE": find_fastapi_module(root),
            "PYTHON_ENTRYPOINT": find_python_entrypoint(root),
        }
    except Exception as exc:  # noqa: BLE001
        print(f"WARNING: build_info introspection failed ({exc}), using defaults", file=sys.stderr)
        return {
            "DJANGO_WSGI": "app.wsgi:application",
            "APP_MODULE": "main:app",
            "PYTHON_ENTRYPOINT": "main.py",
        }


TEMPLATES = {
    "next-ssr": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:$NODE_VERSION-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
"""),
    "nuxt": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
ENV NUXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:$NODE_VERSION-alpine
WORKDIR /app
COPY --from=builder /app/.output /app/.output
EXPOSE 3000
ENV PORT=3000
ENV NUXT_HOST=0.0.0.0
ENV NUXT_PORT=3000
CMD ["node", "/app/.output/server/index.mjs"]
"""),
    "sveltekit": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:$NODE_VERSION-alpine
WORKDIR /app
COPY --from=builder /app/build /app/build
COPY --from=builder /app/package*.json /app/
RUN npm install --legacy-peer-deps --omit=dev
EXPOSE 3000
ENV PORT=3000
CMD ["node", "/app/build/index.js"]
"""),
    "astro": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:$NODE_VERSION-alpine
WORKDIR /app
COPY --from=builder /app/dist /app/dist
COPY --from=builder /app/package*.json /app/
RUN npm install --legacy-peer-deps --omit=dev
EXPOSE 3000
ENV PORT=3000
CMD ["node", "/app/dist/server/entry.mjs"]
"""),
    "remix": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
ENV REMIX_TELEMETRY=0
RUN npm run build

FROM node:$NODE_VERSION-alpine
WORKDIR /app
COPY --from=builder /app/build /app/build
COPY --from=builder /app/package*.json /app/
COPY --from=builder /app/public /app/public
RUN npm install --legacy-peer-deps --omit=dev
EXPOSE 3000
ENV PORT=3000
CMD ["node", "/app/build/server/index.js"]
"""),
    "tanstack-start": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:$NODE_VERSION-alpine
WORKDIR /app
COPY --from=builder /app/.output /app/.output
COPY --from=builder /app/package*.json /app/
RUN npm install --legacy-peer-deps --omit=dev
EXPOSE 3000
ENV PORT=3000
CMD ["node", "/app/.output/server/index.mjs"]
"""),
    "nestjs": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:$NODE_VERSION-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json /app/
COPY --from=builder /app/node_modules /app/node_modules
EXPOSE 3000
ENV PORT=3000
CMD ["node", "/app/dist/main.js"]
"""),
    "django": Template("""FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi \
    && pip install --no-cache-dir uvicorn gunicorn
EXPOSE 8000
CMD ["sh", "-c", "if [ -f manage.py ]; then python manage.py migrate && gunicorn --bind 0.0.0.0:8000 $$(find . -maxdepth 2 -name wsgi.py | cut -d/ -f2).wsgi:application; elif [ -f main.py ]; then uvicorn main:app --host 0.0.0.0 --port 8000; else python app.py; fi"]
"""),
    "fastapi": Template("""FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi \
    && pip install --no-cache-dir uvicorn gunicorn
EXPOSE 8000
CMD ["sh", "-c", "if [ -f manage.py ]; then python manage.py migrate && gunicorn --bind 0.0.0.0:8000 $$(find . -maxdepth 2 -name wsgi.py | cut -d/ -f2).wsgi:application; elif [ -f main.py ]; then uvicorn main:app --host 0.0.0.0 --port 8000; else python app.py; fi"]
"""),
    "python": Template("""FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi \
    && pip install --no-cache-dir uvicorn gunicorn
EXPOSE 8000
CMD ["sh", "-c", "if [ -f manage.py ]; then python manage.py migrate && gunicorn --bind 0.0.0.0:8000 $$(find . -maxdepth 2 -name wsgi.py | cut -d/ -f2).wsgi:application; elif [ -f main.py ]; then uvicorn main:app --host 0.0.0.0 --port 8000; else python app.py; fi"]
"""),
    "go": Template("""FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod go.sum* ./
RUN go mod download || true
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o server .

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/server .
EXPOSE 8080
ENV PORT=8080
CMD ["./server"]
"""),
    "rust": Template("""FROM rust:1.80-alpine AS builder
WORKDIR /app
COPY Cargo.* ./
RUN cargo fetch
COPY . .
RUN cargo build --release

FROM alpine:3.20
WORKDIR /app
COPY --from=builder /app/target/release/* ./
EXPOSE 8080
ENV PORT=8080
CMD ["./app"]
"""),
    "springboot": Template("""FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY . .
RUN mvn clean package -DskipTests --batch-mode || mvn clean package -DskipTests -Dmaven.test.skip=true --batch-mode

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8080
ENV PORT=8080
CMD ["java", "-jar", "app.jar"]
"""),
    "laravel": Template("""FROM php:8.2-fpm-alpine
WORKDIR /app
COPY composer.* ./
RUN docker-php-ext-install pdo pdo_mysql
RUN composer install --no-dev --optimize-autoloader
COPY . .
EXPOSE 9000
CMD ["php-fpm"]
"""),
    # Generic Node server: used when the framework is a Node project we don't have a
    # dedicated recipe for. Runs `npm start` if defined, otherwise serves the build output.
    "node": Template("""FROM node:$NODE_VERSION-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build --if-present

FROM node:$NODE_VERSION-alpine
WORKDIR /app
COPY --from=builder /app /app
RUN printf '%s\\n' \
    '#!/bin/sh' \
    'if grep -q "\\"start\\"" /app/package.json 2>/dev/null; then exec npm start; fi' \
    'for d in dist build .output/public out public .; do' \
    '  if [ -d "$$d" ]; then exec npx --yes serve -s "$$d" -l 3000; fi' \
    'done' \
    > /start.sh && chmod +x /start.sh
EXPOSE 3000
ENV PORT=3000
ENV HOST=0.0.0.0
CMD ["/start.sh"]
"""),
}

# Frameworks that have no dedicated recipe but are safe to build with the generic
# Node image.
ALIASES = {
    "vite": "node",
    "next": "next-ssr",
    "react": "node",
    "vue": "node",
    "angular": "node",
    "svelte": "node",
    "unknown": "node",
    "": "node",
}


def main():
    framework = os.environ.get("FRAMEWORK", "").strip().lower() or "unknown"
    node_version = os.environ.get("NODE_VERSION", "").strip() or "20"
    # Accept values like "node:20" or "20.11.1" and reduce to the major version.
    node_version = node_version.split(":")[-1].split(".")[0]
    if not node_version.isdigit():
        node_version = "20"

    ctx = build_info()
    ctx["NODE_VERSION"] = node_version

    resolved = framework
    template = TEMPLATES.get(resolved)
    if template is None:
        resolved = ALIASES.get(framework, "")
        template = TEMPLATES.get(resolved)
    if template is None:
        if Path("package.json").is_file():
            resolved = "node"
            template = TEMPLATES["node"]
        else:
            print(
                f"ERROR: no Dockerfile template for framework '{framework}' and no "
                "package.json to fall back on. "
                f"Known frameworks: {', '.join(sorted(TEMPLATES))}. "
                "Commit a Dockerfile to the repo or use the nixpacks builder.",
                file=sys.stderr,
            )
            return 1
    if resolved != framework:
        print(f"No dedicated template for '{framework}', using '{resolved}'", file=sys.stderr)

    # safe_substitute never raises on an unexpected placeholder, so a template
    # typo degrades to a literal instead of failing the whole deployment.
    dockerfile = template.safe_substitute(ctx)
    Path("Dockerfile").write_text(dockerfile, encoding="utf-8")
    print(f"Generated Dockerfile for framework: {resolved} (node {node_version})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
