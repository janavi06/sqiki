# Sqiki • Local setup

Use Node 24 and PostgreSQL 17. Extract into a fresh folder, for example C:\sqiki-new. Keep your working folder and existing sqiki_dev. Stop old servers that use ports 3000 and 4000.

## 1. Backend

Copy your current backend .env privately into the new backend directory. If starting fresh, copy .env.example to .env and fill in the DB settings. Use either DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME or DATABASE_URL. The URL takes precedence. Use APP_ENV=development, WEB_ORIGIN=http://127.0.0.1:3000 and PORT=4000. Keep the Google JSON outside the project.

In PowerShell run each line separately.

    cd C:\sqiki-new\backend
    npm ci
    npm test
    npm run dev

Visit http://127.0.0.1:4000/health. The app never migrates, imports or seeds at startup. Existing 001_sqiki_baseline users should skip migration. For an empty database only, npm run migrate applies database/migrations/001_sqiki_baseline.sql. It skips an existing baseline by name, without certifying that every column matches. Never drop the old database to resolve a mismatch.

## 2. Frontend in a second terminal

    cd C:\sqiki-new\frontend
    Copy-Item .env.example .env.local
    npm ci
    npm run dev

Open http://127.0.0.1:3000 and /doctors. Keep 127.0.0.1 on both sides. The directory starts empty until records are approved. The registration prompt appears once per browser session after 20 seconds on the directory. Phone signup uses +91 and OTP. Shortlists sync after login.

## 3. Admin and Sheets when ready

In a third backend terminal, npm run admin creates a super admin. Skip if you already have a compatible account. Open http://127.0.0.1:3000/admin/login. This bundle uses /api for all calls, including /api/admin/auth/login, me and logout. Use this frontend and backend together. Browser writes require matching Origin and X-Sqiki set to 1.

Set GOOGLE_APPLICATION_CREDENTIALS and GOOGLE_SPREADSHEET_ID in backend/.env. Give the service account Viewer access. Restart the backend after changes.

    npm run sheets
    npm run preview-doctors
    npm run discover

These are read-only. Preview exit code 2 means validation errors. Check serial conflicts with the client. When ready, npm run discover -- --register registers eligible hospital tabs and hospital names from trimmed tab titles. This writes source metadata only. Keep original title spaces in source mappings. A tab rename needs a mapping update before another import.

In Admin > Imports select a source. Review warnings and pending changes. Approve only checked entries in Changes. Up to 200 can be selected together. Rejected or stale proposals may need a fresh import. A missing doctor generates a warning and is never automatically removed. Approval updates the current environment. Public requests read PostgreSQL only.

Doctor identity uses spreadsheet, numeric tab ID and serial. One doctor belongs to one hospital. Different designations remain separate practices. A shared URL is stored once per doctor. Missing links keep their practice row. No doctor dataset is bundled. The home banners are local design assets. Articles are hidden unless supplied by an additional content feed.

## 4. Before deployment

Use separate databases, environment settings and builds for each environment. Set SQIKI_ENV and NEXT_PUBLIC_API_URL before npm run build. Use npm start for both services behind HTTPS on the same site. The servers listen on loopback. Set APP_ENV=production and SQIKI_ENV=production for public deployment. Admin access is limited to development and staging. Hosting, proxy configuration, scheduled jobs, backup restoration and uptime alerts remain deployment tasks.

- OTP requires a gateway accepting HTTPS POST JSON {phone, code} with bearer SMS_TOKEN at SMS_URL. Set a random OTP_SECRET of at least 32 characters. No fixed code or SMS provider account is included.
- Set a separate random RELEASE_SECRET shared by staging and production, and PRODUCTION_URL on staging. A super admin prepares an approved snapshot and explicitly publishes it from staging. To roll back, prepare a previous published release and publish the new snapshot. Keep the same production database and release history. Test on isolated deployments first.
- Set independent random COPY_SECRET on both servers and COPY_MASK_SECRET only on production, each at least 32 characters. Set STAGING_URL on production. Schedule npm run copy on production. Each invocation processes a batch of up to 50 queue entries. Staging receives masked profile fingerprints and replacement shortlists, never credentials or full contact details. Schedule npm run cleanup separately.
- No live SMS, Google account, hosting or backup configuration ships with the code. Keep secrets outside version control.
