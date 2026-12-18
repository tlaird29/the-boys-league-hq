# THE BOYS LEAGUE HQ

## Production Activation Manual

### Release policy

Production deployment and production activation are separate.

A successful Vercel deployment or GitHub Actions run
does not authorize Yahoo data retention, AI processing,
league-member distribution, or live provider spending.

Production remains restricted until the relevant
authorization and verification requirements are satisfied.

The commissioner retains authority over activation,
newsletter publication, annual awards, and final
documentary publication.

Historical newsletter backfill is permanently prohibited.

---

## 1. Preproduction verification

Before beginning live activation, verify:

- [ ] Vercel deployment is successful.
- [ ] GitHub Actions are successful.
- [ ] Complete Production Rehearsal passed.
- [ ] Production Activation Preflight passed.
- [ ] Commissioner Activation Overview passed.
- [ ] Final Production Readiness Audit passed.
- [ ] Final Launch Verification passed.
- [ ] Release report matches the intended production commit.

The final verification workflow produces:

- release-readiness.json
- release-readiness.md
- verification.log

These files are available in the GitHub Actions
workflow artifact named:

final-launch-verification-report

Offline results do not certify the live environment.

---

## 2. Commissioner control center

Production audit:

https://the-boys-league-hq.vercel.app/commissioner/production-audit

Production configuration:

https://the-boys-league-hq.vercel.app/commissioner/production-configuration

Yahoo connection:

https://the-boys-league-hq.vercel.app/commissioner/yahoo-status

Use the existing authenticated commissioner pages.

Do not expose environment values, access tokens,
refresh tokens, authorization documents, or database
credentials in GitHub commits or public logs.

---

## 3. Written authorization

Confirm that Yahoo's written authorization covers
the intended production usage.

Verification must address:

- [ ] Commissioner access to the correct league.
- [ ] Historical fantasy data retrieval.
- [ ] Historical data retention.
- [ ] Display and distribution to league members.
- [ ] AI processing of covered source data.
- [ ] Newsletter retention and distribution.
- [ ] Historical commentary and documentary creation.
- [ ] Applicable retention requirements for AI outputs.
- [ ] Required Yahoo attribution.
- [ ] Any applicable third-party provider restrictions.

A working OAuth connection is not sufficient by itself
to establish these permissions.

Do not change authorization policies based solely
on successful API responses.

---

## 4. Production configuration review

Open the Production Configuration page.

Confirm required settings exist in Vercel.

Verify identities and provider accounts independently.

Configuration groups include:

- Supabase and commissioner authentication.
- Yahoo OAuth credentials and token encryption.
- Commissioner email.
- Historical archive authorization.
- Newsletter activation cutoff.
- BLTI current-season configuration.
- Annual awards and documentary authorization.

Do not enable every production switch simultaneously.

A configured variable is not proof of authorization.

Some production verification requirements are also
enforced by explicit application policy gates.
Environment changes alone do not satisfy those gates.

---

## 5. Database and storage verification

Before applying migrations:

- [ ] Confirm the intended Supabase project.
- [ ] Confirm appropriate backup and recovery options.
- [ ] Review existing database schema and migration history.
- [ ] Verify existing newsletter infrastructure.
- [ ] Identify migrations not yet applied.
- [ ] Review affected tables and functions.

Use the ordered migration checklist provided by
the Production Configuration page.

The integrated preflight includes 23 migration files
and 64 database security checks.

Do not blindly replay migrations against the live
database.

Verify production database protections using:

supabase/tests/production_security_audit.sql

supabase/tests/production_activation_preflight.sql

Review both scripts before executing them.

The activation preflight SQL reports expected database
security and dependency conditions.

The isolated preparation script:

scripts/test-production-activation-preflight.sh

must not be executed against the production database.

Confirm documentary storage remains private.

Confirm unauthorized visitors cannot read restricted
archives, drafts, review revisions, or storage objects.

---

## 6. Historical import and publication

After the applicable written authorization is verified:

