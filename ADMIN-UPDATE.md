# Sqiki admin update for the existing development installation

1. Stop both development servers. Back up the project and sqiki_dev. Keep your own backend/.env, frontend/.env.local and Google service account file private.
2. Extract the ZIP into C:\sqiki-final so the included backend, frontend and database folders merge with the existing folders. Replace matching code files. Do not copy example environment values over your existing values.
3. In PowerShell run the following in the backend folder.

    npm ci
    npm test
    npm run dev

4. In another PowerShell window run the following in the frontend folder.

    npm ci
    npm run dev

5. Open http://127.0.0.1:3000/admin/login with your existing admin account. Confirm the Development label. The backend should use sqiki_dev. This update assumes migrations 001 and 002 are already installed. No reset or import is needed to see the new admin panel.
6. Hospitals shows the registered tabs. Leave Apollo connected. Imports shows previous runs. When ready, sync Apollo only. The previous report stays in history. Open View issues on the latest run. Correct conflicts in the sheet, keep serial numbers stable, and sync again. Check qualification warnings against the original source.
7. In Changes compare proposals. Select individual doctors or one page at a time. Approval changes your local database. Check the directory and branch links before proceeding with larger batches.
8. Releases lets you prepare and inspect a snapshot. Check the actual website before confirming. Development cannot publish. Use isolated staging and production infrastructure for deployment. Test rollback with dummy data first. After rollback correct the sheet, sync, approve and recheck before publishing again.

The included source contains no local environment files or downloaded sheet records. Use your existing MSG91_AUTH_KEY and MSG91_SMS_TEMPLATE_ID in the backend only.
