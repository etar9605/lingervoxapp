#!/usr/bin/env bash
# Ký APK: ./scripts/sign-apk.sh <apk chưa ký> <apk đầu ra>. Cần biến SIGNING_PASSWORD và lệnh apksigner.
#
# Khoá riêng của app là signing/lingervox.keystore. Khoá cũ (debug.keystore) vẫn phải ký kèm: nó chứng nhận
# khoá mới, nhờ vậy máy đang dùng bản cũ cài đè được mà không mất dữ liệu. Android 8 chưa hiểu việc đổi khoá
# nên tiếp tục dùng khoá cũ.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SIGNING_PASSWORD:?Thiếu SIGNING_PASSWORD (xem PACKAGING-ANDROID.md, mục Khóa ký)}"
SIGNING_PASSWORD=${SIGNING_PASSWORD//[[:space:]]/} # dán vào GitHub dễ dính dấu xuống dòng
export SIGNING_PASSWORD
export OLD_PASSWORD=android
old=(--ks signing/debug.keystore --ks-key-alias androiddebugkey --ks-pass env:OLD_PASSWORD)
new=(--ks signing/lingervox.keystore --ks-key-alias lingervox --ks-pass env:SIGNING_PASSWORD)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

apksigner rotate --out "$tmp/lineage" --old-signer "${old[@]}" --new-signer "${new[@]}"
apksigner sign --lineage "$tmp/lineage" --rotation-min-sdk-version 28 --out "$2" \
  "${old[@]}" --next-signer "${new[@]}" "$1"

# Sai khoá thì dừng ở đây, đừng phát ra bản mà máy người dùng không cài đè được
expect() {
  apksigner verify --min-sdk-version "$1" --max-sdk-version "$2" --print-certs "$4" | grep -q "SHA-256 digest: $3" ||
    { echo "APK ký sai khoá (Android API $1-$2)"; exit 1; }
}
expect 26 27 a6bd1a712f866c1066ce1bb45407ff6e4580134554ef60b8e188c4ac2158a7d8 "$2"
expect 28 37 cf48bbfa022eaca0bde1761729594497aed603f30b55a22c613283baf7b8f98c "$2"
