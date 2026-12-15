FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN npm install -g pnpm@10.26.1
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @workspace/api-server build
ARG CIRCL_STAGE_BUILD=false
ARG VITE_OUTCOMES=false
ARG VITE_SYNTHETIC=true
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
RUN test -n "$VITE_SUPABASE_URL" && test -n "$VITE_SUPABASE_ANON_KEY" && pnpm --filter @workspace/circl build

RUN mkdir -p /release && if [ "$CIRCL_STAGE_BUILD" = true ]; then printf "%s" "$VITE_SUPABASE_URL" > /release/staging-origin; cp supabase-stage-ca.crt /release/; fi

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production CIRCL_WEB_DIR=/app/public PORT=8080
COPY --from=build /release/ ./
COPY --from=build /app/artifacts/api-server/dist ./dist
COPY --from=build /app/artifacts/circl/dist/public ./public
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/readyz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","--enable-source-maps","./dist/index.mjs"]
