---
name: Stable JSON form mappings
description: Why dynamic form component mappings must not be recreated when answer state changes.
---

Keep the component-function identities returned by the JSON form mapping stable while users edit answers. Route frequently changing state through refs or stable callbacks, and let typed controls buffer their value locally until focus leaves the control.

**Why:** Recreating the mapping when an answer changes gives React a new component type. The active input is remounted after each update, so it loses focus after a keystroke and can also break configured Tab navigation during blur commits.

**How to apply:** When changing answer handling or mapping dependencies, verify continuous typing in plain, paired, and rich-text controls. Custom page-boundary navigation must blur the active control before unmounting its page so local input commits, then focus exactly one configured control per Tab or Shift+Tab press.