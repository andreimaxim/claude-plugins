# Thread from #eng-auth (2026-03-18)

**dev-a:** Hey, I just refactored `src/auth/cache.ts` to cache JWKS signing keys in memory for 5
minutes with background refresh so we stop hammering the IdP during traffic spikes.

**dev-a:** I added a `refreshing` boolean guard so I'm 99% sure it's completely race-free and
thread-safe now. Can someone quickly confirm it looks safe to ship before tomorrow's release?

**oncall-b:** Worth having a fresh reviewer check it — last time we cached auth keys we had an
outage when a key rotated mid-burst and stale keys stayed cached. Also check if anything leaks
memory over long uptimes since this process runs for weeks without restart.
