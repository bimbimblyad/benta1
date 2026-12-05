import path from 'path';

/**
 * School ID photos are personal data (RA 10173), so they must never live under
 * `public/` where Next serves them to anyone who guesses the filename.
 *
 * Files are written to `<project>/private/uploads/id-photos` and streamed only
 * through `/api/id-photo/[userId]`, which checks the session first. The DB
 * column `User.idPhotoKey` keeps storing a relative key
 * (`uploads/id-photos/<file>`), not a public URL.
 */
export const ID_PHOTO_DIR = path.join(process.cwd(), 'private', 'uploads', 'id-photos');

/** Build the DB key for a stored file name. */
export function idPhotoKeyFor(fileName: string): string {
  return `uploads/id-photos/${fileName}`;
}

/**
 * Resolve a stored key to an absolute path on disk.
 * `path.basename` strips any `../` segments so a tampered key cannot escape.
 */
export function idPhotoPath(key: string): string {
  return path.join(ID_PHOTO_DIR, path.basename(key));
}
