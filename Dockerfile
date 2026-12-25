# --- Stage 1: Build the Application ---
FROM node:24-alpine AS builder

WORKDIR /app

# Copy package manifests first to leverage Docker layer caching
COPY package*.json ./

# Install all dependencies (including devDependencies needed for build)
RUN npm ci

# Copy the remaining project source files
COPY . .

# Build the SvelteKit application into JavaScript
RUN npm run build

# Prune node_modules down to only essential production packages
RUN npm prune --omit=dev


# --- Stage 2: Final Lean Runtime Layer ---
FROM node:24-alpine AS runner

WORKDIR /app

# Copy production artifacts from the builder stage
COPY --from=builder /app/build ./build
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/LICENSE ./

# Define environmental configuration defaults
ENV NODE_ENV=production
ENV PORT=3000
ENV BODY_SIZE_LIMIT=200M

# Decks, dictionaries and automatic backups live here; mount a volume to keep them
ENV DB_PATH=/data/kotobako.db
ENV DICT_DB_PATH=/data/dictionaries.db
VOLUME /data

EXPOSE 3000

# Execute the compiled Node server entrypoint
CMD ["node", "build/index.js"]
