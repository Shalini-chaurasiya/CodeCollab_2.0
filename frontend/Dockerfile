FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN VITE_API_URL=/api VITE_SOCKET_URL=same-origin npm run build

FROM nginx:stable-alpine
ENV PUBLIC_SCHEME=http NGINX_ENVSUBST_FILTER=^PUBLIC_SCHEME
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=4s --start-period=10s --retries=4 \
  CMD wget -q -T 3 -O /dev/null http://127.0.0.1:8080/index.html || exit 1
STOPSIGNAL SIGQUIT
