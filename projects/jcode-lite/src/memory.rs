//! Resident memory of the daemon process, read from procfs on Linux.

#[cfg(target_os = "linux")]
pub fn current_rss_kb() -> Option<u64> {
    let status = std::fs::read_to_string("/proc/self/status").ok()?;
    let line = status.lines().find(|line| line.starts_with("VmRSS:"))?;
    let value = line.split_whitespace().nth(1)?;
    value.parse().ok()
}

#[cfg(not(target_os = "linux"))]
pub fn current_rss_kb() -> Option<u64> {
    None
}

#[cfg(all(test, target_os = "linux"))]
mod tests {
    #[test]
    fn rss_is_reported() {
        let rss = super::current_rss_kb().unwrap();
        assert!(rss > 0);
    }
}
