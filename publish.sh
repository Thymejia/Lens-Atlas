#!/bin/bash
# ============================================================
# Lens Atlas 一键发布脚本
# 用法：在 GitHub 重新授权（授予 repo 权限）后执行：
#   source /root/.codebuddy/skills/github-connector/scripts/get_token.sh github && bash publish.sh
# 或者设置 GITHUB_TOKEN 环境变量后执行：bash publish.sh
# ============================================================
set -e

OWNER="Thymejia"
REPO="Lens-Atlas"
DESC="器材图鉴与选镜助手 · 离线可用的智能器材推荐 App"
HOMEPAGE="https://${OWNER}.github.io/${REPO}/"

echo "[1/5] 创建远程仓库"
curl -s -X POST -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H "Content-Type: application/json" "https://api.github.com/user/repos" \
  -d "{\"name\":\"${REPO}\",\"description\":\"${DESC}\",\"homepage\":\"${HOMEPAGE}\",\"private\":false,\"has_issues\":true}" \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print('  ', d.get('full_name') or d.get('message'))"

echo "[2/5] 推送源码"
git remote remove origin 2>/dev/null || true
git remote add origin "https://oauth2:${GITHUB_TOKEN}@github.com/${OWNER}/${REPO}.git"
git push -u origin main

echo "[3/5] 启用 GitHub Pages"
curl -s -X POST -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H "Content-Type: application/json" \
  "https://api.github.com/repos/${OWNER}/${REPO}/pages" \
  -d '{"source":{"branch":"main","path":"/"}}' | python3 -c "import sys,json; d=json.load(sys.stdin); print('  ', d.get('status') or d.get('message'))"

echo "[4/5] 创建 Release"
curl -s -X POST -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H "Content-Type: application/json" \
  "https://api.github.com/repos/${OWNER}/${REPO}/releases" \
  -d '{
    "tag_name":"v1.0.02",
    "name":"Lens Atlas v1.0.02",
    "body":"首个正式版本。\n\n- 2853 台机身 / 1388 支镜头 / 4856 件配件\n- 快速 6 题 / 详细 10 题智能推荐\n- 六维评分、镜头清单、别名搜索、逐项对比\n- 离线可用，飞行模式完整功能\n\n项目主页：https://thymejia.github.io/Lens-Atlas/",
    "draft":false,
    "prerelease":false
  }' | python3 -c "import sys,json; d=json.load(sys.stdin); print('  ', d.get('html_url') or d.get('message'))"

echo "[5/5] 上传 APK 到 Release"
RELEASE_ID=$(curl -s -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  "https://api.github.com/repos/${OWNER}/${REPO}/releases/tags/v1.0.02" \
  | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))")
if [ -n "$RELEASE_ID" ] && [ -f /workspace/LensAtlas-1.0.02.apk ]; then
  curl -s -X POST -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H "Content-Type: application/vnd.android.package-archive" \
    --data-binary @/workspace/LensAtlas-1.0.02.apk \
    "https://uploads.github.com/repos/${OWNER}/${REPO}/releases/${RELEASE_ID}/assets?name=LensAtlas-1.0.02.apk" \
    | python3 -c "import sys,json; d=json.load(sys.stdin); print('  ', d.get('browser_download_url') or d.get('message'))"
fi

echo ""
echo "=== 完成 ==="
echo "项目主页: ${HOMEPAGE}"
echo "Releases: https://github.com/${OWNER}/${REPO}/releases/latest"
