# rust-axum-server

Rust + [axum](https://github.com/tokio-rs/axum)으로 만든 간단한 HTTP API 서버입니다.
이 저장소(`nadayyh-openclaw/aidev-builds`)에 push하면 GitHub Actions(`.github/workflows/build.yml`)가
`cargo test --release`와 `cargo build --release`를 실행하고 빌드 결과물을 아티팩트로 업로드합니다.

## 실행 방법

```bash
# 기본 포트 3000으로 실행
cargo run

# 포트 변경 (환경변수 PORT)
PORT=8080 cargo run

# 릴리스 빌드
cargo build --release
./target/release/rust-axum-server

# 테스트
cargo test
```

서버는 `0.0.0.0:${PORT}`에서 수신하며, `PORT`가 없으면 기본값 `3000`을 사용합니다.

## 엔드포인트

| Method | Path      | 설명                                   | 응답 예시 |
|--------|-----------|----------------------------------------|-----------|
| GET    | `/health` | 서버 상태 확인                          | `{"status":"ok"}` |
| POST   | `/echo`   | 요청 본문으로 받은 JSON을 그대로 반환     | 요청 JSON과 동일 |
| GET    | `/time`   | 현재 UTC 시간을 ISO8601(RFC3339)로 반환 | `{"time":"2026-12-23T04:20:00.123Z"}` |

### 사용 예시

```bash
curl http://localhost:3000/health
# {"status":"ok"}

curl -X POST http://localhost:3000/echo \
  -H 'Content-Type: application/json' \
  -d '{"message":"hello","count":3}'
# {"count":3,"message":"hello"}

curl http://localhost:3000/time
# {"time":"2026-12-23T04:20:00.123Z"}
```

`POST /echo`는 `Content-Type: application/json` 헤더가 필요하며, JSON 파싱에 실패하면 400/415/422 상태 코드를 반환합니다.

## 요청 로깅

모든 요청은 미들웨어(`src/lib.rs`의 `request_logger`)를 통해 메서드, 경로, 상태 코드, 처리 시간(ms)을 로그로 남깁니다.
로그 레벨은 `RUST_LOG` 환경변수로 조정할 수 있습니다 (기본값 `rust_axum_server=info`).

```bash
RUST_LOG=debug cargo run
```

## 프로젝트 구조

```
Cargo.toml
src/
  lib.rs    # 라우터, 핸들러, 로깅 미들웨어, 단위 테스트
  main.rs   # 서버 진입점 (PORT 설정 및 리스너)
```

## 테스트

단위 테스트 3개가 포함되어 있으며 각 엔드포인트를 검증합니다.

- `health_returns_ok`: `GET /health`가 `{"status":"ok"}`를 반환하는지 확인
- `echo_returns_received_json`: `POST /echo`가 받은 JSON을 그대로 반환하는지 확인
- `time_returns_current_utc_iso8601`: `GET /time`이 현재 UTC 시간을 ISO8601 형식으로 반환하는지 확인
