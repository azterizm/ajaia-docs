# Gates: Ajaia Docs local release

OWNS: **

Scope: Deliver the complete local Ajaia Docs product, automated verification, and submission documentation while leaving deployment for explicit user approval.

- [x] G1: Authentication, document CRUD, sanitization, sharing permissions, revocation, and all file-import boundaries pass integration tests against in-memory PGlite
  CHECK: npm test
  EXPECT: /Test Files\s+[1-9][0-9]* passed/
  EVIDENCE: exit=0; shell=/bin/sh; cwd=/Users/abdiel/Code/ajaia-assessment; path=2c16adc2d77a/50 entries; EXPECT=matched; output-sha256=fd6ab227b8a68192d07c28c4dc77daaf0546a82984f6d6b443ec2101ba4c689f; output-bytes=444

- [x] G2: TypeScript, Biome, and the production client/server build pass without errors
  CHECK: npm run verify
  EXPECT: production verification passed
  EVIDENCE: exit=0; shell=/bin/sh; cwd=/Users/abdiel/Code/ajaia-assessment; path=2c16adc2d77a/50 entries; EXPECT=matched; output-sha256=ed331c70b17ab8662d6f3c5201fe6c735a15b75f31b2bf6f3ebbf6e4adde5956; output-bytes=1351

- [x] G3: A fresh zero-configuration local server initializes persistent storage, seeds the demo workspace, and serves health plus authentication APIs
  CHECK: node scripts/verify-local.mjs
  EXPECT: local startup verification passed
  EVIDENCE: exit=0; shell=/bin/sh; cwd=/Users/abdiel/Code/ajaia-assessment; path=2c16adc2d77a/50 entries; EXPECT=matched; output-sha256=6b3f23e101c9b1addc2a0d60307727406babc11bf7b9a1a0a08b813732b50166; output-bytes=34

- [x] G4: The submission bundle contains the required setup, architecture, AI workflow, reviewer, and video-placeholder documentation without a fabricated deployment URL
  CHECK: node scripts/verify-deliverables.mjs
  EXPECT: deliverables verification passed
  EVIDENCE: exit=0; shell=/bin/sh; cwd=/Users/abdiel/Code/ajaia-assessment; path=2c16adc2d77a/50 entries; EXPECT=matched; output-sha256=89f54734e9672f72a5da2eed8bc35149591e43bea3ee28659578ac0c8f320fbc; output-bytes=33

- [x] G5: Browser review covers login, rich-text persistence, import errors, sharing, viewer restrictions, editor permissions, revocation, responsive layout, and theme switching
  CHECK: npm run qa:browser
  EXPECT: browser verification passed
  EVIDENCE: exit=0; shell=/bin/sh; cwd=/Users/abdiel/Code/ajaia-assessment; path=2c16adc2d77a/50 entries; EXPECT=matched; output-sha256=5f8abffc14c120ff30d5e9c6db8f1e84535fe560b0b8ffe2d1d756f947716148; output-bytes=90
