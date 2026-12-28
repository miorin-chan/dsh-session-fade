# dsh-session-fade

[简体中文](README.zh.md)

Select a session as usual. The sidebar and title get a chance to update before DSH builds the conversation.
When the messages are ready, they fade from 72% to full opacity over 100 ms.
There are no settings or extra controls.

## Install

In **Plugins** > **Add plugin**, choose the packaged archive or a built copy of this directory.
For a source checkout, run `pnpm install --frozen-lockfile` first.
Disable **Session fade** to restore native timing.

## What to expect

The effect applies to the main chat. The message list and composer may appear one frame after the title.
Typing during that interval brings the composer up immediately.
DSH still loads the full conversation, so long histories can take just as long to open.
Each new selection cancels the preceding transition.

The fade skips the home screen, embedded conversations, other views and updates within a session.
It also skips messages that take more than three seconds to appear and respects the system's reduced motion preference.
The plugin runs locally and makes no model or network requests.

Run `npm test` to build and test a checkout, then `npm run check` inside DSH to verify the artifacts and types.

[Project documentation](docs/README.md)
