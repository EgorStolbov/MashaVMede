#!/bin/bash
set -e
cd /root/mashavmede/app
echo "START $(date)"

docker rm -f mash-bb mash-fb mash-nb 2>/dev/null || true

# --- backend ---
docker run -d --name mash-bb --entrypoint sleep app-backend:latest 7200
docker cp /root/mashavmede/app/backend/prisma/. mash-bb:/app/prisma/
docker cp /root/mashavmede/app/backend/src/. mash-bb:/app/src/
docker exec mash-bb sh -c "cd /app && npx prisma generate && npx tsc"
docker commit \
  --change='ENTRYPOINT ["docker-entrypoint.sh"]' \
  --change='CMD ["sh","-c","npx prisma db push --skip-generate --accept-data-loss && node dist/index.js"]' \
  mash-bb app-backend:latest
docker rm -f mash-bb
docker tag app-backend:latest app-backend
echo "BACKEND_OK $(date)"

# --- frontend build in node image ---
docker run -d --name mash-fb --entrypoint sleep app-backend:latest 7200
docker exec mash-fb mkdir -p /tmp/fe
docker cp /root/mashavmede/app/frontend/package.json mash-fb:/tmp/fe/package.json
docker cp /root/mashavmede/app/frontend/package-lock.json mash-fb:/tmp/fe/package-lock.json
docker cp /root/mashavmede/app/frontend/tsconfig.json mash-fb:/tmp/fe/tsconfig.json
docker cp /root/mashavmede/app/frontend/vite.config.ts mash-fb:/tmp/fe/vite.config.ts
docker cp /root/mashavmede/app/frontend/index.html mash-fb:/tmp/fe/index.html
docker cp /root/mashavmede/app/frontend/src mash-fb:/tmp/fe/src
if [ -d /root/mashavmede/app/frontend/public ]; then docker cp /root/mashavmede/app/frontend/public mash-fb:/tmp/fe/public; fi
docker exec mash-fb sh -c "cd /tmp/fe && npm install && npm run build"
rm -rf /tmp/mash-fe-dist && mkdir -p /tmp/mash-fe-dist
docker cp mash-fb:/tmp/fe/dist/. /tmp/mash-fe-dist/
docker rm -f mash-fb
echo "FRONTEND_BUILD_OK $(date)"

# --- nginx static ---
docker run -d --name mash-nb --entrypoint sleep app-nginx:latest 7200
docker exec mash-nb sh -c "rm -rf /usr/share/nginx/html/*"
docker cp /tmp/mash-fe-dist/. mash-nb:/usr/share/nginx/html/
if [ -d /root/mashavmede/app/frontend/public ]; then
  docker cp /root/mashavmede/app/frontend/public/. mash-nb:/usr/share/nginx/html/ || true
fi
docker commit \
  --change='ENTRYPOINT ["/docker-entrypoint.sh"]' \
  --change='CMD ["nginx","-g","daemon off;"]' \
  mash-nb app-nginx:latest
docker rm -f mash-nb
docker tag app-nginx:latest app-nginx
rm -rf /tmp/mash-fe-dist
echo "NGINX_OK $(date)"

cd /root/mashavmede/app
docker compose -f docker-compose.prod.yml up -d --no-build backend nginx
sleep 5
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs backend --tail 20
echo "ALL_DONE $(date)"
