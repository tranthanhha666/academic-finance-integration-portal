FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json ./shared/
COPY academic-api/package.json ./academic-api/
COPY finance-api/package.json ./finance-api/
COPY portal/package.json ./portal/
COPY portal/web/package.json portal/web/package-lock.json ./portal/web/

RUN npm ci && npm ci --prefix portal/web

COPY shared ./shared
COPY academic-api ./academic-api
COPY finance-api ./finance-api
COPY portal ./portal

RUN npm run build

ENV HOST=0.0.0.0
EXPOSE 5000 5001 5002
