-- Additive rollout. Apply with prisma db execute against the direct connection.
BEGIN;

CREATE TABLE IF NOT EXISTS "CertificateTemplate" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "pdf" BYTEA NOT NULL,
  "director" BYTEA NOT NULL,
  "administration" BYTEA NOT NULL,
  "font" BYTEA,
  "layout" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "CertificateTemplate_createdAt_id_idx"
  ON "CertificateTemplate" ("createdAt", "id");

ALTER TABLE "Certificate"
  ADD COLUMN IF NOT EXISTS "templateId" TEXT
  CONSTRAINT "Certificate_templateId_fkey"
  REFERENCES "CertificateTemplate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Certificate_templateId_idx" ON "Certificate" ("templateId");

COMMIT;
