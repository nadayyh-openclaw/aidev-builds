use std::collections::HashMap;
use std::time::{SystemTime, UNIX_EPOCH};

/// The lifecycle of one agent session inside the shared daemon.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum SessionState {
    Starting,
    Running,
    Idle,
    Exited,
}

impl SessionState {
    pub fn as_str(&self) -> &'static str {
        match self {
            SessionState::Starting => "starting",
            SessionState::Running => "running",
            SessionState::Idle => "idle",
            SessionState::Exited => "exited",
        }
    }
}

/// One agent session. Sessions are stored inline in the manager's map, so a
/// session costs only `size_of::<Session>()` plus its name.
#[derive(Debug)]
pub struct Session {
    pub id: u64,
    pub name: String,
    pub state: SessionState,
    pub created_at_ms: u64,
    pub last_active_ms: u64,
}

#[derive(Debug, PartialEq, Eq)]
pub enum SpawnError {
    LimitReached,
}

/// Owns every session of the daemon. Cheap to share: the whole state lives in
/// a single map behind one lock.
#[derive(Debug)]
pub struct SessionManager {
    sessions: HashMap<u64, Session>,
    next_id: u64,
    max_sessions: usize,
    started_at_ms: u64,
}

impl Default for SessionManager {
    fn default() -> Self {
        SessionManager::new(256)
    }
}

impl SessionManager {
    pub fn new(max_sessions: usize) -> Self {
        SessionManager {
            sessions: HashMap::new(),
            next_id: 1,
            max_sessions,
            started_at_ms: now_ms(),
        }
    }

    pub fn spawn(&mut self, name: impl Into<String>) -> Result<u64, SpawnError> {
        if self.sessions.len() >= self.max_sessions {
            return Err(SpawnError::LimitReached);
        }
        let id = self.next_id;
        self.next_id += 1;
        let now = now_ms();
        self.sessions.insert(
            id,
            Session {
                id,
                name: name.into(),
                state: SessionState::Starting,
                created_at_ms: now,
                last_active_ms: now,
            },
        );
        Ok(id)
    }

    pub fn get(&self, id: u64) -> Option<&Session> {
        self.sessions.get(&id)
    }

    /// Sessions ordered by id (oldest first).
    pub fn list(&self) -> Vec<&Session> {
        let mut sessions: Vec<&Session> = self.sessions.values().collect();
        sessions.sort_unstable_by_key(|s| s.id);
        sessions
    }

    pub fn len(&self) -> usize {
        self.sessions.len()
    }

    pub fn is_empty(&self) -> bool {
        self.sessions.is_empty()
    }

    pub fn uptime_ms(&self) -> u64 {
        now_ms().saturating_sub(self.started_at_ms)
    }

    pub fn set_state(&mut self, id: u64, state: SessionState) -> bool {
        match self.sessions.get_mut(&id) {
            Some(session) => {
                session.state = state;
                session.last_active_ms = now_ms();
                true
            }
            None => false,
        }
    }

    /// Marks activity: a session that was starting becomes running.
    pub fn touch(&mut self, id: u64) -> Option<SessionState> {
        let session = self.sessions.get_mut(&id)?;
        if session.state == SessionState::Starting {
            session.state = SessionState::Running;
        }
        session.last_active_ms = now_ms();
        Some(session.state)
    }

    pub fn stop(&mut self, id: u64) -> bool {
        self.set_state(id, SessionState::Exited)
    }

    /// Drops exited sessions and returns how many were removed.
    pub fn reap(&mut self) -> usize {
        let before = self.sessions.len();
        self.sessions
            .retain(|_, session| session.state != SessionState::Exited);
        before - self.sessions.len()
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spawn_assigns_increasing_ids() {
        let mut manager = SessionManager::default();
        assert_eq!(manager.spawn("a").unwrap(), 1);
        assert_eq!(manager.spawn("b").unwrap(), 2);
        assert_eq!(manager.len(), 2);
        let session = manager.get(2).unwrap();
        assert_eq!(session.name, "b");
        assert_eq!(session.state, SessionState::Starting);
    }

    #[test]
    fn spawn_respects_session_limit() {
        let mut manager = SessionManager::new(2);
        assert_eq!(manager.spawn("a"), Ok(1));
        assert_eq!(manager.spawn("b"), Ok(2));
        assert_eq!(manager.spawn("c"), Err(SpawnError::LimitReached));
        assert_eq!(manager.len(), 2);
    }

    #[test]
    fn touch_promotes_starting_session_to_running() {
        let mut manager = SessionManager::default();
        let id = manager.spawn("agent").unwrap();
        assert_eq!(manager.touch(id), Some(SessionState::Running));
        manager.set_state(id, SessionState::Idle);
        assert_eq!(manager.touch(id), Some(SessionState::Idle));
    }

    #[test]
    fn touch_and_stop_report_unknown_sessions() {
        let mut manager = SessionManager::default();
        assert_eq!(manager.touch(42), None);
        assert!(!manager.stop(42));
    }

    #[test]
    fn reap_removes_only_exited_sessions() {
        let mut manager = SessionManager::default();
        let a = manager.spawn("a").unwrap();
        let b = manager.spawn("b").unwrap();
        assert!(manager.stop(a));
        assert_eq!(manager.get(a).unwrap().state, SessionState::Exited);
        assert_eq!(manager.reap(), 1);
        assert_eq!(manager.len(), 1);
        assert!(manager.get(a).is_none());
        assert!(manager.get(b).is_some());
    }

    #[test]
    fn list_is_ordered_by_id() {
        let mut manager = SessionManager::default();
        for name in ["c", "a", "b"] {
            manager.spawn(name).unwrap();
        }
        let names: Vec<&str> = manager.list().iter().map(|s| s.name.as_str()).collect();
        assert_eq!(names, ["c", "a", "b"]);
    }

    #[test]
    fn session_record_is_small() {
        assert!(std::mem::size_of::<Session>() <= 64);
    }
}
