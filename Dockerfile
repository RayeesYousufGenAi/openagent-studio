FROM node:22-bookworm-slim
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* /usr/local/lib/node_modules/npm /opt/yarn* /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --chown=node:node templates ./templates
RUN mkdir /data && chown node:node /data
USER node
ENV OPENAGENT_HOST=0.0.0.0 OPENAGENT_DATA_DIR=/data
EXPOSE 3000
CMD ["node","src/start.mjs"]
