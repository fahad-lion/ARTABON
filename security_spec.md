# ARTABON security
- The Google-verified host is the owner of their room; other users cannot list or modify that room.
- Participants use Firebase anonymous authentication (or their current authenticated account) and the participant ID is tied to the Auth UID. Only the host can update scores.
- Each answer is immutable and has a deterministic ID; participants may only submit their own answer during the active question/round and before the configured deadline. Only its author and the host can read it.
- Private question keys (including written answers) are only readable by the room host. Other users may get only the active public question by exact ID; they cannot list all questions.
- Correct answers earn one point; the host grades in a batch. Text comparison ignores basic Arabic diacritics, tatweel and whitespace/case differences, not synonyms.
- Room metadata and participant names are readable by holders of the six-character room code. The bundled default question bank can be inspected in browser assets. Do not use sensitive names or the default bank for high-stakes contests.
- Authentication and rules integration is tested against a local emulator, not a live Firebase project.
