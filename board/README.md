# board

The progress board Paul follows. `board.json` is the board; `index.html` only draws it.

It is shown as a private page on claude.ai (artifact slug `c00173c8-14e8-448f-8c8b-a6eb136209bc`). To update it, change `board.json` here, commit, and send the same file to that artifact again (the orchestrating session does this). Keep it true and short: what is under way, what waits on Paul, each task's state, the creative calls made, and what is still weak.

A task's state `s` is one of `todo`, `doing`, `review`, `wait`, `done`.
