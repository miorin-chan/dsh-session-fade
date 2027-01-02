# dsh-session-fade

[简体中文](README.zh.md)

Select a session as usual. The sidebar and title get a chance to update before DSH builds the conversation.
The composer and the session panel on the right stay in place, and the messages fade in over 160 ms once they are ready.
There are no settings or extra controls.

## Install

In **Plugins** > **Add plugin**, choose the packaged archive or a built copy of this directory.
For a source checkout, run `pnpm install --frozen-lockfile` first.
Disable **Session fade** to restore native timing.

## What to expect

The effect applies to the main chat. The messages may appear a frame or more after the title.
Until then, the composer and the session panel are a still picture from before the switch,
without the previous conversation's draft, attachments, to-dos or pending requests.
Typing during that interval brings up the real composer, and the text goes to the new conversation.
DSH still loads the full conversation, so long histories can take just as long to open.
Each new selection cancels the preceding transition.

The fade skips the home screen, embedded conversations, other views and updates within a session.
It also skips messages that take more than three seconds to appear and respects the system's reduced motion preference.
The plugin runs locally and makes no model or network requests.

Run `pnpm test` to build and test a checkout, then `pnpm run check` inside DSH to verify the artifacts and types.

[Project documentation](docs/README.md)
