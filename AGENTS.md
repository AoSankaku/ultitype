# Project Instructions

- Do not start or leave a local dev/preview server for this project unless the user explicitly asks.
- For browser verification, assume the user serves the app and use `http://localhost:3000`.
- If `http://localhost:3000` is not reachable, report that the user-run dev server is unavailable instead of starting another server.
- Use Bun for project commands such as `bun test` and `bun run build`.
- Commits to `dev` are authorized without prior confirmation after appropriate verification. Use the repository's configured SSH commit signing.
- For `dev` commits, stage only changes belonging to the current task. Preserve unrelated working-tree and staged changes; use an isolated index or worktree when necessary.
- The `merge-dev` workflow requires the user's explicit authorization for each run. Follow the user's instructions for that operation.
- Never create commits on `main` or integrate commits into `main` except through the user-authorized `merge-dev` workflow.
- Keep JSX/TSX implementation files under 500 lines unless there is a clear, documented reason for an exception.
- Before adding or editing challenge themes or text, read and follow `docs/challenge-authoring.md` (Japanese content, everyday prose and trivia, quoted dialogue and punctuation including ～, literal Arabic digits, trademark-free generic names, coherent chronology without padding, both plain/polite passages with consistent narration in each passage, exact per-theme counts and lengths, existing reading/romaji format, weekly schedule).
- Until a newer model becomes available, use **GPT-6.1 Terra with xHigh reasoning** for authoring and revising challenge prose, while that model remains available. Delegate prose work to that model explicitly; implementation and verification may use the primary agent. If it becomes unavailable or a newer model is available, report this and confirm the replacement rather than silently changing the authoring model.
