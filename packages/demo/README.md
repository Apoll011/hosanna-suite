# Hosanna demo

`@hosanna/demo` owns the shared demo flags, interactive demo roles, demo
organization/user fixtures, deterministic sample dataset, and local seed and
cleanup flow. Studio and Planning call `startDemoSession` and use the same
organization slug and stable document IDs.

Each app seeds its own origin-scoped IndexedDB. Demo mode stays local-only and
does not push demo records to the production API.
