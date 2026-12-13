# daftar-api:1.0.0, built locally and loaded into kind:
#   docker build -t daftar-api:1.0.0 apps/daftar-api
#   kind load docker-image daftar-api:1.0.0 --name kc-c<N>
# Node 24 on Alpine, no npm packages. The image keeps sh (some challenges run sh -c in it).
# It runs as the numeric user and group 10001, so runAsNonRoot can be checked by the kubelet
# without runAsUser. It writes nothing outside /tmp, so it runs with a read-only root
# filesystem and an emptyDir at /tmp.
# The base image tag is pinned to a full version; confirm it and add its digest before
# the reference run (see NOTES.md).
FROM node:24.11.1-alpine3.22
WORKDIR /app
COPY server.mjs pg.mjs ./
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
USER 10001:10001
CMD ["node", "server.mjs"]
