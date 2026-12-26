# Deploying Naoa to the VPS

Naoa runs at **naoa.okjtech.co.ke** on the Hestia VPS (`<the server’s IP>`, user `dev`)
and deploys with the OKJT deploy kit (`Juniortambo2628/OKJT`, `deploy-kit/`). The
Laravel API (`backend/`) and the React app (`frontend/`) ship together as one
release on one domain; the kit builds `frontend/` and copies it into
`backend/public/`.


Commands are labelled by where they run: **root** (`ssh vps1`), **dev**
(`ssh vps1`, then `su - dev`) or **PC** (your Windows machine).

## 1. Domain and database (Hestia panel, as root/admin)

1. Web → Add Web Domain → `naoa.okjtech.co.ke` under user **dev** (no aliases needed).
2. DB → Add Database under **dev**: e.g. database `dev_naoa`, user `dev_naoa`, a strong password.
   Note both exactly as `v-list-databases dev` prints them.

## 2. Provision the site (root)

```bash
bash /root/new-site.sh laravel naoa.okjtech.co.ke naoa
```

Creates `/home/dev/web/naoa.okjtech.co.ke/private/naoa/{releases,shared}`, `shared/.env`,
`shared/storage`, and points `public_html` at the live release.

## 3. Secrets (PC, PowerShell)

```powershell
# Shared VPS secrets (VPS_HOST, VPS_PORT, VPS_USER, VPS_SSH_KEY, VPS_KNOWN_HOSTS)
.\deploy-kit\local\set-vps-secrets.ps1 -Repos Juniortambo2628/naoa-app
```

Then in GitHub → Naoa → Settings → Secrets and variables → Actions:

- **`PROD_ENV`** (secret): the whole production `.env` for `backend/`. Start from `backend/.env.example`; at least:

  ```dotenv
  APP_NAME=Naoa
  APP_ENV=staging            # production once SSL is on (step 7)
  APP_KEY=base64:...         # php artisan key:generate --show
  APP_DEBUG=false
  APP_URL=https://naoa.okjtech.co.ke
  FRONTEND_URL=https://naoa.okjtech.co.ke
  SANCTUM_STATEFUL_DOMAINS=naoa.okjtech.co.ke

  DB_CONNECTION=mysql
  DB_HOST=127.0.0.1
  DB_PORT=3306
  DB_DATABASE=dev_naoa
  DB_USERNAME=dev_naoa
  DB_PASSWORD=...

  QUEUE_CONNECTION=database
  QUEUE_VIA_SCHEDULER=false  # the kit runs a PM2 queue worker
  NAOA_HOLDING_PAGE=true     # "coming soon" until launch

  MAIL_MAILER=smtp           # sending service still to be chosen

  # Google sign-in (optional; hide the button by leaving these empty).
  # Google Cloud Console → OAuth 2.0 Client → Authorized redirect URI:
  #   https://naoa.okjtech.co.ke/api/auth/google/callback
  GOOGLE_CLIENT_ID=
  GOOGLE_CLIENT_SECRET=
  ```

- **`FRONTEND_ENV`** (secret, optional): build-time values for the React app, e.g.
  `VITE_API_URL=/api` (the default) and any `VITE_PUSHER_*` keys.
  For the Google button also set `VITE_GOOGLE_CLIENT_ID` (same value as backend).

## 4. First deploy

GitHub → Naoa → Actions → **Deploy** → Run workflow (on `main`). The run builds,
uploads a release, migrates, switches `current`, starts PM2 `naoa-queue` and
`naoa-scheduler`, and checks `https://naoa.okjtech.co.ke/up` through the server's
own IP — so it passes before DNS points at the VPS.

### Your Naoa admin account (dev, once)

```bash
cd ~/web/naoa.okjtech.co.ke/private/naoa/current
NAOA_ADMIN_EMAIL=you@okjtech.co.ke NAOA_ADMIN_PASSWORD='a long password' php artisan db:seed --class=AdminUserSeeder --force
```

This account is Naoa staff (it can run backups). It belongs to no wedding: couples and planners get their own accounts when their wedding is created.

### Check the server (dev)

```bash
cd ~/web/naoa.okjtech.co.ke/private/naoa/current
php artisan naoa:preflight --mail=you@okjtech.co.ke
```

It checks the app key, database and migrations, storage and the uploads link,
mail (and sends a test email), the queue worker and scheduler, backups,
Paystack keys, and that `/up` answers. Each line is OK, WARN or FAIL; fix every
FAIL. Before DNS points here, "Site reachable" is a WARN — that's expected.

## 5. Test before DNS (PC)

Add `<the server’s IP> naoa.okjtech.co.ke` to `C:\Windows\System32\drivers\etc\hosts`,
open the site, then remove the line.

## 6. DNS (cPanel)

cPanel → Zone Editor → `okjtech.co.ke` → add an **A** record
`naoa` → `<the server’s IP>` (or edit the existing one). Wait for it to resolve.

## 7. SSL and production

1. Hestia → Web → `naoa.okjtech.co.ke` → enable SSL, Let's Encrypt, Force HTTPS.
2. Set `APP_ENV=production` in `PROD_ENV` and redeploy.
3. Run `php artisan naoa:preflight` again: no FAILs, and the only WARN left
   should be the holding page. Then set `NAOA_HOLDING_PAGE=false` in
   `PROD_ENV` and redeploy to open the site.

## 8. Automatic deploys

GitHub → Naoa → Settings → Secrets and variables → Actions → **Variables** →
add `DEPLOY_ENABLED` = `true`. From then on every green CI run on `main` deploys.
An older version is left out when a newer one has already passed CI; a run started
by hand always deploys.

## 9. Payments (Paystack), when prices are set

Until then `NAOA_BILLING_ENABLED=false`: early access, every account free and unlimited.

1. Set the plans' prices and limits in `backend/config/naoa.php` (`billing.plans`; prices can also come from `NAOA_PRICE_*`).
2. Paystack dashboard → Settings → API Keys & Webhooks:
   - copy the **test** secret and public keys first (`sk_test_…`, `pk_test_…`);
   - **Webhook URL:** `https://naoa.okjtech.co.ke/api/paystack/webhook`.
3. In `PROD_ENV` add `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `NAOA_CURRENCY=KES` and `NAOA_BILLING_ENABLED=true`; redeploy.
4. Buy a plan with a [Paystack test card](https://paystack.com/docs/payments/test-payments/) or test M-Pesa number, check the plan and the receipt email, then swap in the **live** keys.

## Rollback (dev)

```bash
cd ~/web/naoa.okjtech.co.ke/private/naoa
ls releases                     # pick the previous release
ln -sfn "$PWD/releases/<previous>" current.new && mv -Tf current.new current
sudo -n systemctl reload php8.3-fpm && pm2 restart naoa-queue naoa-scheduler
```

Migrations are not rolled back.
