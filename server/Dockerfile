FROM node:22-alpine
WORKDIR /app
COPY package.json ./package.json
COPY package-lock.json ./package-lock.json
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
RUN npm ci --omit=dev
COPY server ./server
ENV NODE_ENV=production
EXPOSE 5000
CMD ["npm", "run", "start", "-w", "server"]
