-- Add an optional, unique username used for public profile URLs.
ALTER TABLE "User" ADD COLUMN "username" TEXT;

-- Backfill existing accounts from the email local-part.
UPDATE "User"
SET "username" = lower(regexp_replace(split_part("email", '@', 1), '[^a-zA-Z0-9]', '', 'g'))
WHERE "username" IS NULL;

-- Disambiguate any collisions with a short suffix from the user id.
UPDATE "User" u
SET "username" = u."username" || lower(substr(u.id, length(u.id) - 3))
WHERE EXISTS (
  SELECT 1 FROM "User" u2
  WHERE u2."username" = u."username" AND u2.id <> u.id
);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
