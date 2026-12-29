# Multi-stage production Dockerfile for NestJS Backend
# Stage 1: Build stage
# syntax=docker/dockerfile:1
ARG NODE_VERSION=20

FROM node:${NODE_VERSION}-alpine AS builder

WORKDIR /app

# Install build dependencies
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# Copy source code and build dist
COPY . .
RUN npm run build && npm prune --omit=dev

# Stage 2: Production runner stage
FROM node:${NODE_VERSION}-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Use built-in non-root node user
USER node

# Copy dependencies and compiled files with non-root ownership
COPY --chown=node:node package*.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist

EXPOSE 3000

CMD ["node", "dist/src/main.js"]
