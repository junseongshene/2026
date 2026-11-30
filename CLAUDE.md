# CLAUDE.md

비상업 개인 과제용 인터랙티브 웹(ASCII 원스크롤 저널리즘, 주제: 1984 / We Are Always Watched).

**먼저 읽기**: `HANDOFF.md`(현재 상태·계획·작업 순서) → `DESIGN.md`(디자인 규칙) → `story/script.md`(대본·근거).

- 실행: 프로젝트 루트에서 `python3 -m http.server 8731` (file:// 불가). 캡처: `node scripts/shoot.mjs <outDir> <id:p> ...`. 근거 검사: `node scripts/check-sources.mjs`.
- 모든 1984 인용은 `story/devices.js`에서만, 모든 수치는 `story/references.js`의 `verified:"yes"`만 쓴다.
- 사용자가 요청하지 않으면 커밋하지 않는다. 한국어로 소통한다.
