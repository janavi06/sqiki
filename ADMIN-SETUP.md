# Sqiki admin setup • development

Extract to a temporary directory first. Review database/migrations/002_admin_workflow.sql and the backend files. Back up your project and sqiki_dev before applying. Merge backend and database into C:\sqiki-new. Keep .env and the original 001_sqiki_baseline.sql unchanged.

1. In PowerShell open C:\sqiki-new\backend. Use APP_ENV=development and your existing database configuration. Stop the current backend.
2. Run npm run migrate -- --preview. Expect Target development sqiki_dev, Already applied 001_sqiki_baseline and Pending 002_admin_workflow. If the target differs or baseline is pending, stop. If both are applied, skip step 3.
3. Run npm run migrate. Repeat the preview to confirm both are applied.
4. Run npm run dev. In a second backend terminal, run npm run admin only if you need a first super admin. Run node scripts/checkAdmin.mjs to test a separate session. The first and final 401 responses are expected. Never share your password.
5. With the frontend running, open http://127.0.0.1:3000/admin/login.

The new migration adds five tables. Existing catalog and account data stay in place. No Google Sheet, import or production action runs. The new tables are storage only. The current release service does not enforce the publishing lock or staging verification yet. Do not publish with this partial update. The workflow migration is skipped in production.
