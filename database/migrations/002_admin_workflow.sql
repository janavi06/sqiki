-- Sqiki admin schema for development and staging. Workflow enforcement is a separate backend change.
-- Apply to the admin database only, after 001_sqiki_baseline.
BEGIN;
SET LOCAL search_path = public;
SELECT pg_advisory_xact_lock(815215);
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM schema_migrations WHERE migration_name='001_sqiki_baseline')
 THEN RAISE EXCEPTION 'Missing Sqiki baseline'; END IF;
END $$;

CREATE TABLE admin_audit_logs (
 audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id bigint NOT NULL REFERENCES admin_users(admin_id),
 action text NOT NULL CHECK (btrim(action)<>''),
 target_type text NOT NULL,
 target_id text NOT NULL,
 reason text,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX audit_target ON admin_audit_logs(target_type,target_id,occurred_at DESC);

-- Store the latest observed proposal per identity. A different observation clears
-- the rejection, even if the sheet later reverts. Skip blocked groups entirely.
CREATE TABLE doctor_review_state (
 source_sheet_id bigint NOT NULL REFERENCES source_sheets(source_sheet_id),
 sheet_sr_no varchar(100) NOT NULL,
 observed_fingerprint text NOT NULL CHECK (observed_fingerprint ~ '^[0-9a-f]{64}$'),
 rejected_at timestamptz,
 PRIMARY KEY(source_sheet_id,sheet_sr_no)
);

CREATE TABLE hospital_change_requests (
 request_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 hospital_id bigint NOT NULL REFERENCES hospitals(hospital_id),
 action text NOT NULL CHECK(action IN ('deactivate','reactivate')),
 reason text NOT NULL CHECK(btrim(reason)<>''),
 requested_by bigint NOT NULL REFERENCES admin_users(admin_id),
 requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewed_by bigint REFERENCES admin_users(admin_id),
 reviewed_at timestamptz,
 CHECK ((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
 OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE UNIQUE INDEX one_pending_hospital_change ON hospital_change_requests(hospital_id)
 WHERE status='pending';

-- Increment revision on every approved catalog change, including deactivation.
-- A rollback locks publishing until a later sync, correction and website check.
CREATE TABLE publishing_state (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 locked_by_rollback uuid REFERENCES releases(release_id),
 locked_at timestamptz,
 locked_revision bigint,
 CHECK ((locked_by_rollback IS NULL AND locked_at IS NULL AND locked_revision IS NULL)
 OR (locked_by_rollback IS NOT NULL AND locked_at IS NOT NULL AND locked_revision IS NOT NULL
 AND locked_revision BETWEEN 0 AND revision))
);
INSERT INTO publishing_state DEFAULT VALUES;
-- Fail closed if the latest historical publication is a rollback.
UPDATE publishing_state SET locked_by_rollback=r.release_id,locked_at=now(),locked_revision=0
 FROM (SELECT release_id,rollback_of_release_id FROM releases WHERE status='published'
 ORDER BY release_number DESC LIMIT 1) r WHERE r.rollback_of_release_id IS NOT NULL;

-- The service must verify the revision and checksum again before sending.
-- Never accept an older prepared release solely because it has a check record.
CREATE TABLE staging_checks (
 release_id uuid PRIMARY KEY REFERENCES releases(release_id),
 revision bigint NOT NULL CHECK(revision>=0),
 checksum varchar(128) NOT NULL,
 checked_by bigint NOT NULL REFERENCES admin_users(admin_id),
 checked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
INSERT INTO schema_migrations(migration_name) VALUES('002_admin_workflow');
COMMIT;
