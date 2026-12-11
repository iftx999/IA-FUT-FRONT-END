FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS construcao
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
RUN npm run build

# Serve o site e repassa /api ao back-end. Roda sem administrador, na porta 8080.
FROM ghcr.io/nginx/nginx-unprivileged:1.30-alpine@sha256:46616058d7d2fc49ef4c690a474cff668ad5a97e161e1e76b71d66a764c24330
# Correções de segurança do sistema que a imagem oficial ainda não trouxe.
USER root
RUN apk upgrade --no-cache
USER 101
COPY infra/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY infra/seguranca.conf /etc/nginx/seguranca.conf
COPY --from=construcao /app/dist/frontend/browser /usr/share/nginx/html
# BACKEND: endereço do back-end. Limites por endereço de rede (T039), ajustáveis: um clube inteiro pode sair
# por um endereço só.
ENV BACKEND=backend:8080 LIMITE_SENHA=20r/m LIMITE_SENHA_FOLGA=20 LIMITE_API=30r/s LIMITE_API_FOLGA=200
ENV NGINX_ENVSUBST_FILTER="^(BACKEND|LIMITE_)"
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
