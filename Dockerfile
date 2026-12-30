# The version of Node.js in .nvmrc. The result is the same for every platform, so this step runs on
# the platform of the computer that builds.
FROM --platform=$BUILDPLATFORM node:24.24.0-alpine3.25@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
# Port 8080 needs no privileges, so the server does not get the one for ports below 1024.
RUN setcap -r /usr/bin/caddy
# COPY would give a new folder the same mode as the file, and then nobody but root can open it.
RUN mkdir -p /usr/share/licenses/skillsmapstudio
COPY --chmod=644 Caddyfile /etc/caddy/Caddyfile
COPY --chmod=644 LICENSE /usr/share/licenses/skillsmapstudio/LICENSE
COPY --from=build /app/dist /srv
# Instead of the labels of Caddy itself
LABEL org.opencontainers.image.title="SkillsMap Studio" \
      org.opencontainers.image.description="Create skills maps for any field and show skills gaps in a radar chart, entirely in the browser." \
      org.opencontainers.image.url="https://github.com/Timvandervoord/skillsmapstudio" \
      org.opencontainers.image.source="https://github.com/Timvandervoord/skillsmapstudio" \
      org.opencontainers.image.documentation="https://github.com/Timvandervoord/skillsmapstudio" \
      org.opencontainers.image.vendor="" \
      org.opencontainers.image.version="" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later"
# A number, so that a platform can see that this is not root
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --start-interval=1s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]
