mod daemon;
mod memory;
mod protocol;
mod session;

use std::io::{self, BufRead, BufReader, Write};
use std::os::unix::net::UnixStream;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

use crate::session::SessionManager;

const USAGE: &str = "usage: jcode-lite [--socket PATH] daemon | <json-command>...";

fn main() {
    if let Err(err) = run() {
        eprintln!("jcode-lite: {err}");
        std::process::exit(1);
    }
}

fn run() -> io::Result<()> {
    let mut socket = daemon::default_socket();
    let mut args = Vec::new();
    let mut argv = std::env::args().skip(1);
    while let Some(arg) = argv.next() {
        match arg.as_str() {
            "--socket" => {
                socket = PathBuf::from(argv.next().ok_or_else(|| usage_error())?);
            }
            other => args.push(other.to_string()),
        }
    }

    match args.first().map(String::as_str) {
        Some("daemon") => run_daemon(&socket),
        _ => send_commands(&socket, &args),
    }
}

fn usage_error() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, USAGE)
}

fn run_daemon(socket: &PathBuf) -> io::Result<()> {
    let listener = daemon::bind(socket)?;
    eprintln!("jcode-lite daemon listening on {}", socket.display());
    let manager = Arc::new(Mutex::new(SessionManager::default()));
    let shutdown = Arc::new(AtomicBool::new(false));
    daemon::serve(listener, manager, shutdown)
}

/// Sends each argument as one command, or reads commands from stdin when no
/// argument is given.
fn send_commands(socket: &PathBuf, args: &[String]) -> io::Result<()> {
    let mut stream = UnixStream::connect(socket).map_err(|err| {
        io::Error::new(
            err.kind(),
            format!("cannot connect to daemon at {} ({err})", socket.display()),
        )
    })?;
    let mut reader = BufReader::new(stream.try_clone()?);
    if args.is_empty() {
        let stdin = io::stdin();
        for line in stdin.lock().lines() {
            send(&mut stream, &mut reader, &line?)?;
        }
    } else {
        for command in args {
            send(&mut stream, &mut reader, command)?;
        }
    }
    Ok(())
}

fn send(
    mut stream: &UnixStream,
    reader: &mut BufReader<UnixStream>,
    command: &str,
) -> io::Result<()> {
    writeln!(stream, "{command}")?;
    let mut reply = String::new();
    reader.read_line(&mut reply)?;
    print!("{reply}");
    Ok(())
}
