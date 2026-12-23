use std::io::{self, BufRead, BufReader, Write};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;

use crate::protocol;
use crate::session::SessionManager;

pub fn default_socket() -> PathBuf {
    std::env::var_os("XDG_RUNTIME_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir)
        .join("jcode-lite.sock")
}

/// Binds the daemon socket, replacing a socket file left behind by a dead
/// daemon. Refuses to start if another daemon is still listening.
pub fn bind(path: &Path) -> io::Result<UnixListener> {
    if UnixStream::connect(path).is_ok() {
        return Err(io::Error::new(
            io::ErrorKind::AddrInUse,
            format!("another daemon is already listening on {}", path.display()),
        ));
    }
    match std::fs::remove_file(path) {
        Ok(()) => {}
        Err(err) if err.kind() == io::ErrorKind::NotFound => {}
        Err(err) => return Err(err),
    }
    UnixListener::bind(path)
}

/// Accepts connections until `shutdown` is set. Each connection is served by
/// its own thread and shares the single session manager.
pub fn serve(
    listener: UnixListener,
    manager: Arc<Mutex<SessionManager>>,
    shutdown: Arc<AtomicBool>,
) -> io::Result<()> {
    loop {
        let (stream, _) = match listener.accept() {
            Ok(accepted) => accepted,
            Err(err) if shutdown.load(Ordering::SeqCst) => return Ok(()),
            Err(err) => return Err(err),
        };
        if shutdown.load(Ordering::SeqCst) {
            return Ok(());
        }
        let manager = Arc::clone(&manager);
        thread::spawn(move || handle_connection(stream, &manager));
    }
}

/// Reads one JSON command per line and answers each with one JSON line.
fn handle_connection(mut stream: UnixStream, manager: &Arc<Mutex<SessionManager>>) {
    let reader = match stream.try_clone() {
        Ok(clone) => BufReader::new(clone),
        Err(_) => return,
    };
    for line in reader.lines() {
        let line = match line {
            Ok(line) => line,
            Err(_) => break,
        };
        let reply = protocol::handle(&mut manager.lock().unwrap(), &line);
        if writeln!(stream, "{reply}").is_err() {
            break;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_socket(name: &str) -> PathBuf {
        let unique = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        std::env::temp_dir().join(format!("jcode-lite-{name}-{}-{unique}.sock", std::process::id()))
    }

    /// Starts a daemon on `path` and returns it with a client already connected.
    fn start_daemon(path: &Path) -> (thread::JoinHandle<()>, Arc<AtomicBool>, BufReader<UnixStream>) {
        let listener = bind(path).unwrap();
        let shutdown = Arc::new(AtomicBool::new(false));
        let manager = Arc::new(Mutex::new(SessionManager::default()));
        let server = {
            let shutdown = Arc::clone(&shutdown);
            thread::spawn(move || serve(listener, manager, shutdown).unwrap())
        };
        let stream = UnixStream::connect(path).unwrap();
        let client = BufReader::new(stream);
        (server, shutdown, client)
    }

    fn exchange(client: &mut BufReader<UnixStream>, command: &str) -> String {
        let request = format!("{command}\n");
        client.get_mut().write_all(request.as_bytes()).unwrap();
        let mut reply = String::new();
        client.read_line(&mut reply).unwrap();
        reply.trim_end().to_string()
    }

    fn stop_daemon(path: &Path, server: thread::JoinHandle<()>, shutdown: Arc<AtomicBool>) {
        shutdown.store(true, Ordering::SeqCst);
        UnixStream::connect(path).unwrap();
        server.join().unwrap();
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn daemon_answers_commands_over_socket() {
        let path = temp_socket("commands");
        let (server, shutdown, mut client) = start_daemon(&path);

        let reply: serde_json::Value =
            serde_json::from_str(&exchange(&mut client, r#"{"cmd":"spawn","name":"agent-1"}"#)).unwrap();
        assert_eq!(reply["ok"], true);
        let id = reply["id"].as_u64().unwrap();

        let reply: serde_json::Value =
            serde_json::from_str(&exchange(&mut client, r#"{"cmd":"health"}"#)).unwrap();
        assert_eq!(reply["sessions"], 1);

        let reply: serde_json::Value = serde_json::from_str(&exchange(
            &mut client,
            &format!(r#"{{"cmd":"status","id":{id}}}"#),
        ))
        .unwrap();
        assert_eq!(reply["session"]["name"], "agent-1");

        let reply: serde_json::Value =
            serde_json::from_str(&exchange(&mut client, "garbage")).unwrap();
        assert_eq!(reply["ok"], false);

        stop_daemon(&path, server, shutdown);
    }

    #[test]
    fn connections_share_one_session_manager() {
        let path = temp_socket("shared");
        let (server, shutdown, mut first) = start_daemon(&path);
        let reply = exchange(&mut first, r#"{"cmd":"spawn","name":"from-first"}"#);
        assert!(reply.contains("\"ok\":true"));

        let mut second = BufReader::new(UnixStream::connect(&path).unwrap());
        let reply = exchange(&mut second, r#"{"cmd":"list"}"#);
        assert!(reply.contains("from-first"));

        stop_daemon(&path, server, shutdown);
    }

    #[test]
    fn bind_refuses_when_daemon_is_running_and_reclaims_stale_socket() {
        let path = temp_socket("bind");
        let (server, shutdown, _client) = start_daemon(&path);
        assert_eq!(bind(&path).unwrap_err().kind(), io::ErrorKind::AddrInUse);
        stop_daemon(&path, server, shutdown);

        std::fs::write(&path, b"").unwrap();
        assert!(bind(&path).is_ok());
        let _ = std::fs::remove_file(&path);
    }
}
