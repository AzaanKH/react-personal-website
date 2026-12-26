#!/bin/sh
# Read-only. `count` is in the cache key, so an unused value is a guaranteed CDN miss.
B=https://azaankhalfe.netlify.app
for e in profile recent games; do for c in 11 12 13 14 15; do
curl -s --compressed -D - -o /dev/null -w "$e count=$c %{http_code} ttfb %{time_starttransfer} connect %{time_appconnect}\n" "$B/api/steam?endpoint=$e&count=$c" | tr -d '\r' | grep -iE "^$e|Edge"; done; done
