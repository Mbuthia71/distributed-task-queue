#!/usr/bin/env python3
"""Generate a framework-specific Dockerfile for the Savannah runner."""
import os
import sys
from pathlib import Path
from string import Template


def build_info():
    from build_info import find_wsgi_module, find_fastapi_module, find_python_entrypoint
    root = Path(".")
    return {
        "django_wsgi": find_wsgi_module(root),
        "app_module": find_fastapi_module(root),
        "python_entrypoint": find_python_entrypoint(root),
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
    "django": Template("""FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN python manage.py collectstatic --noinput || true

FROM python:3.12-slim AS runner
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
COPY --from=builder /app /app
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8000
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "$DJANGO_WSGI"]
"""),
    "fastapi": Template("""FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn", "$APP_MODULE", "--host", "0.0.0.0", "--port", "8000"]
"""),
    "python": Template("""FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "$PYTHON_ENTRYPOINT"]
"""),
    "go": Template("""FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o server .

FROM alpine:3.20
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
    "springboot": Template("""FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /app
COPY . .
RUN ./mvnw package -DskipTests || ./gradlew bootJar -x test

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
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
}


def main():
    framework = os.environ.get("FRAMEWORK", "unknown").lower()
    node_version = os.environ.get("NODE_VERSION", "20")

    ctx = build_info()
    ctx["node_version"] = node_version

    template = TEMPLATES.get(framework, TEMPLATES["nestjs"])
    dockerfile = template.substitute(ctx)
    Path("Dockerfile").write_text(dockerfile, encoding="utf-8")
    print(f"Generated Dockerfile for framework: {framework}")


if __name__ == "__main__":
    main()