- [ ] Confirm historical league identities.
- [ ] Confirm season coverage beginning in 2020.
- [ ] Reconcile manager identities.
- [ ] Reconcile official league scoring.
- [ ] Verify weekly matchup completeness.
- [ ] Verify standings and championships.
- [ ] Verify playoff classifications.
- [ ] Verify historical player identities.
- [ ] Verify archive storage and permissions.
- [ ] Verify published records and championship displays.

Historical data should be validated before activating
member-visible historical publication.

Never overwrite a verified archive using incomplete
or unauthorized source data.

Do not generate historical weekly newsletters.

---

## 7. BLTI production activation

Confirm current-season player data and valuation sources.

Verify:

- [ ] Current player identities.
- [ ] Current player availability.
- [ ] Injured-player valuation treatment.
- [ ] Rookie eligibility.
- [ ] Position weighting.
- [ ] Current-season performance.
- [ ] League-specific six-point passing touchdowns.
- [ ] Ten-team redraft roster rules.
- [ ] Maximum acceptable trade gap of 25 points.
- [ ] Package adjustment.
- [ ] Team roster filtering.
- [ ] Good Faith recommendations.
- [ ] Atomic snapshot replacement.
- [ ] Previous snapshot preservation after failure.
- [ ] Annual valuation reset.

Previous-season player grades must not be carried
forward unchanged.

Official trade rulings remain restricted until the
production evaluation requirements are verified.

Independent refresh jobs must be reviewed separately
from Yahoo-dependent production functionality.

---

## 8. Weekly newsletter activation

The newsletter is forward-only.

Set the first eligible edition using:

NEWSLETTER_FIRST_SEASON

NEWSLETTER_FIRST_WEEK

NEWSLETTER_ACTIVATED_AT

These values must correspond to the actual authorized
activation date and first eligible future edition.

Do not use the fictional rehearsal season.

Do not select an already missed Wednesday edition.

Before activation:

- [ ] Verify complete official weekly source data.
- [ ] Verify matchup and lineup evidence.
- [ ] Verify projection and player evidence.
- [ ] Verify statistical finalization.
- [ ] Verify trusted source reference.
- [ ] Verify factual article review.
- [ ] Verify atomic draft registration.
- [ ] Verify interrupted registration recovery.
- [ ] Verify exact-draft commissioner email.
- [ ] Verify revision-specific approval.
- [ ] Verify duplicate delivery protection.
- [ ] Verify publication and archive preservation.

The trusted-source integration and production execution
verification policy gates must remain blocked until
supported by genuine integration evidence.

Wednesday schedule:

0 16 * * 3

This corresponds to 10 AM Boise daylight time and
9 AM Boise standard time.

After successful activation, the intended workflow is:

1. Load verified current-week data.
2. Generate the current eligible newsletter.
3. Perform factual review.
4. Register the reviewed draft.
5. Send the commissioner an approval request.
6. Allow authorized editing or regeneration.
7. Publish only the approved revision.
8. Preserve the approved edition in the archive.

A failed or missed edition must not trigger historical
newsletter generation.

No automatic approval.

---

## 9. Annual awards

After the completed season has been verified:

- [ ] Confirm official final standings.
- [ ] Confirm the championship result.
- [ ] Confirm regular-season weekly trophies.
- [ ] Calculate seven automatic annual awards.
- [ ] Prepare seven reviewed annual awards.
- [ ] Prepare manager superlatives.
- [ ] Confirm complete award recipient evidence.
- [ ] Register commissioner review.
- [ ] Verify commissioner notifications.
- [ ] Approve the exact reviewed award edition.
- [ ] Verify authorized publication.

GOAT of the Week is the highest-scoring fantasy team.

BUM of the Week is the lowest-scoring fantasy team.

Annual GOAT and BUM awards are based on accumulated
regular-season weekly trophies.

The commissioner approves the reviewed annual award
edition before publication.

---

## 10. Annual documentary

Before enabling documentary processing:

