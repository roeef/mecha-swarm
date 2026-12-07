FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY server ./server
COPY shared ./shared
COPY public ./public
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/index.js"]
