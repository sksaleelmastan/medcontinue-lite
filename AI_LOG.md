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

### Entry 1: Tracing an expired-token request through the auth code (2026-12-19)
- **Provider / model / mode:** OpenRouter, Auto (free), "asks first"
- **Asked:** "Explain what happens, step by step, when a request hits GET /api/auth/me with an expired token. Which files are involved, and what status and error code does the client get? Do not open .env."
- **Produced:** Code0 globbed the JS files, read six of them (app.js, auth.routes.js, auth.controller.js, middleware/auth.js, errorHandler.js, AppError.js) and did not touch .env. It described the flow as: route match, `authenticate`, `verifyToken` throws `TokenExpiredError`, `errorHandler` returns 401 with code `INVALID_TOKEN`.
- **How I verified it myself:**
  - Read each file against Code0's steps (middleware/auth.js line 11, errorHandler.js lines 23-27).
  - Built a token that expired 10 seconds ago with `jsonwebtoken` and sent it to `GET /api/auth/me`. The response was HTTP 401 `{"error":{"code":"INVALID_TOKEN","message":"Invalid or expired token"}}`.
- **What Code0 got right:** the files involved, the order of steps, the 401 status and the `INVALID_TOKEN` code.
- **What Code0 got wrong or missed:**
  1. It showed `"details": null` in the response. The real response has no `details` key, because the JWT branch of `errorHandler` does not set one.
  2. It called `app.js` the "server bootstrap". `app.js` only builds the Express app. `server.js` starts it.
  3. It did not explain how the error reaches `errorHandler`. `authenticate` is an async function, so the throw becomes a rejected promise, and Express 5 forwards that to the error middleware automatically.
  4. It did not say that `verifyToken` runs before the database lookup, so an expired token never queries MongoDB.
  5. It did not say that expired and forged tokens give the same error code, so the client cannot tell them apart.
- **Final outcome:** The core answer was correct and no code changed. Lesson: the overall flow can be right while details such as the JSON shape are invented, so check every quoted output against the file it came from.