#!/usr/bin/env bash
# Paylaşım paketini (Sekmelik-Paket.zip) kurar ve "sekmelik-paket" yayınına yükler.
# CI'da depo kökünden çalışır; exe ve apk'yı kendi yayınlarından indirir (her derleme önce kendi dosyasını yükler).
set -e
tekrar() { for i in 1 2 3 4; do "$@" && return 0; echo "tekrar deneniyor ($i)"; sleep $((i*15)); done; return 1; }
rm -rf paket-tmp Sekmelik-Paket.zip
d=paket-tmp/Sekmelik
mkdir -p "$d/Resimler"
tekrar gh release download sekmelik-windows -p Sekmelik-Kurulum.exe -D paket-tmp --clobber
tekrar gh release download sekmelik-android -p Sekmelik.apk -D paket-tmp --clobber
cp sekmelik/paket/BENI-OKU.txt "$d/0 - BENI OKU.txt"
cp sekmelik/paket/Sekmelik-Kurulum-Rehberi.pdf "$d/1 - Kurulum Rehberi.pdf"
mv paket-tmp/Sekmelik-Kurulum.exe "$d/2 - Sekmelik-Kurulum.exe"
mv paket-tmp/Sekmelik.apk "$d/3 - Sekmelik.apk"
cp sekmelik/apps_script/Code.gs "$d/4 - Sekmelik-E-Tablo-Kodu.txt"
cp sekmelik/web/rehber/*.png "$d/Resimler/"
(cd paket-tmp && zip -r -9 -q ../Sekmelik-Paket.zip Sekmelik)
unzip -l Sekmelik-Paket.zip
tag=sekmelik-paket
if gh release view "$tag" >/dev/null 2>&1; then
  tekrar gh release upload "$tag" Sekmelik-Paket.zip --clobber
else
  tekrar gh release create "$tag" Sekmelik-Paket.zip --title "Sekmelik paylasim paketi" --notes "Otomatik paket" --target "${GITHUB_SHA}" --latest=false
fi
tekrar gh release edit "$tag" --draft=false --notes "Otomatik paket: ${GITHUB_SHA}" --latest=false || echo "::warning::Yayin notu guncellenemedi"
