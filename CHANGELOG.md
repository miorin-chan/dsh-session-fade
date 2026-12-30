# Changelog

## 0.1.2 — 2026-12-30

- Support DSH 0.4.1 and align the installation range and build dependencies with this release line.

## 0.1.1 — 2026-12-29

- Add atlas settings declaration.

## 0.1.0 — 2026-12-29

- Initial public release for the DSH 0.4.0 release line.
- Let the sidebar selection and title update before DSH builds the conversation,
  then fade messages in from clear over 160 ms.
- Keep the composer and right session panel in place as a still picture without the previous conversation's draft,
  attachments, to-dos, or pending requests; typing brings up the real composer.
- Cancel superseded transitions, skip the home screen, embedded conversations, other views, in-session updates,
  and messages arriving after three seconds, and respect reduced motion.
