FROM node:22-slim
WORKDIR /app
COPY package.json ./
COPY server.js ./
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "server.js"]
