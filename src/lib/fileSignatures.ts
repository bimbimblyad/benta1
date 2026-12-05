/**
 * File type validation by magic bytes.
 *
 * Browsers let a sender claim any MIME type, so `file.type` / a multipart
 * Content-Type header is never proof of what the bytes actually are. Every
 * upload path must verify the real signature before trusting or storing it.
 */
export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';
export type VideoType = 'video/mp4' | 'video/webm' | 'video/quicktime';

export function detectImageType(buffer: Buffer): ImageType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export type DocumentType =
  | 'application/pdf'
  | 'application/msword'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  | 'application/vnd.ms-powerpoint'
  | 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/**
 * Detect a study-material document by its real bytes. Word/PowerPoint files
 * share the ZIP (OOXML) or OLE container signatures, so we only verify the
 * container here — enough to reject renamed executables and arbitrary files.
 */
export function detectDocumentType(buffer: Buffer): DocumentType | null {
  if (buffer.length >= 5 && buffer.toString('ascii', 0, 5) === '%PDF-') {
    return 'application/pdf';
  }
  // OOXML (docx/pptx): ZIP container
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 && buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
      (buffer[2] === 0x05 && buffer[3] === 0x06) ||
      (buffer[2] === 0x07 && buffer[3] === 0x08))
  ) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  // Legacy OLE (doc/ppt)
  if (
    buffer.length >= 8 &&
    buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0 &&
    buffer[4] === 0xa1 && buffer[5] === 0xb1 && buffer[6] === 0x1a && buffer[7] === 0xe1
  ) {
    return 'application/msword';
  }
  return null;
}

export function detectVideoType(buffer: Buffer): VideoType | null {
  if (buffer.length < 12) return null;
  const at = (start: number, end: number) => buffer.toString('ascii', start, end);

  // ISO base media files (MP4 / MOV): ....ftyp<brand>
  if (at(4, 8) === 'ftyp') {
    const brand = at(8, 12);
    if (brand === 'qt  ') return 'video/quicktime';
    return 'video/mp4';
  }
  // Matroska / WebM
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return 'video/webm';
  }
  return null;
}

/** Read only the first bytes of a file — enough for signature checks. */
export async function readFileSignature(filePath: string, bytes = 16): Promise<Buffer> {
  const { open } = await import('fs/promises');
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(bytes);
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}
