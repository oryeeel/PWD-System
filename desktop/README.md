# Windows desktop app

Install `PWD-Information-System-Setup-1.0.0.exe` on each Windows x64 workstation.
Open **PWD Information System** from the Start menu and enter the office server's
HTTPS address. Use **Connection → Office server settings** to change it later.
The installed client opens the registry in its own window and remembers the
connection and verified admin profile for that Windows user. The office server
serves the React interface and API, so updates to registry screens can be made
centrally.

## Office server

1. Use one always-on office machine with a stable LAN address or DNS name. Install
   Node.js and MongoDB on that machine. Configure the database as a replica set
   so audit log transactions work, and bind MongoDB to loopback. A single-node
   replica set is enough for a pilot. Use a database account and keep the URI
   and backups on the server. [MongoDB replica set instructions](https://www.mongodb.com/docs/manual/tutorial/convert-standalone-to-replica-set/)
2. Copy `backend/.env.example` to `backend/.env` on the office server and configure
   it with the local replica set URI, two separate secrets for `SESSION_SECRET`
   and `AUDIT_LOG_HMAC_KEY`, and the initial administrator settings. Use these
   settings, with your actual office hostname:

   ```dotenv
   NODE_ENV=production
   SERVER_AUTH=true
   BIND_HOST=127.0.0.1
   PORT=8081
   APP_ORIGIN=https://pwd.office.example
   ```

   Keep the audit key when restoring existing signed logs. Restore any data you
   need into the office database before staff start entering records there.
3. Prepare the server from the repository root in PowerShell. Download
   dependencies and build while internet is available.

   ```powershell
   npm --prefix backend ci
   npm --prefix pwd-information-frontend ci --include=dev
   $env:VITE_SERVER_AUTH = 'true'
   $env:VITE_API_URL = ''
   npm --prefix pwd-information-frontend run build
   Remove-Item Env:VITE_SERVER_AUTH, Env:VITE_API_URL
   npm --prefix backend start
   ```

4. Terminate HTTPS at a reverse proxy on the office server. For example, Caddy
   can use your office hostname and local CA with this configuration:

   ```caddyfile
   pwd.office.example {
     tls internal
     reverse_proxy 127.0.0.1:8081
   }
   ```

   Point office DNS at the server and have office IT distribute the verified
   root CA certificate to staff PCs. Allow inbound HTTPS from the office network.
   Run MongoDB, the Node app, and the reverse proxy as persistent services on the
   office machine. [Caddy local TLS configuration](https://caddyserver.com/docs/caddyfile/directives/tls)
5. Install the desktop client on two PCs. Verify sign-in and shared records
   with sample data, then disconnect the WAN and repeat while keeping the office
   LAN connected. First-time Admin MFA and password recovery currently use email.
   Verify the Admin desktop profile while mail is available, or provide a mail
   service reachable on the LAN. SMS and the embedded Google Maps still require
   internet.

## Build the installer again

From the repository root on Windows:

```powershell
npm --prefix desktop ci
npm --prefix desktop run dist
```

The unsigned, self-contained installer is in `desktop/dist`. Workstations do
not need a separate Node.js installation. For a local development smoke test,
run `npm --prefix desktop start` and enter `http://localhost:5173` with the
development frontend and backend running.
