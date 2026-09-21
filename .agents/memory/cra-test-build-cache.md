---
name: CRA test-build cache isolation
description: Prevent test-only Create React App environment flags from leaking into the normal preview build.
---

Do not run a test-only `react-scripts start` process with different `REACT_APP_*` flags against the same default webpack cache used by the managed preview. Use an isolated cache or clear `node_modules/.cache` and restart the managed workflow afterward.

**Why:** A browser-test server using `REACT_APP_E2E_TEST=true` shared its generated cache with the normal preview. Hot reload mixed the test-only app, which omits ClerkProvider, into the authenticated preview and caused `useClerk can only be used within ClerkProvider` during sign-out.

**How to apply:** When browser tests require a second CRA server with build-time environment flags, isolate its webpack cache. If the preview shows behavior from test mode, stop the test server, clear the generated CRA cache, and restart the managed app workflow.