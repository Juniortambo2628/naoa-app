# Naoa

Naoa is a multi-tenant wedding planning platform: couples and wedding planners
sign up, create weddings, and get a planner dashboard plus a guest-facing
wedding website (RSVPs, seating, digital invitations, gallery, gifts and more).

- **Live:** https://naoa.okjtech.co.ke (Hestia VPS, see [DEPLOYMENT.md](DEPLOYMENT.md))

## Rights

© OKJTechnologies. All rights reserved. The code is public to read; it isn't
licensed for reuse.

## Layout

- `backend/`: Laravel 12 API (PHP 8.3)
- `frontend/`: React 19 + Vite app (planner dashboard, guest sites, later the landing pages)

## Local development

```bash
cd backend && composer install && cp .env.example .env && php artisan key:generate && php artisan migrate && php artisan serve
cd frontend && npm ci && npm run dev
```
