# Build stage
FROM apify/actor-node:22 AS builder

COPY --chown=myuser package*.json ./
RUN npm ci --include=dev --audit=false

COPY --chown=myuser . ./
RUN npm run build

# Runtime stage
FROM apify/actor-node:22

COPY --chown=myuser package*.json ./
RUN npm ci --omit=dev --omit=optional --audit=false \
    && echo "Installed NPM packages:" \
    && (npm list --omit=dev --all || true) \
    && echo "Node.js version:" && node --version

COPY --from=builder --chown=myuser /usr/src/app/dist ./dist
COPY --chown=myuser .actor ./.actor

CMD ["npm", "run", "start", "--silent"]
