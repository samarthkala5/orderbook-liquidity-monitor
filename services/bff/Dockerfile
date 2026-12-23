# Node BFF with the React build. Build from the repository root:
#   docker build -f services/bff/Dockerfile -t orderbook-bff .
# The Python service has its own Dockerfile and contains no Node.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY services/bff/package.json services/bff/
COPY frontend-react/package.json frontend-react/
RUN npm ci
COPY tsconfig.base.json ./
COPY packages/ packages/
COPY services/ services/
COPY frontend-react/ frontend-react/
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY services/bff/package.json services/bff/
COPY frontend-react/package.json frontend-react/
RUN npm ci --omit=dev --workspace @orderbook/bff && npm cache clean --force
COPY --from=build /app/services/bff/dist services/bff/dist
COPY --from=build /app/frontend-react/dist frontend-react/dist

# Inside a container the port has to listen on all interfaces. Publish it on 127.0.0.1.
ENV BFF_HOST=0.0.0.0 \
    BFF_PORT=8080
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8080/bff/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "services/bff/dist/server.js"]
