# Multi-stage production Dockerfile for NestJS Backend
# Stage 1: Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
COPY package*.json ./
RUN npm ci

# Copy source code and build dist
COPY . .
RUN npm run build

# Prune non-production dependencies
RUN npm prune --production

# Stage 2: Production runner stage
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Use built-in non-root node user
USER node

# Copy dependencies and compiled files with non-root ownership
COPY --chown=node:node package*.json ./
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node --from=builder /app/ormconfig.ts ./ormconfig.ts

EXPOSE 3000

CMD ["node", "dist/main.js"]
