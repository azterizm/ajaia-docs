# Gates: Ajaia Docs Heroku release

OWNS: **

Scope: Deploy the accepted application to Heroku with managed PostgreSQL, verify the production workflow and restart persistence, and finish the public submission bundle.

- [x] G1: The Heroku application serves the production SPA and API with managed PostgreSQL and a production session secret
  CHECK: node scripts/verify-live-api.mjs
  EXPECT: live API verification passed
  EVIDENCE: live API verification passed (exit=0)

- [x] G2: Production documents and sharing grants survive an explicit Heroku restart
  CHECK: node scripts/verify-live-persistence.mjs
  EXPECT: live persistence verification passed
  EVIDENCE: live persistence verification passed (exit=0)

- [x] G3: The complete browser acceptance suite passes against the deployed HTTPS application
  CHECK: npm run qa:browser:live
  EXPECT: browser verification passed
  EVIDENCE: browser verification passed (exit=0)

- [x] G4: The submission bundle identifies the real deployment and includes production screenshots without fabricated video or repository links
  CHECK: node scripts/verify-deliverables.mjs --live
  EXPECT: deliverables verification passed
  EVIDENCE: deliverables verification passed (exit=0)

- [x] G5: An unlisted 3–5 minute walkthrough video is published and linked in WALKTHROUGH_VIDEO.txt
  EVIDENCE: https://www.loom.com/share/e6958979eb8e4ef8b053a6db4b375784
