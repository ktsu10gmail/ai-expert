#!/bin/bash

OUTPUT_FILE="ai-expert_code_only_v14.txt"

cd /home/ksu/ai-expert || exit 1

find . \
  -type f \
  -not -path '*/.*' \
  -not -path '*/node_modules/*' \
  -not -path '*/venv/*' \
  -not -path '*/__pycache__/*' \
  -not -path '*/migrations/*' \
  -not -path '*/history/*' \
  -not -path '*/History/*' \
  -not -path '*/histories/*' \
  -not -path '*/logs/*' \
  -not -path '*/log/*' \
  -not -path '*/dist/*' \
  -not -path '*/build/*' \
  -not -path '*/public/*' \
  -not -path '*/static/*' \
  -not -name "$OUTPUT_FILE" \
  -not -name '*.db' \
  -not -name '*.sqlite'* \
  -not -name '*.log' \
  -not -name '*.pyc' \
  -not -name '*.png' \
  -not -name '*.jpg' \
  -not -name '*.jpeg' \
  -not -name '*.gif' \
  -not -name '*.pdf' \
  -not -name '*.json' \
  -not -name '*.md' \
  -not -name '*.html' \
  -not -name '*.css' \
  -not -name '*.scss' \
  -not -name '*.min.js' \
  -not -name 'package-lock.json' \
  -not -name 'yarn.lock' \
  -not -name '*history*.txt' \
  -not -name '*chat_history*' \
  -not -name '*conversation_history*' \
  -exec grep -Il '' {} + \
  -exec echo -e "\n--- FILE: {} ---" \; \
  -exec cat {} \; \
  > "$OUTPUT_FILE"

echo "Done! Size: $(wc -c < "$OUTPUT_FILE" | numfmt --to=iec) bytes"
echo "Output saved to: $OUTPUT_FILE"