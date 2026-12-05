import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { detectDocumentType, detectImageType } from '@/lib/fileSignatures';
import { storeUpload } from '@/lib/storage';

// fileKey is generated server-side after the upload, so it must not be part of
// the client payload (it used to be required and made every upload fail).
const createMaterialSchema = z.object({
  title: z.string().min(3).max(100),
  subject: z.string().min(1).max(50),
});

function generateFileName(ext: string): string {
  const timestamp = Date.now();
  const random = crypto.randomBytes(8).toString('hex');
  return `material-${timestamp}-${random}${ext}`;
}

async function addWatermark(fileBuffer: Buffer, fileName: string, uploaderName: string): Promise<Buffer> {
  const ext = path.extname(fileName).toLowerCase();

  if (ext === '.pdf') {
    // For PDF, we'd use pdf-lib in real implementation
    // For now, return original buffer (watermarking would be done in a worker)
    return fileBuffer;
  }

  if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    try {
      const meta = await sharp(fileBuffer).metadata();
      const width = Math.max(1, Math.min(meta.width ?? 400, 400));
      const height = Math.max(1, Math.round(width / 4));
      const fontSize = Math.max(6, Math.round(width / 25));

      const escapeXml = (value: string) =>
        value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

      const watermarkText = escapeXml(
        `${uploaderName} - e-benTAU - ${new Date().toLocaleDateString()}`
      );
      const watermarkSvg = `
        <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
          <text x="${width / 2}" y="${height / 2}" font-family="Arial" font-size="${fontSize}" fill="rgba(0,0,0,0.3)" text-anchor="middle" dominant-baseline="middle" transform="rotate(-30, ${width / 2}, ${height / 2})">
            ${watermarkText}
          </text>
        </svg>
      `;

      return await sharp(fileBuffer)
        .composite([{
          input: Buffer.from(watermarkSvg),
          tile: true,
          blend: 'over',
        }])
        .toBuffer();
    } catch (error) {
      // Watermarking is cosmetic: never fail the upload because of it.
      console.error('Material watermark error:', error);
      return fileBuffer;
    }
  }

  return fileBuffer;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user ? (session.user as any).id : null;

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const materials = await prisma.material.findMany({
      where: { status: 'ACTIVE' },
      include: {
        owner: { select: { fullName: true, trustScore: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ materials });
  } catch (error) {
    console.error('Materials GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch materials' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to upload materials' }, { status: 403 });
    }

    const formData = await request.formData();

    const body = {
      title: String(formData.get('title') || ''),
      subject: String(formData.get('subject') || ''),
    };

    const parsed = createMaterialSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { title, subject } = parsed.data;
    const userId = (session.user as any).id;
    const uploaderName = (session.user as any).name;

    const fileEntry = formData.get('file');
    const uploadedFile = fileEntry instanceof File && fileEntry.size > 0 ? fileEntry : null;

    if (!uploadedFile) {
      return NextResponse.json({ error: 'File is required' }, { status: 400 });
    }

    if (uploadedFile.size > 25 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be 25MB or less' }, { status: 400 });
    }

    // Verify the real file bytes and pick an extension from the detected type.
    const fileBuffer = Buffer.from(await uploadedFile.arrayBuffer());
    const imageType = detectImageType(fileBuffer);
    const documentType = imageType ? null : detectDocumentType(fileBuffer);

    let ext: string;
    if (imageType === 'image/png') ext = '.png';
    else if (imageType === 'image/webp') ext = '.webp';
    else if (imageType === 'image/jpeg') ext = '.jpg';
    else if (documentType === 'application/pdf') ext = '.pdf';
    else if (documentType?.includes('presentation')) ext = '.pptx';
    else if (documentType === 'application/vnd.ms-powerpoint') ext = '.ppt';
    else if (documentType?.includes('wordprocessingml')) ext = '.docx';
    else if (documentType === 'application/msword') ext = '.doc';
    else {
      return NextResponse.json(
        { error: 'Only PDF, DOC/DOCX, PPT/PPTX, JPEG, PNG, or WebP files are allowed' },
        { status: 400 }
      );
    }

    const originalFileName = generateFileName(ext);

    // Add watermark
    const watermarkedBuffer = await addWatermark(fileBuffer, originalFileName, uploaderName || 'e-benTAU');

    // Save watermarked version and the original for reference.
    const watermarkedFileName = `watermarked-${originalFileName}`;
    const contentType = imageType || documentType || 'application/octet-stream';
    const [fileKey, watermarkedKey] = await Promise.all([
      storeUpload('materials', originalFileName, fileBuffer, contentType),
      storeUpload('materials', watermarkedFileName, watermarkedBuffer, contentType),
    ]);

    const material = await prisma.material.create({
      data: {
        ownerId: userId,
        title,
        subject,
        fileKey,
        watermarkedKey,
        status: 'ACTIVE',
      },
      include: {
        owner: { select: { fullName: true, trustScore: true, avatarUrl: true } },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        action: 'MATERIAL_UPLOADED',
        entityType: 'Material',
        entityId: material.id,
        metaJson: { title, subject, fileName: originalFileName },
      },
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch (error) {
    console.error('Material POST error:', error);
    return NextResponse.json({ error: 'Failed to upload material' }, { status: 500 });
  }
}