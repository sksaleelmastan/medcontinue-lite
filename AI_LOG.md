# AI Development Log (Code0)

## Entry template
- **Date / task:**
- **What I asked Code0:**
- **What Code0 produced:**
- **How I verified it myself:**
- **Final outcome / what I changed:**

---
## Entries
### Entry 0: practice run (19-12-2026)
- **Provider / model / mode:** OpenRouter, Auto (free), "asks first"
- **Asked:** "Summarize what is in this repository."
- **Produced:** A summary saying the README outlines features, data models, API endpoints and stack, and that no commits exist beyond the initial one.
- **Verified by:** Opening README.md (2 lines only), running `git log` (2 commits), and comparing with DECISIONS.md.
- **Outcome:** Partly wrong. The details came from DECISIONS.md, not the README, and there are 2 commits, not 1. Correct about the project type. Lesson: check each claim against the file it cites.