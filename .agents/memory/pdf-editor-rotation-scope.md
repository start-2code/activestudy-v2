---
name: PDF editor rotation scope
description: Defines which elements should expose rotation controls in PDF review.
---

PDF review rotation controls apply only to added text and pasted images. Do not add whole-page rotation controls.

**Why:** The user explicitly narrowed the feature to rotating added objects and said whole-page rotation is not needed.

**How to apply:** Keep object rotation independent for each selectable annotation. Treat whole-page rotation as out of scope unless the user later requests it.