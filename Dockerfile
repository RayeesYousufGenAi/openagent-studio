FROM node:22-bookworm-slim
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
