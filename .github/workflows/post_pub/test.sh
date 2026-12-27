#!/bin/bash
# Run from the repo root after "npm ci". Works in a temp folder, so _posts is not touched.
script="$PWD/.github/workflows/post_pub/issue_to_post.js"
fixture="$PWD/.github/workflows/post_pub/test.json"
fail=0

check() { # $1 = expected posts (0 or 1), $2 = JavaScript that changes the issue
  dir=$(mktemp -d)
  mkdir "$dir/_posts"
  data=$(node -e 'const i = require(process.argv[1]); eval(process.argv[2]); console.log(JSON.stringify(i))' "$fixture" "$2")
  (cd "$dir" && GITHUB_OUTPUT="$dir/out" node "$script" "$data" >/dev/null)
  status=$?
  posts=$(ls "$dir/_posts" | wc -l)
  builds=$(grep -c published=true "$dir/out" 2>/dev/null)
  if [ "$status" = 0 ] && [ "$posts" = "$1" ] && [ "${builds:-0}" = "$1" ]; then result=ok; else result=FAIL; fail=1; fi
  echo "$result: $2 -> posts=$posts build=${builds:-0}"
  rm -rf "$dir"
}

check 1 'i.milestone.title = "publish"'
check 0 'i.milestone.title = "Published B"'
check 0 'i.milestone.title = "Publish"'
check 0 'i.milestone.title = "PUBLISH"'
check 0 'i.milestone.title = "publish "'
check 0 'i.milestone.title = "unpublish"'
check 0 'i.milestone.title = "v1.0"'
check 0 'i.milestone = null'
exit $fail
