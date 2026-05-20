# Stage 1: Build
FROM golang:1.25-alpine AS builder

ENV GOTOOLCHAIN=auto

RUN apk add --no-cache git

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -ldflags="-s -w" -o /server ./cmd/server

# Stage 2: Runtime
FROM alpine:3.20

# git + docker CLI + node/npm are needed by the git_deploy handler at runtime
RUN apk add --no-cache ca-certificates git docker-cli nodejs npm

WORKDIR /app

COPY --from=builder /server .

EXPOSE 8080

CMD ["./server"]
