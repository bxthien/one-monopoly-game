# ==========================================
# Stage 1: Build Stage
# ==========================================
FROM node:22-alpine AS builder

WORKDIR /app

# Copy root workspace and package files
COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/battleship-shared/package.json ./packages/battleship-shared/
COPY packages/harbor-race-shared/package.json ./packages/harbor-race-shared/
COPY packages/poker-shared/package.json ./packages/poker-shared/
COPY packages/manifest-shared/package.json ./packages/manifest-shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/

# Install all dependencies
RUN npm install

# Copy source code
COPY packages/shared/ ./packages/shared/
COPY packages/battleship-shared/ ./packages/battleship-shared/
COPY packages/harbor-race-shared/ ./packages/harbor-race-shared/
COPY packages/poker-shared/ ./packages/poker-shared/
COPY packages/manifest-shared/ ./packages/manifest-shared/
COPY packages/server/ ./packages/server/
COPY packages/client/ ./packages/client/

# Optional build-time public Supabase config (runtime /api/auth/config also supported)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

# Build all packages (shared, server, client)
RUN npm run build

# ==========================================
# Stage 2: Production Runner
# ==========================================
FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

# Copy root package.json and workspace package.json files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/battleship-shared/package.json ./packages/battleship-shared/
COPY packages/harbor-race-shared/package.json ./packages/harbor-race-shared/
COPY packages/poker-shared/package.json ./packages/poker-shared/
COPY packages/manifest-shared/package.json ./packages/manifest-shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/

# Install only production dependencies
RUN npm install --omit=dev

# Copy compiled outputs from builder
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/battleship-shared/dist ./packages/battleship-shared/dist
COPY --from=builder /app/packages/harbor-race-shared/dist ./packages/harbor-race-shared/dist
COPY --from=builder /app/packages/poker-shared/dist ./packages/poker-shared/dist
COPY --from=builder /app/packages/manifest-shared/dist ./packages/manifest-shared/dist
COPY --from=builder /app/packages/server/dist ./packages/server/dist
COPY --from=builder /app/packages/client/dist ./packages/client/dist

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start the Fastify + Socket.io server which serves static client files
CMD ["node", "packages/server/dist/server.js"]
