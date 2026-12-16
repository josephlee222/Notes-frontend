FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# same-origin: the app calls /api on its own origin and nginx forwards it to API_UPSTREAM (no CORS preflights).
ARG VITE_API_BASE_URL=same-origin
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

FROM nginx:1.27-alpine
# The template is filled in at start-up; OG_API_ORIGIN is where link-preview pages come from.
ENV OG_API_ORIGIN=https://notes-api.cat2.link
# Where /api/ is forwarded. Set it to the API container's address on the Docker network (for example
# http://notes-api-internal:5000) to skip the trip back out through Cloudflare.
ENV API_UPSTREAM=https://notes-api.cat2.link \
    API_PUBLIC_HOST=notes-api.cat2.link
# The API container's live-editing WebSocket server on the Docker network, for example
# http://notes-api-internal:8002. Empty: no WebSocket, live editors poll through API_UPSTREAM.
ENV LIVE_UPSTREAM=""
# Content-Security-Policy: "enforce" applies it; anything else only reports violations (report-only).
# CSP_UPLOADS_ORIGIN is where uploaded files are served from (the API's PUBLIC_URL); CSP_MODULES_ORIGIN is
# where custom modules' pages come from (the API's MODULES_EXT_ORIGIN), the only frames the app shows.
ENV CSP_MODE=report \
    CSP_UPLOADS_ORIGIN=https://notes-api.cat2.link \
    CSP_MODULES_ORIGIN=https://notes-ext.cat2.link
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
