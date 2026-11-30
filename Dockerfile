FROM node:26

WORKDIR /app
RUN npm install -g pnpm@12

CMD [ "sh" ]
