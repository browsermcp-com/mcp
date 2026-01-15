FROM node:20-slim

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

EXPOSE 8931

CMD ["node", "cli.js", "--port", "8931", "--host", "0.0.0.0"]
