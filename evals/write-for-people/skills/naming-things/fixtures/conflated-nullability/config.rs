use std::collections::HashMap;

pub type RawConfig = HashMap<String, Option<String>>;

pub struct ConfigStore {
    // None => loader has not run yet
    // Some(None) => config file failed to parse
    // Some(Some(map)) => loaded cleanly; empty map falls back to defaults
    pub maybe_config: Option<Option<RawConfig>>,
}

impl ConfigStore {
    pub fn new() -> Self {
        Self { maybe_config: None }
    }

    pub fn load_config(&mut self, parse_result: Result<RawConfig, String>) {
        self.maybe_config = match parse_result {
            Ok(map) => Some(Some(map)),
            Err(_) => Some(None),
        };
    }

    pub fn timeout_ms(&self) -> u64 {
        let Some(Some(map)) = &self.maybe_config else {
            return 5_000;
        };
        map.get("timeout_ms")
            .and_then(|v| v.as_deref())
            .and_then(|s| s.parse::<u64>().ok())
            .unwrap_or(5_000)
    }
}
