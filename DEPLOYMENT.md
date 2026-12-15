# SADI Learning Hub deployment

Production runs at [sadionline.com](https://www.sadionline.com) on Vercel project `sadi-crm/lms`. Build settings are tracked in [`vercel.json`](vercel.json). The certificate release was deployed from commit `f961d01df2c60f51f6111fb4276a5376d318bdd8` ([Vercel deployment](https://vercel.com/sadi-crm/lms/8JVV9XJbeBja9CWAcEB1yLmTFgkQ)).

## Production settings

- Database: `DATABASE_URL` is the pooled Neon connection for the app. `DATABASE_URL_UNPOOLED` is the direct connection for schema changes.
- Sign-in: `JWT_SECRET` is required. Rotating it invalidates existing sessions.
- Email: configure `RESEND_API_KEY` and a verified `EMAIL_FROM`, or set `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_PORT`. `ADMIN_NOTIFY_EMAIL` controls where order notifications go.
- Payments: `PAYMENT_INSTRUCTIONS` contains the live instructions shown to customers. The existing Blob and AI integrations use `BLOB_READ_WRITE_TOKEN` and `AI_GATEWAY_API_KEY`.

Store production values in Vercel, not GitHub or `.env` files committed to the repository. Domain/DNS settings and provider integrations are managed outside Git.

## Releasing a committed revision

1. Link the checkout to the existing project and stage the production build without moving the live domain:

   ```sh
   npx vercel link --project lms --scope sadi-crm
   npx vercel deploy --prod --skip-domain --scope sadi-crm
   ```

2. Before promoting a build that needs the certificate tables, apply the [additive schema migration](prisma/sql/certificate-templates.sql) once per target database. Set `DATABASE_URL_UNPOOLED` to the direct connection for that environment before running:

   ```sh
   npx prisma db execute --schema prisma/schema.prisma --file prisma/sql/certificate-templates.sql
   ```

   This migration has already been applied to the current production database. Do not use `prisma db push` for this production rollout.

3. Promote the staged build from Vercel or run `npx vercel promote` with the deployment ID and `--scope sadi-crm`. Confirm the live homepage and [verification page](https://www.sadionline.com/verify) load. A signed-out request to `/api/learner/certificates/not-an-id/pdf` should return `401`.

4. To enable PDF downloads, a Super Admin or Programme Director must upload, preview, and activate the blank PDF and both signature images in [Certificate template](https://www.sadionline.com/admin/certificates). Those files are stored in the database, not in Git.
