---
name: PDF object transform scope
description: Defines which transform controls text and pasted images expose in PDF review.
---

Added text may expose rotation controls. Pasted images should expose proportional resizing with a corner handle instead of rotation. Do not add whole-page rotation controls.

**Why:** The user explicitly removed whole-page rotation, then chose resizing after pasted-image rotation did not behave reliably in Firefox.

**How to apply:** Keep text rotation independent. Keep pasted-image resizing proportional and within page bounds. Treat image and whole-page rotation as out of scope unless requested again.