use serde_json::{json, Value};

use crate::session::{Session, SessionManager, SessionState, SpawnError};

/// Handles one JSON command line and returns the JSON response line.
pub fn handle(manager: &mut SessionManager, line: &str) -> String {
    let line = line.trim();
    if line.is_empty() {
        return error("empty command");
    }
    let value: Value = match serde_json::from_str(line) {
        Ok(value) => value,
        Err(err) => return error(&format!("invalid json: {err}")),
    };
    let cmd = match value.get("cmd").and_then(Value::as_str) {
        Some(cmd) => cmd,
        None => return error("missing \"cmd\""),
    };

    match cmd {
        "health" => json!({
            "ok": true,
            "uptime_ms": manager.uptime_ms(),
            "sessions": manager.len(),
            "rss_kb": crate::memory::current_rss_kb(),
        })
        .to_string(),
        "spawn" => {
            let name = value.get("name").and_then(Value::as_str).unwrap_or("agent");
            match manager.spawn(name) {
                Ok(id) => json!({
                    "ok": true,
                    "id": id,
                    "name": name,
                    "state": SessionState::Starting.as_str(),
                })
                .to_string(),
                Err(SpawnError::LimitReached) => error("session limit reached"),
            }
        }
        "status" => match id_of(&value) {
            Err(message) => error(&message),
            Ok(id) => match manager.get(id) {
                None => error(&format!("unknown session: {id}")),
                Some(session) => {
                    json!({"ok": true, "session": session_json(session)}).to_string()
                }
            },
        },
        "touch" => match id_of(&value) {
            Err(message) => error(&message),
            Ok(id) => match manager.touch(id) {
                None => error(&format!("unknown session: {id}")),
                Some(state) => json!({"ok": true, "id": id, "state": state.as_str()}).to_string(),
            },
        },
        "stop" => match id_of(&value) {
            Err(message) => error(&message),
            Ok(id) => match manager.stop(id) {
                false => error(&format!("unknown session: {id}")),
                true => json!({"ok": true, "id": id, "state": SessionState::Exited.as_str()})
                    .to_string(),
            },
        },
        "list" => json!({
            "ok": true,
            "sessions": manager.list().iter().map(|s| session_json(s)).collect::<Vec<_>>(),
        })
        .to_string(),
        "reap" => json!({"ok": true, "removed": manager.reap()}).to_string(),
        other => error(&format!("unknown command: {other}")),
    }
}

fn id_of(value: &Value) -> Result<u64, String> {
    value
        .get("id")
        .and_then(Value::as_u64)
        .ok_or_else(|| "missing or invalid \"id\"".to_string())
}

fn session_json(session: &Session) -> Value {
    json!({
        "id": session.id,
        "name": session.name,
        "state": session.state.as_str(),
        "created_at_ms": session.created_at_ms,
        "last_active_ms": session.last_active_ms,
    })
}

fn error(message: &str) -> String {
    json!({"ok": false, "error": message}).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(line: &str) -> Value {
        serde_json::from_str(line).unwrap()
    }

    #[test]
    fn health_reports_session_count() {
        let mut manager = SessionManager::default();
        manager.spawn("a").unwrap();
        let reply = parse(&handle(&mut manager, r#"{"cmd":"health"}"#));
        assert_eq!(reply["ok"], true);
        assert_eq!(reply["sessions"], 1);
    }

    #[test]
    fn spawn_then_status_tracks_state() {
        let mut manager = SessionManager::default();
        let reply = parse(&handle(&mut manager, r#"{"cmd":"spawn","name":"worker"}"#));
        assert_eq!(reply["ok"], true);
        assert_eq!(reply["state"], "starting");
        let id = reply["id"].as_u64().unwrap();

        let reply = parse(&handle(&mut manager, &format!(r#"{{"cmd":"touch","id":{id}}}"#)));
        assert_eq!(reply["state"], "running");

        let reply = parse(&handle(&mut manager, &format!(r#"{{"cmd":"status","id":{id}}}"#)));
        assert_eq!(reply["session"]["name"], "worker");
        assert_eq!(reply["session"]["state"], "running");

        let reply = parse(&handle(&mut manager, &format!(r#"{{"cmd":"stop","id":{id}}}"#)));
        assert_eq!(reply["state"], "exited");

        let reply = parse(&handle(&mut manager, r#"{"cmd":"reap"}"#));
        assert_eq!(reply["removed"], 1);
        assert!(manager.is_empty());
    }

    #[test]
    fn list_returns_all_sessions_in_order() {
        let mut manager = SessionManager::default();
        handle(&mut manager, r#"{"cmd":"spawn","name":"a"}"#);
        handle(&mut manager, r#"{"cmd":"spawn","name":"b"}"#);
        let reply = parse(&handle(&mut manager, r#"{"cmd":"list"}"#));
        let names: Vec<&str> = reply["sessions"]
            .as_array()
            .unwrap()
            .iter()
            .map(|s| s["name"].as_str().unwrap())
            .collect();
        assert_eq!(names, ["a", "b"]);
    }

    #[test]
    fn malformed_requests_return_errors() {
        let manager = &mut SessionManager::default();
        for (line, expected) in [
            ("", "empty command"),
            ("not json", "invalid json"),
            (r#"{"name":"a"}"#, "missing \"cmd\""),
            (r#"{"cmd":"fly"}"#, "unknown command: fly"),
            (r#"{"cmd":"status"}"#, "missing or invalid \"id\""),
            (r#"{"cmd":"status","id":7}"#, "unknown session: 7"),
            (r#"{"cmd":"stop","id":7}"#, "unknown session: 7"),
        ] {
            let reply = parse(&handle(&mut manager, line));
            assert_eq!(reply["ok"], false, "line: {line:?}");
            let message = reply["error"].as_str().unwrap();
            assert!(message.starts_with(expected), "line: {line:?}, error: {message}");
        }
    }

    #[test]
    fn spawn_reports_limit() {
        let mut manager = SessionManager::new(1);
        handle(&mut manager, r#"{"cmd":"spawn"}"#);
        let reply = parse(&handle(&mut manager, r#"{"cmd":"spawn"}"#));
        assert_eq!(reply["error"], "session limit reached");
    }
}
