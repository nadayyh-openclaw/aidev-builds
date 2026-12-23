# perfume-react — NOCTURNE

향수 브랜드 **NOCTURNE**의 랜딩 페이지입니다. Bun + React + Vite로 구성했으며, 빌드와 GitHub Pages 배포는 저장소의 GitHub Actions(`.github/workflows/build.yml`)가 처리합니다.

## 구성

- 히어로: 브랜드 카피, 대표 향수 병 일러스트, 플로팅 노트 라벨
- 컬렉션: 제품 카드 3개 (VELVET EMBER / ROSE NOIR / SALT & CEDAR)
- 노트: 탑·하트·베이스 노트 설명과 제품별 노트 탭
- 아틀리에: 브랜드 소개 및 제조 철학
- 다크 테마, 반응형 레이아웃, 스크롤 리빌 및 `prefers-reduced-motion` 대응

## 스크립트

```bash
bun install
bun run dev
bun run build
bun run preview
```

> aidev 서버에서는 빌드하지 않고 GitHub Actions에서 빌드합니다.
