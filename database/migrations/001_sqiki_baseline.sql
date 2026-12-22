-- Sqiki fresh baseline, PostgreSQL 17. Run only in an empty database.
BEGIN;
SET LOCAL search_path = public;
DO $guard$
BEGIN
    IF current_database() IN ('postgres','template0','template1')
       OR EXISTS (SELECT FROM pg_tables WHERE schemaname='public') THEN
        RAISE EXCEPTION 'Select a new empty Sqiki database';
    END IF;
END;
$guard$;

CREATE TABLE hospitals (
    hospital_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    hospital_name VARCHAR(255) NOT NULL,
    hospital_code VARCHAR(100) UNIQUE,

    city VARCHAR(150),
    state VARCHAR(150),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- SOURCE SHEETS
-- Each hospital can have its own Google Sheets tab
-- ============================================================

CREATE TABLE source_sheets (
    source_sheet_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    hospital_id BIGINT NOT NULL,

    spreadsheet_id VARCHAR(255) NOT NULL,
    tab_name VARCHAR(255) NOT NULL,
    google_sheet_id BIGINT NOT NULL CHECK (google_sheet_id >= 0),
    UNIQUE (spreadsheet_id, google_sheet_id),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    last_imported_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_source_sheet_hospital
        FOREIGN KEY (hospital_id)
        REFERENCES hospitals(hospital_id),

    CONSTRAINT uq_source_sheet_hospital
        UNIQUE (source_sheet_id, hospital_id),

    CONSTRAINT uq_spreadsheet_tab
        UNIQUE (spreadsheet_id, tab_name)
);


-- ============================================================
-- IMPORT RUNS
-- One import operation can process multiple hospital tabs
-- ============================================================

CREATE TABLE import_runs (
    import_run_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,

    status VARCHAR(30) NOT NULL DEFAULT 'running',

    triggered_by VARCHAR(150),

    total_sheets INTEGER NOT NULL DEFAULT 0,
    successful_sheets INTEGER NOT NULL DEFAULT 0,
    failed_sheets INTEGER NOT NULL DEFAULT 0,

    error_message TEXT,

    CONSTRAINT chk_import_run_status
        CHECK (status IN (
            'running',
            'completed',
            'completed_with_errors',
            'failed'
        )),

    CONSTRAINT chk_import_run_counts
        CHECK (
            total_sheets >= 0
            AND successful_sheets >= 0
            AND failed_sheets >= 0
        )
);


-- ============================================================
-- IMPORT RUN SHEETS
-- Tracks each hospital tab processed during an import
-- ============================================================

CREATE TABLE import_run_sheets (
    import_run_sheet_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    import_run_id BIGINT NOT NULL,
    source_sheet_id BIGINT NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    rows_read INTEGER NOT NULL DEFAULT 0,
    doctors_grouped INTEGER NOT NULL DEFAULT 0,
    errors_count INTEGER NOT NULL DEFAULT 0,

    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    error_message TEXT,

    CONSTRAINT fk_import_run_sheet_run
        FOREIGN KEY (import_run_id)
        REFERENCES import_runs(import_run_id),

    CONSTRAINT fk_import_run_sheet_source
        FOREIGN KEY (source_sheet_id)
        REFERENCES source_sheets(source_sheet_id),

    CONSTRAINT uq_import_run_source
        UNIQUE (import_run_id, source_sheet_id),

    CONSTRAINT uq_import_run_sheet_source_pair
        UNIQUE (import_run_sheet_id, source_sheet_id),

    CONSTRAINT chk_import_sheet_status
        CHECK (status IN (
            'pending',
            'processing',
            'completed',
            'failed',
            'skipped'
        )),

    CONSTRAINT chk_import_sheet_counts
        CHECK (
            rows_read >= 0
            AND doctors_grouped >= 0
            AND errors_count >= 0
        )
);


-- ============================================================
-- DOCTORS
-- One doctor identity per hospital source tab + S.No
-- ============================================================

CREATE TABLE doctors (
    doctor_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    hospital_id BIGINT NOT NULL,
    source_sheet_id BIGINT NOT NULL,

    sheet_sr_no VARCHAR(100) NOT NULL,

    doctor_name VARCHAR(255) NOT NULL,

    experience_years NUMERIC(5,2),
    experience_display TEXT,
    registration_id VARCHAR(150),
    photo_url TEXT,
    expertise TEXT,
    awards TEXT,
    UNIQUE (doctor_id, source_sheet_id, sheet_sr_no),
    CHECK (btrim(sheet_sr_no) <> '' AND sheet_sr_no = btrim(sheet_sr_no)),
    CHECK (btrim(doctor_name) <> ''),

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_doctor_source_hospital
        FOREIGN KEY (source_sheet_id, hospital_id)
        REFERENCES source_sheets(source_sheet_id, hospital_id),

    CONSTRAINT uq_doctor_hospital
        UNIQUE (doctor_id, hospital_id),

    CONSTRAINT uq_doctor_source_identity
        UNIQUE (source_sheet_id, sheet_sr_no),

    CONSTRAINT chk_doctor_experience
        CHECK (
            experience_years IS NULL
            OR experience_years >= 0
        )
);


-- ============================================================
-- BRANCHES
-- One hospital can have multiple branches
-- ============================================================

CREATE TABLE branches (
    branch_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    hospital_id BIGINT NOT NULL,

    branch_name VARCHAR(255) NOT NULL,
    branch_area VARCHAR(255) NOT NULL DEFAULT '',

    city VARCHAR(150),
    state VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_branch_hospital
        FOREIGN KEY (hospital_id)
        REFERENCES hospitals(hospital_id),

    CONSTRAINT uq_branch_hospital
        UNIQUE (branch_id, hospital_id),

    CONSTRAINT uq_hospital_branch
        UNIQUE NULLS NOT DISTINCT (hospital_id, branch_name, branch_area, city, state)
);


-- ============================================================
-- Shared URLs are scoped to the doctor, independent of locations.
CREATE TABLE doctor_profile_links (
    profile_link_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doctor_id BIGINT NOT NULL REFERENCES doctors ON DELETE RESTRICT,
    profile_url TEXT NOT NULL CHECK (profile_url = btrim(profile_url)
        AND profile_url ~* '^https?://[^[:space:]]+$'),
    UNIQUE (doctor_id, profile_url),
    UNIQUE (doctor_id, profile_link_id)
);

-- One row per distinct practice combination. Missing profile links are allowed.
CREATE TABLE doctor_practices (
    practice_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doctor_id BIGINT NOT NULL,
    hospital_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    profile_link_id BIGINT,
    department VARCHAR(255),
    speciality VARCHAR(255),
    designation VARCHAR(255),
    working_at VARCHAR(255),
    appointment_contact_domestic VARCHAR(50),
    appointment_contact_international VARCHAR(50),
    emergency_contact TEXT,
    url_type TEXT,
    source_name TEXT,
    source_url TEXT,
    source_updated_at DATE,
    last_checked DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (doctor_id,hospital_id) REFERENCES doctors(doctor_id,hospital_id),
    FOREIGN KEY (branch_id,hospital_id) REFERENCES branches(branch_id,hospital_id),
    FOREIGN KEY (doctor_id,profile_link_id)
        REFERENCES doctor_profile_links(doctor_id,profile_link_id),
    UNIQUE NULLS NOT DISTINCT (doctor_id,branch_id,department,speciality,
        designation,working_at,profile_link_id,appointment_contact_domestic,
        appointment_contact_international,emergency_contact)
);

-- Qualifications belong to the doctor across all locations.
CREATE TABLE doctor_qualifications (
    qualification_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    doctor_id BIGINT NOT NULL,

    qualification VARCHAR(255) NOT NULL,
    institution VARCHAR(255),

    passing_year VARCHAR(20),

    qualification_order INTEGER NOT NULL DEFAULT 1,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_qualification_doctor
        FOREIGN KEY (doctor_id)
        REFERENCES doctors(doctor_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_doctor_qualification_order
        UNIQUE (doctor_id, qualification_order),

    CONSTRAINT chk_qualification_order
        CHECK (qualification_order > 0)
);


-- ============================================================
-- SOURCE ROWS
-- Stores original Google Sheets row data for audit/reprocessing
-- ============================================================

CREATE TABLE source_rows (
    source_row_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    import_run_sheet_id BIGINT NOT NULL,

    sheet_row_number INTEGER NOT NULL,
    sheet_sr_no VARCHAR(100),

    raw_data JSONB NOT NULL,
    hyperlinks JSONB,

    row_hash VARCHAR(128),

    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_source_row_import_sheet
        FOREIGN KEY (import_run_sheet_id)
        REFERENCES import_run_sheets(import_run_sheet_id),

    CONSTRAINT uq_source_sheet_row
        UNIQUE (import_run_sheet_id, sheet_row_number),

    CONSTRAINT chk_source_row_number
        CHECK (sheet_row_number > 0)
);


-- ============================================================
-- IMPORT ERRORS
-- Stores validation and ingestion errors
-- ============================================================

CREATE TABLE import_errors (
    import_error_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    import_run_sheet_id BIGINT NOT NULL,

    sheet_row_number INTEGER,

    error_type VARCHAR(100) NOT NULL,
    error_message TEXT NOT NULL,

    raw_data JSONB,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_import_error_sheet
        FOREIGN KEY (import_run_sheet_id)
        REFERENCES import_run_sheets(import_run_sheet_id)
);


-- ============================================================
-- ADMIN USERS
-- Admins review and approve imported changes
-- ============================================================

CREATE TABLE admin_users (
    admin_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    full_name VARCHAR(255) NOT NULL,

    email VARCHAR(255) NOT NULL UNIQUE,

    password_hash TEXT NOT NULL,

    role VARCHAR(50) NOT NULL DEFAULT 'admin',

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_admin_role
        CHECK (role IN ('admin', 'super_admin'))
);


-- ============================================================
-- CHANGE REQUESTS
-- Imported changes require admin approval
-- ============================================================

CREATE TABLE change_requests (
    change_request_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    source_sheet_id BIGINT NOT NULL,
    import_run_sheet_id BIGINT NOT NULL,

    doctor_id BIGINT,

    sheet_sr_no VARCHAR(100) NOT NULL,

    action_type VARCHAR(30) NOT NULL,

    old_data JSONB,
    new_data JSONB,

    review_status VARCHAR(30) NOT NULL DEFAULT 'pending',

    reviewed_by BIGINT,
    reviewed_at TIMESTAMPTZ,
    review_comments TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_change_request_source
        FOREIGN KEY (source_sheet_id)
        REFERENCES source_sheets(source_sheet_id),

    CONSTRAINT fk_change_request_import_sheet
        FOREIGN KEY (import_run_sheet_id, source_sheet_id)
        REFERENCES import_run_sheets(
            import_run_sheet_id,
            source_sheet_id
        ),

    CONSTRAINT fk_change_request_doctor
        FOREIGN KEY (doctor_id,source_sheet_id,sheet_sr_no)
        REFERENCES doctors(doctor_id,source_sheet_id,sheet_sr_no),

    CONSTRAINT fk_change_request_admin
        FOREIGN KEY (reviewed_by)
        REFERENCES admin_users(admin_id),

    CONSTRAINT chk_change_action
        CHECK (action_type IN ('new', 'update', 'delete')),

    CONSTRAINT chk_change_review_status
        CHECK (review_status IN (
            'pending',
            'approved',
            'rejected'
        ))
);


-- Only one pending change per doctor source identity
CREATE UNIQUE INDEX uq_pending_change_per_source_doctor
ON change_requests(source_sheet_id, sheet_sr_no)
WHERE review_status = 'pending';


-- ============================================================
-- VISITORS
-- Registered users of the doctor directory
-- ============================================================

CREATE TABLE visitors (
    visitor_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    full_name VARCHAR(255),

    phone_number VARCHAR(20) NOT NULL UNIQUE,

    email VARCHAR(255),

    consent_at TIMESTAMPTZ NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- OTP CODES
-- OTP authentication
-- Store OTP hashes, never plaintext OTP values
-- ============================================================

CREATE TABLE otp_codes (
    otp_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    phone_number VARCHAR(20) NOT NULL,

    otp_hash TEXT NOT NULL,

    purpose VARCHAR(50) NOT NULL DEFAULT 'login',

    attempts SMALLINT NOT NULL DEFAULT 0,

    expires_at TIMESTAMPTZ NOT NULL,

    verified_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_otp_attempts
        CHECK (attempts >= 0)
);


-- ============================================================
-- VISITOR SESSIONS
-- Stores hashes of generated session tokens
-- ============================================================

CREATE TABLE visitor_sessions (
    session_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    visitor_id BIGINT NOT NULL,

    token_hash TEXT NOT NULL UNIQUE,

    expires_at TIMESTAMPTZ NOT NULL,

    revoked_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_session_visitor
        FOREIGN KEY (visitor_id)
        REFERENCES visitors(visitor_id)
        ON DELETE CASCADE
);


-- ============================================================
-- SHORTLISTS
-- Visitors can shortlist doctors
-- ============================================================

CREATE TABLE shortlists (
    shortlist_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    visitor_id BIGINT NOT NULL,
    doctor_id BIGINT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_shortlist_visitor
        FOREIGN KEY (visitor_id)
        REFERENCES visitors(visitor_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_shortlist_doctor
        FOREIGN KEY (doctor_id)
        REFERENCES doctors(doctor_id)
        ON DELETE RESTRICT,

    CONSTRAINT uq_visitor_doctor_shortlist
        UNIQUE (visitor_id, doctor_id)
);


-- ============================================================
-- RELEASES
-- Approved catalog snapshots ready for production
-- ============================================================

CREATE TABLE releases (
    release_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    import_run_id BIGINT,

    release_number BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,

    rollback_of_release_id UUID REFERENCES releases(release_id),
    restored_from_release_id UUID REFERENCES releases(release_id),
    rollback_reason TEXT,
    CHECK ((rollback_of_release_id IS NULL AND restored_from_release_id IS NULL
            AND rollback_reason IS NULL) OR
           (rollback_of_release_id IS NOT NULL AND restored_from_release_id IS NOT NULL
            AND rollback_of_release_id <> restored_from_release_id
            AND release_id NOT IN (rollback_of_release_id, restored_from_release_id)
            AND NULLIF(btrim(rollback_reason),'') IS NOT NULL)),
    snapshot JSONB NOT NULL,

    checksum VARCHAR(128) NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'prepared',

    created_by BIGINT,

    approved_by BIGINT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    approved_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,

    CONSTRAINT fk_release_import
        FOREIGN KEY (import_run_id)
        REFERENCES import_runs(import_run_id),

    CONSTRAINT fk_release_creator
        FOREIGN KEY (created_by)
        REFERENCES admin_users(admin_id),

    CONSTRAINT fk_release_approver
        FOREIGN KEY (approved_by)
        REFERENCES admin_users(admin_id),

    CONSTRAINT chk_release_status
        CHECK (status IN (
            'prepared',
            'approved',
            'published',
            'failed'
        ))
);


-- ============================================================
-- VISITOR COPY RUNS
-- Independent signup batches, unrelated to catalog releases
-- ============================================================

CREATE TABLE visitor_copy_runs (
    visitor_copy_run_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    copy_batch_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    pending_payload JSONB,
    records_copied INTEGER NOT NULL DEFAULT 0,

    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    error_message TEXT,

    CONSTRAINT chk_copy_status
        CHECK (status IN (
            'pending',
            'processing',
            'completed',
            'failed'
        )),

    CONSTRAINT chk_records_copied
        CHECK (records_copied >= 0)
);


-- ============================================================
-- SCHEMA MIGRATIONS
-- Tracks database schema versions
-- ============================================================

CREATE TABLE schema_migrations (
    migration_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    migration_name VARCHAR(255) NOT NULL UNIQUE,

    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_doctors_name
ON doctors(doctor_name);

CREATE INDEX idx_practice_department ON doctor_practices(department);
CREATE INDEX idx_practice_designation ON doctor_practices(designation);

CREATE INDEX idx_doctors_hospital
ON doctors(hospital_id);

CREATE INDEX idx_doctors_active
ON doctors(is_active);


-- Branch searches
CREATE INDEX idx_branches_city
ON branches(city);

CREATE INDEX idx_branches_area
ON branches(branch_area);

CREATE INDEX idx_practice_branch ON doctor_practices(branch_id);

-- Import tracking
CREATE INDEX idx_import_runs_status
ON import_runs(status);

CREATE INDEX idx_import_run_sheets_status
ON import_run_sheets(status);

CREATE INDEX idx_source_rows_sr_no
ON source_rows(sheet_sr_no);




-- Import errors
CREATE INDEX idx_import_errors_run_sheet
ON import_errors(import_run_sheet_id);


-- Change approval
CREATE INDEX idx_change_requests_review
ON change_requests(review_status);

CREATE INDEX idx_change_requests_created
ON change_requests(created_at);


-- Visitor and authentication
CREATE INDEX idx_otp_phone_created
ON otp_codes(phone_number, created_at DESC);

CREATE INDEX idx_otp_expiry
ON otp_codes(expires_at);

CREATE INDEX idx_sessions_visitor
ON visitor_sessions(visitor_id);

CREATE INDEX idx_sessions_expiry
ON visitor_sessions(expires_at);


-- Shortlists



-- Release tracking
CREATE INDEX idx_releases_status
ON releases(status);

CREATE INDEX idx_visitor_copy_status
ON visitor_copy_runs(status);



CREATE TABLE admin_sessions (
 token_hash TEXT PRIMARY KEY, admin_id BIGINT REFERENCES admin_users ON DELETE CASCADE NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE otp_requests (
 challenge UUID PRIMARY KEY, otp_id BIGINT UNIQUE NOT NULL REFERENCES otp_codes ON DELETE CASCADE,
 full_name VARCHAR(255), consent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE visitor_events (event TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE received_messages (message_id UUID PRIMARY KEY, received_at TIMESTAMPTZ DEFAULT now());

-- Every committed signup, profile edit or shortlist mutation queues a refresh.
CREATE TABLE visitor_copy_queue (
    queue_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    visitor_id BIGINT NOT NULL REFERENCES visitors ON DELETE CASCADE,
    copy_batch_id UUID REFERENCES visitor_copy_runs(copy_batch_id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    copied_at TIMESTAMPTZ,
    CHECK (copied_at IS NULL OR copy_batch_id IS NOT NULL)
);
CREATE INDEX idx_copy_pending ON visitor_copy_queue(queue_id) WHERE copied_at IS NULL;

CREATE INDEX idx_copy_visitor ON visitor_copy_queue(visitor_id);

-- Changes and queue inserts commit together. Only the production worker sends data.
CREATE FUNCTION enqueue_visitor_refresh() RETURNS trigger LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
    IF TG_OP <> 'INSERT' THEN
        INSERT INTO visitor_copy_queue(visitor_id)
            SELECT visitor_id FROM visitors WHERE visitor_id=OLD.visitor_id;
    END IF;
    IF TG_OP = 'INSERT' OR (TG_OP='UPDATE' AND OLD.visitor_id <> NEW.visitor_id) THEN
        INSERT INTO visitor_copy_queue(visitor_id) VALUES (NEW.visitor_id);
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER queue_signup AFTER INSERT ON visitors
    FOR EACH ROW EXECUTE FUNCTION enqueue_visitor_refresh();
CREATE TRIGGER queue_profile AFTER UPDATE ON visitors
    FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*)
    EXECUTE FUNCTION enqueue_visitor_refresh();
CREATE TRIGGER queue_shortlist AFTER INSERT OR UPDATE OR DELETE ON shortlists
    FOR EACH ROW EXECUTE FUNCTION enqueue_visitor_refresh();

-- One current masked snapshot per visitor. An empty shortlist replaces the old list.
CREATE TABLE restricted_copies (
    visitor_key TEXT PRIMARY KEY,
    copy_batch_id UUID NOT NULL,
    snapshot_version BIGINT NOT NULL,
    payload JSONB NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
REVOKE ALL ON restricted_copies FROM PUBLIC;

-- One link per doctor and URL with the associated distinct locations.
CREATE VIEW active_doctor_profiles AS
SELECT p.doctor_id, l.profile_link_id, l.profile_url,
       array_agg(DISTINCT p.branch_id ORDER BY p.branch_id) AS branch_ids
FROM doctor_practices p
JOIN doctors d USING (doctor_id)
LEFT JOIN doctor_profile_links l USING (doctor_id,profile_link_id)
JOIN branches b ON b.branch_id=p.branch_id
JOIN hospitals h ON h.hospital_id=p.hospital_id
WHERE p.is_active AND d.is_active AND b.is_active AND h.is_active
GROUP BY p.doctor_id,l.profile_link_id,l.profile_url;

INSERT INTO schema_migrations(migration_name) VALUES ('001_sqiki_baseline');
COMMIT;
