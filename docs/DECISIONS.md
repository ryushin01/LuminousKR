# 결정과 문답 기록

LuminousKR의 질문·답·결정을 날짜순으로 남깁니다. 핵심 결정은 `AGENTS.md` 10절에도 한 줄로 적습니다.

| 날짜 | 묻는 사람 | 질문 | 답(유신) | 반영 |
|---|---|---|---|---|
| 2026-12-19 | COO 길가메시(#51) | GitHub Pages는 응답 헤더를 못 바꾸는데, Referrer-Policy를 meta로 넣은 뒤 남는 헤더 4개(X-Content-Type-Options·X-Frame-Options·Permissions-Policy·frame-ancestors가 든 헤더 CSP)는 어떻게 할까? | 1안: GitHub Pages를 그대로 두고 `<meta name="referrer" content="strict-origin-when-cross-origin">`만 더함. 남는 헤더 4개는 ROADMAP '호스팅 이전'에 적고, Cloudflare 이전은 나중에 따로 이슈로 | 2.2.1 |
