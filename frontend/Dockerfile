FROM node:24-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build AUTH_SECRET=build-only-placeholder-secret npm run build

EXPOSE 3000

CMD ["sh", "-c", "npx drizzle-kit migrate && npm run start"]
