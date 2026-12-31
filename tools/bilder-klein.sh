#!/bin/bash
# Kleine Fassungen (720 px, WebP) aller Store-Bilder für Karten und Listen auf der Website
set -e; shopt -s globstar nullglob nocaseglob
for f in media/**/*.png media/**/*.jpg media/**/*.jpeg media/**/*.webp; do
  case "$f" in media/klein/*|media/mail/*) continue;; esac
  o="media/klein/${f#media/}"; o="${o%.*}.webp"; [ -s "$o" ] && [ "$(git log -1 --format=%ct -- "$f" 2>/dev/null || echo 0)" -le "$(git log -1 --format=%ct -- "$o" 2>/dev/null || date +%s)" ] && continue
  mkdir -p "$(dirname "$o")"; convert "$f[0]" -resize '720x960>' -strip -quality 78 "$o" || echo "übersprungen: $f"
done
