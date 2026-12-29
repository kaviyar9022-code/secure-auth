SecureAuth - how to run (Mac)

1. MongoDB start:   brew services start mongodb-community
2. Stop the old server (Ctrl+C).
3. In this folder:  npm install
4.                  npm start
5. Open:            http://localhost:3000

OTP appears in the terminal (demo only, no email is sent).
Admin: register first, then run:  npm run make-admin your@email.com

Security: bcrypt password hashing, JWT in httpOnly cookie, hashed OTP with
5 minute expiry and 5 attempts, server-side sessions, role-based access,
rate limiting, Helmet headers, input type checks.
