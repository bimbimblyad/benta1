import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Returns a single tutor profile for the booking screen.
 * `/api/tutoring/[id]` is keyed by TutorProfile.id (not User.id).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const tutor = await prisma.tutorProfile.findUnique({
      where: { id: params.id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            courseOrDept: true,
            trustScore: true,
            avatarUrl: true,
          },
        },
        availability: { orderBy: { weekday: 'asc' } },
      },
    });

    if (!tutor || tutor.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Tutor not found' }, { status: 404 });
    }

    return NextResponse.json({
      tutor: {
        ...tutor,
        subjects: Array.isArray(tutor.subjects) ? tutor.subjects : [],
      },
    });
  } catch (error) {
    console.error('Tutor GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch tutor' }, { status: 500 });
  }
}
