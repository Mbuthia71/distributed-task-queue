#!/bin/sh
set -e
cd /opt/riftcloud
git pull origin master
docker compose up -d --build app
sleep 10
docker logs riftcloud-app-1 --tail 6
