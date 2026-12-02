# Residual acceptance — docs/codify-rule10-notes-ask, after round 6

Acceptor: wailuen (repository owner), 2026-12-02.

Round 6 (head bb670d0b2cc4b99d1313d5672687ab07447572eb) was NOT_CLEAR on both lenses
(`lsof-name-escapes-unmatched`, `security-r6-finding-1`), and the recorder returned
ESCALATE_TO_HUMAN. Both findings were fixed in f71f482fb7737fe9fbcbe39305c9eb2839e4e8e1 with tests that fail when each fix is
removed (148 harness tests pass). The owner was asked whether to merge now, with those last
fixes tested but not seen by a reviewer, or to run a seventh round, and answered, verbatim:

> yes

Accepted residual: the fixes in f71f482fb7737fe9fbcbe39305c9eb2839e4e8e1 were not independently reviewed. The round 6 INCREMENTAL
notes (Linux language handling untested, the `\x41`-named folder note wording, the language test
checking only unreadable lines) and the round 5 INCREMENTAL notes are logged on the tracking
issue for this branch's follow-ups.
