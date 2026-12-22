# Sqiki phone login update

Stop the local servers. Back up your existing project, then merge the backend and frontend folders into C:\sqiki-new, replacing the matching source files. Keep your existing .env and .env.local files. There are no new dependencies or database migrations for the 001_sqiki_baseline database.

For local testing without SMS, add LOCAL_OTP_TERMINAL=true to backend/.env only on your private laptop with APP_ENV=development and NODE_ENV=development. Use a test phone number. The backend terminal prints a random, expiring code. Never share logs, enable this on a shared host or commit .env. Remove that line and restart to disable terminal codes. With this option off, SMS requires the existing gateway configuration. MSG91 setup is deferred.

Run npm run dev in each folder in separate terminals. Open http://127.0.0.1:3000. Click Log in / Register, provide a 10-digit number and request a code. The same form works for first and returning visitors. After verification, try saving and removing a doctor. To test guest behavior, log out, click a doctor's Shortlist button and verify. Closing the card instead cancels that save. Use the saved count on the directory or the home page footer to open your shortlist. You need at least one approved doctor for this test.
