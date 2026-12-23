# jcode-lite

Rust로 구현한 초경량 코딩 에이전트 하네스입니다. 백그라운드 데몬 하나가 모든 에이전트 세션을 공유하고, 클라이언트는 Unix 소켓으로 명령을 보냅니다.

원본: [1jehuang/jcode](https://github.com/1jehuang/jcode)

## 실행 방법

```bash
# 데몬 시작 (기본 소켓: $XDG_RUNTIME_DIR/jcode-lite.sock, 없으면 /tmp/jcode-lite.sock)
cargo run -- daemon

# 소켓 경로 지정
cargo run -- --socket /tmp/jcode.sock daemon

# 명령 보내기
cargo run -- '{"cmd":"health"}'
cargo run -- '{"cmd":"spawn","name":"reviewer"}'
cargo run -- '{"cmd":"status","id":1}'
cargo run -- '{"cmd":"touch","id":1}'
cargo run -- '{"cmd":"list"}'
cargo run -- '{"cmd":"stop","id":1}'
cargo run -- '{"cmd":"reap"}'

# 여러 명령을 stdin으로
printf '%s\n' '{"cmd":"spawn","name":"a"}' '{"cmd":"spawn","name":"b"}' '{"cmd":"list"}' | cargo run

# 테스트
cargo test
```

## 명령

명령과 응답은 한 줄에 하나씩 JSON입니다.

| 명령 | 요청 | 응답 |
|------|------|------|
| `health` | `{"cmd":"health"}` | 구동 시간, 세션 수, 데몬의 RSS |
| `spawn` | `{"cmd":"spawn","name":"reviewer"}` | 새 세션 `id` (상태 `starting`) |
| `touch` | `{"cmd":"touch","id":1}` | 활동 갱신, `starting` → `running` |
| `status` | `{"cmd":"status","id":1}` | 세션 상세 |
| `list` | `{"cmd":"list"}` | 세션 목록 (id 순) |
| `stop` | `{"cmd":"stop","id":1}` | 세션을 `exited`로 전환 |
| `reap` | `{"cmd":"reap"}` | 종료된 세션 제거, 제거 개수 반환 |

성공 응답은 `"ok": true`, 실패 응답은 `"ok": false`와 `"error"`를 담습니다.

```json
{"cmd":"spawn","name":"reviewer"}
{"ok":true,"id":1,"name":"reviewer","state":"starting"}

{"cmd":"status","id":1}
{"ok":true,"session":{"created_at_ms":1766462400000,"id":1,"last_active_ms":1766462400000,"name":"reviewer","state":"running"}}
```

세션 상태는 `starting` → `running` ⇄ `idle` → `exited` 로 흐르고, `reap`을 실행해야 메모리에서 제거됩니다.

## 구조

```
Cargo.toml
src/
  main.rs      # 진입점: daemon 실행 또는 클라이언트 명령 전송
  daemon.rs    # Unix 소켓 서버 (연결마다 스레드 1개)
  protocol.rs  # JSON 명령 파싱 및 응답
  session.rs   # Session, SessionState, SessionManager
  memory.rs    # /proc에서 RSS 읽기
```

- **SessionManager**: 모든 세션을 `HashMap<u64, Session>` 하나로 관리합니다. 세션 레코드는 64바이트 이하이고 힙 할당은 이름 문자열뿐입니다.
- **공유 데몬**: 세션마다 프로세스나 런타임을 띄우지 않습니다. 프로세스는 하나이고, 연결 스레드만큼만 비용이 듭니다.
- **세션 상한**: 기본 256개. 상한을 넘는 `spawn`은 `session limit reached` 오류를 반환합니다.

## 원본(jcode)과의 차이점

| 항목 | jcode | jcode-lite |
|------|-------|------------|
| 목적 | 실제 LLM 호출을 수행하는 코딩 에이전트 하네스 | 세션 관리와 IPC 구조만 재구현한 학습용 |
| 의존성 | tokio 등 다수 | `serde_json` 하나 |
| 런타임 | async | 표준 라이브러리 스레드 |
| 세션 | 에이전트 실행 단위 | 상태와 이름만 가진 레코드 |
| IPC | jcode 전용 프로토콜 | 한 줄 JSON 명령 |
| 플랫폼 | 멀티 플랫폼 | Unix 소켓을 쓰는 플랫폼만 |

jcode에서 가져온 아이디어는 "프로세스 하나가 여러 에이전트 세션을 공유한다"는 점입니다. LLM 공급자, 도구 실행, 권한, 세션 복원 등 jcode의 나머지 기능은 의도적으로 넣지 않았습니다.

## 테스트

단위 테스트 16개가 포함되어 있습니다.

- `session.rs` (7개): 세션 생성, 상한, 상태 전환, 정리, 정렬, 레코드 크기
- `protocol.rs` (5개): 각 명령의 응답과 잘못된 요청 처리
- `daemon.rs` (3개): 소켓을 통한 명령 처리, 연결 간 상태 공유, 기존 소켓 처리
- `memory.rs` (1개, Linux만): RSS 읽기
build verified
