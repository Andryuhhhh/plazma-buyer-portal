FROM node:26-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM deps AS build
COPY index.html tsconfig.json vite.config.ts ./
COPY src/ ./src/
COPY public/ ./public/
RUN npm run build

FROM deps AS checks
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN ./node_modules/.bin/playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
COPY index.html tsconfig.json vite.config.ts playwright.config.ts ./
COPY src/ ./src/
COPY public/ ./public/
COPY e2e/ ./e2e/
CMD ["sh", "-c", "npm run typecheck && npm test && exec npm run test:e2e"]

FROM nginx/nginx-unprivileged:stable-alpine AS web
COPY --from=build /app/dist/ /usr/share/nginx/html/