- [ ] Verify authorized completed-season evidence.
- [ ] Verify the storyline and supporting facts.
- [ ] Connect and verify factual-review provider.
- [ ] Verify narration provider.
- [ ] Approve the authorized provider budget.
- [ ] Verify actual video rendering.
- [ ] Verify media inspection.
- [ ] Verify final runtime and audio.
- [ ] Verify private media upload.
- [ ] Verify storage read-back fingerprints.
- [ ] Register the exact final video for review.
- [ ] Notify the commissioner.
- [ ] Verify authenticated playback.
- [ ] Obtain final commissioner approval.
- [ ] Verify authorized publication.

The intended completed documentary duration is
approximately two minutes.

The fictional script validation test does not
establish real narration or rendering provider
readiness.

Paid processing remains disabled until separately
authorized and verified.

Final video approval is mandatory.

---

## 11. Scheduled automation

All eight scheduled endpoints must remain protected
by CRON_SECRET.

Current schedules use UTC:

| Job | Schedule |
| --- | --- |
| Historical refresh | 0 11 * * * |
| BLTI player catalog | 0 12 * * * |
| BLTI NFL performance | 0 13 * * * |
| BLTI valuations | 0 14 * * * |
| Commissioner maintenance | 0 15 * * * |
| Wednesday newsletter | 0 16 * * 3 |
| Wednesday BLTI refresh | 0 17 * * 3 |
| Wednesday season finale | 0 18 * * 3 |

Verify actual production scheduler timing,
authorization, job eligibility and results.

A successful HTTP response can represent a skipped
or readiness-only job.

Do not interpret a successful response as proof
that production data was processed.

Never include CRON_SECRET in public URLs or logs.

---

## 12. Automatic annual rollover

Following a verified completed season:

- [ ] Preserve the previous season archive.
- [ ] Preserve championship history.
- [ ] Preserve lifetime records.
- [ ] Verify next-season Yahoo league identity.
- [ ] Confirm commissioner continuity.
- [ ] Confirm ten-team league continuity.
- [ ] Confirm authorized source access.
- [ ] Confirm the new season is not already finished.
- [ ] Verify atomic registry transition.
- [ ] Verify current-season data consumers.
- [ ] Reset BLTI valuation season correctly.

Rollover must not skip years, replace verified
historical records, or reset lifetime statistics.

---

## 13. Final release authorization

Production release requires separate confirmation
of the 49 master verification requirements.

Before inviting league members:

- [ ] Verify protected commissioner authentication.
- [ ] Verify unauthorized access is rejected.
- [ ] Verify production database safeguards.
- [ ] Verify dependency security.
- [ ] Verify live provider permissions.
- [ ] Verify backup and recovery procedures.
- [ ] Verify actual scheduler execution.
- [ ] Verify safe error handling and monitoring.
- [ ] Verify member-facing pages.
- [ ] Verify mobile and desktop presentation.
- [ ] Confirm approved production spending limits.
- [ ] Record the verified release commit.
- [ ] Obtain explicit commissioner release approval.

Do not mark a requirement verified based only on
the fictional rehearsal.

Do not mark all requirements verified automatically
after Yahoo approval.

---

## 14. Emergency recovery

If a live subsystem fails:

1. Pause the affected processing or publication switch.
2. Preserve previously verified data.
3. Review execution status and sanitized logs.
4. Identify whether the operation completed partially.
5. Reconcile outstanding execution records.
6. Verify current database and storage state.
7. Review the last known safe application deployment.
8. Confirm compatibility before rolling back code.
9. Restore from backups only through a reviewed
   recovery procedure.
10. Re-enable the affected subsystem only after
    the failure has been resolved.

Do not delete verified archives or approval records
as a troubleshooting shortcut.

Do not regenerate missed historical newsletters.

Do not retry a provider operation blindly when its
previous outcome is uncertain.

---

## Intended commissioner responsibilities

After production integration is verified, routine
commissioner responsibilities should consist of:

1. Approve the weekly Wednesday newsletter.
2. Approve annual awards and superlatives.
3. Approve the finished annual documentary.
4. Review exceptional failures or trade disputes.
5. Manage provider authorization and account settings
   when required.

Routine authorized data processing, calculations,
scheduled refreshes and season transitions should
be automated.

Production automation must remain limited to the
scope actually authorized and verified.