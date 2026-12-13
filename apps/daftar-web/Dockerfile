# daftar-web:1.0.0, the capstone's small web front, built locally and loaded into kind:
#   docker build -t daftar-web:1.0.0 apps/daftar-web
#   kind load docker-image daftar-web:1.0.0 --name kc-c14
# Node 24 on Alpine, no npm packages. Runs as the numeric user and group 10001.
# The base image tag is pinned to a full version; confirm it and add its digest before
# the reference run (see NOTES.md).
FROM node:24.11.1-alpine3.22
WORKDIR /app
COPY server.mjs ./
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER 10001:10001
CMD ["node", "server.mjs"]
