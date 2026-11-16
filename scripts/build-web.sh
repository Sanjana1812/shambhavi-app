set -e
cd /home/claude/shambhavi
rm -rf dist pub
EXPO_OFFLINE=1 CI=1 npx expo export --platform web --output-dir dist >/tmp/build.log 2>&1 || { tail -30 /tmp/build.log; exit 1; }
mkdir -p pub/js
JS=$(ls dist/_expo/static/js/web/*.js)
sed 's#"/assets/#"./assets/#g' $JS > pub/js/$(basename $JS)
sed -e 's|src="/_expo/static/js/web/|src="./js/|' -e 's|href="/favicon.ico"|href="./favicon.ico"|' dist/index.html > pub/index.html && sed -i 's|</head>|<style>*{scrollbar-width:none}*::-webkit-scrollbar{display:none}html,body{margin:0;padding:0;width:100%;max-width:100%;overflow:hidden;overscroll-behavior:none;-webkit-text-size-adjust:100%}body{width:1px;min-width:100%}#root{position:fixed;top:0;right:0;bottom:0;left:0;width:100%;max-width:100vw;overflow:hidden}</style></head>|' pub/index.html
cp dist/favicon.ico pub/
grep -o '"\./assets/[^"]*"' pub/js/*.js | sort -u | tr -d '"' | grep -v -E 'vector-icons/.*/(AntDesign|Entypo|EvilIcons|Feather|FontAwesome|Fontisto|Foundation|MaterialCommunity|MaterialIcons|Octicons|SimpleLine|Zocial)' | while read p; do mkdir -p "pub/$(dirname "$p")"; cp "dist/${p#./}" "pub/$p"; done
# Vercel drops any folder named node_modules: move font/icon assets to assets/vendor
mkdir -p pub/assets/vendor && cp -r pub/assets/node_modules/. pub/assets/vendor/ && rm -rf pub/assets/node_modules
sed -i 's#"\./assets/node_modules/#"./assets/vendor/#g' pub/js/*.js
# give the bundle a content-based name so long browser caching never serves a stale copy
OLDJS=$(basename pub/js/*.js); NEWJS="app-$(md5sum pub/js/$OLDJS | cut -c1-12).js"
mv "pub/js/$OLDJS" "pub/js/$NEWJS" && sed -i "s#./js/$OLDJS#./js/$NEWJS#" pub/index.html
echo "built $(find pub -type f | wc -l) files"
# standalone site (Vercel/Netlify): full-screen phone meta tags
rm -rf site && cp -r pub site
sed -i -e 's|width=device-width, initial-scale=1, shrink-to-fit=no|width=device-width, initial-scale=1, viewport-fit=cover|' -e 's|</head>|<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Shambhavi"><meta name="robots" content="noindex"></head>|' site/index.html
echo "site ready"
