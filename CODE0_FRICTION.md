# Things that were slow, confusing or wrong

- Chat defaults to the Claude provider. With no Claude login it replies "Not logged in · Please run /login", but /login is "not available in this environment". Nothing in the chat points to the fix, which is switching AI Provider to OpenRouter.
- First OpenRouter message was not sent until a privacy notice was accepted (free models may keep prompts). Clear, but the message had to be re-sent.
- The summary mixed up which file held which details (see AI_LOG Entry 0).
- Its first search tool call returned "Not authenticated" because my org has no indexed repositories. It recovered by reading local files, but the error appears with no explanation of what it means.