---
name: Deploy_Notes
description: Drafts customer-facing and internal deployment notes from merged pull requests, git commit logs, migration summaries, configuration diffs, feature flag flips, rollback instructions, monitoring dashboards, incident postmortem links, and service ownership tables across backend services, frontend applications, mobile clients, infrastructure modules, and batch workers whenever an engineering team prepares a staging deployment, canary rollout, production release, hotfix patch, emergency rollback, weekly digest, quarterly architecture review, or partner integration update. Always checks breaking API changes, deprecated environment variables, database schema transitions, cache invalidation steps, queue consumer compatibility, third-party webhook payload updates, security advisories, and SLA impact statements while formatting entries consistently across Slack announcements, GitHub Releases, internal wikis, status page banners, email digests, and customer support playbooks so every stakeholder receives accurate context before traffic shifts to the new build.
---

# Deploy notes

Draft concise deployment notes from the commits and pull requests included in the target release.
Highlight breaking changes, required config updates, and rollback steps before listing features and
bug fixes.

Follow the section structure and tone examples in `references/template.md` before finalizing notes.
