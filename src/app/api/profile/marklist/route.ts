import crypto from 'crypto';
import path from 'path';
import { NextResponse, connection } from 'next/server';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { consultants } from '@/server/db/schema/consultants';
import { studentMarklists, studentProfiles } from '@/server/db/schema/users';
import { getCurrentUser } from '@/server/auth/session';
import { getStudentMarklistsMeta } from '@/server/profile/marklists';
import {
  MARKLIST_ALLOWED_MIME_TYPES,
  MARKLIST_MAX_BYTES,
  MARKLIST_MAX_COUNT,
  MarklistMeta,
} from '@/lib/auth/signupSchema';

function detectFileSignature(buf: Buffer): string | null {
  if (buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return 'application/pdf';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'marklist').replace(/[^a-zA-Z0-9._-]/g, '_');
  return (base || 'marklist').slice(0, 120);
}

function defaultMarklistNameFromFile(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return (withoutExt || 'Marklist').slice(0, 100);
}

async function resolveAuthorizedStudentId(
  currentUser: { id: string; role: string },
  requestedStudentId: string | null
): Promise<{ studentId: string } | { error: string; status: number }> {
  const targetStudentId = requestedStudentId?.trim() || currentUser.id;

  if (targetStudentId === currentUser.id && currentUser.role === 'student') {
    return { studentId: targetStudentId };
  }

  if (currentUser.role === 'admin') {
    return { studentId: targetStudentId };
  }

  if (currentUser.role === 'consultant') {
    const [consultant] = await db
      .select({ id: consultants.id })
      .from(consultants)
      .where(eq(consultants.userId, currentUser.id))
      .limit(1);

    if (!consultant) {
      return { error: 'Forbidden', status: 403 };
    }

    const [assignedProfile] = await db
      .select({ id: studentProfiles.id })
      .from(studentProfiles)
      .where(
        and(
          eq(studentProfiles.userId, targetStudentId),
          eq(studentProfiles.assignedConsultantId, consultant.id)
        )
      )
      .limit(1);

    if (!assignedProfile) {
      return { error: 'Forbidden: student is not assigned to you.', status: 403 };
    }

    return { studentId: targetStudentId };
  }

  return { error: 'Forbidden', status: 403 };
}

async function syncProfileLatestMarklist(userId: string, now: string) {
  const [latest] = await db
    .select({
      fileName: studentMarklists.fileName,
      mimeType: studentMarklists.mimeType,
      sizeBytes: studentMarklists.sizeBytes,
      createdAt: studentMarklists.createdAt,
    })
    .from(studentMarklists)
    .where(eq(studentMarklists.userId, userId))
    .orderBy(desc(studentMarklists.createdAt))
    .limit(1);

  const [existingProfile] = await db
    .select({ id: studentProfiles.id })
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  const metadataUpdates = {
    marklistFileName: latest?.fileName ?? null,
    marklistMimeType: latest?.mimeType ?? null,
    marklistSizeBytes: latest?.sizeBytes ?? null,
    marklistUploadedAt: latest?.createdAt ?? null,
    updatedAt: now,
  };

  if (existingProfile) {
    await db
      .update(studentProfiles)
      .set(metadataUpdates)
      .where(eq(studentProfiles.id, existingProfile.id));
  } else if (latest) {
    await db.insert(studentProfiles).values({
      id: crypto.randomUUID(),
      userId,
      createdAt: now,
      ...metadataUpdates,
    });
  }
}

export async function GET(req: Request) {
  try {
    await connection();
  } catch {
    // Unit test runner outside request scope
  }

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const url = new URL(req.url);
    const requestedStudentId = url.searchParams.get('studentId');
    const marklistId = url.searchParams.get('marklistId')?.trim() || null;
    const download = url.searchParams.get('download') === '1';

    const authCheck = await resolveAuthorizedStudentId(user, requestedStudentId);
    if ('error' in authCheck) {
      return NextResponse.json({ success: false, error: authCheck.error }, { status: authCheck.status });
    }

    const [doc] = marklistId
      ? await db
          .select()
          .from(studentMarklists)
          .where(
            and(
              eq(studentMarklists.id, marklistId),
              eq(studentMarklists.userId, authCheck.studentId)
            )
          )
          .limit(1)
      : await db
          .select()
          .from(studentMarklists)
          .where(eq(studentMarklists.userId, authCheck.studentId))
          .orderBy(desc(studentMarklists.createdAt))
          .limit(1);

    if (!doc) {
      return NextResponse.json({ success: false, error: 'Marklist not found' }, { status: 404 });
    }

    const fileBuffer = Buffer.from(doc.contentBase64, 'base64');
    const disposition = download ? 'attachment' : 'inline';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': doc.mimeType,
        'Content-Length': String(fileBuffer.length),
        'Content-Disposition': `${disposition}; filename="${sanitizeFileName(doc.fileName)}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Marklist fetch error:', error);
    return NextResponse.json({ success: false, error: 'Failed to retrieve marklist' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const formData = await req.formData();

    // Support both multiple (`files` + `marklistNames`) and single (`file` + `marklistName`) uploads
    const multiFiles = formData
      .getAll('files')
      .filter((entry): entry is File => entry instanceof File);
    const singleFile = formData.get('file');
    const filesToProcess: File[] =
      multiFiles.length > 0
        ? multiFiles
        : singleFile instanceof File
          ? [singleFile]
          : [];

    if (filesToProcess.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Please select at least one marklist file to upload.' },
        { status: 400 }
      );
    }

    const multiNames = formData.getAll('marklistNames').map((v) => String(v ?? '').trim());
    const singleName = String(formData.get('marklistName') ?? '').trim();

    const existingList = await getStudentMarklistsMeta(user.id);
    if (existingList.length + filesToProcess.length > MARKLIST_MAX_COUNT) {
      return NextResponse.json(
        {
          success: false,
          error: `You can upload up to ${MARKLIST_MAX_COUNT} marklists total.`,
        },
        { status: 400 }
      );
    }

    const preparedItems: Array<{
      id: string;
      marklistName: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      contentBase64: string;
      createdAt: string;
    }> = [];

    const baseTime = Date.now();
    for (let i = 0; i < filesToProcess.length; i++) {
      const file = filesToProcess[i];
      if (file.size <= 0) {
        return NextResponse.json(
          { success: false, error: `Uploaded file "${file.name}" is empty.` },
          { status: 400 }
        );
      }
      if (file.size > MARKLIST_MAX_BYTES) {
        return NextResponse.json(
          { success: false, error: `"${file.name}" exceeds the 5 MB limit.` },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const detectedMime = detectFileSignature(buffer);
      if (
        !detectedMime ||
        !MARKLIST_ALLOWED_MIME_TYPES.includes(detectedMime as (typeof MARKLIST_ALLOWED_MIME_TYPES)[number])
      ) {
        return NextResponse.json(
          {
            success: false,
            error: `"${file.name}" is invalid. Only PDF, JPG, PNG, or WEBP files are allowed.`,
          },
          { status: 400 }
        );
      }

      const cleanFileName = sanitizeFileName(file.name);
      const rawLabel =
        multiNames[i] ||
        (filesToProcess.length === 1 ? singleName : '') ||
        defaultMarklistNameFromFile(file.name);
      const cleanLabel = rawLabel.slice(0, 100);
      const timestamp = new Date(baseTime + i).toISOString();

      preparedItems.push({
        id: crypto.randomUUID(),
        marklistName: cleanLabel,
        fileName: cleanFileName,
        mimeType: detectedMime,
        sizeBytes: buffer.length,
        contentBase64: buffer.toString('base64'),
        createdAt: timestamp,
      });
    }

    const now = new Date().toISOString();
    await db.insert(studentMarklists).values(
      preparedItems.map((item) => ({
        id: item.id,
        userId: user.id,
        marklistName: item.marklistName,
        fileName: item.fileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        contentBase64: item.contentBase64,
        createdAt: item.createdAt,
        updatedAt: item.createdAt,
      }))
    );

    await syncProfileLatestMarklist(user.id, now);
    const marklists = await getStudentMarklistsMeta(user.id);
    const uploadedMeta: MarklistMeta[] = preparedItems.map((item) => ({
      id: item.id,
      marklistName: item.marklistName,
      fileName: item.fileName,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      uploadedAt: item.createdAt,
    }));

    return NextResponse.json({
      success: true,
      marklist: uploadedMeta[uploadedMeta.length - 1],
      uploaded: uploadedMeta,
      marklists,
    });
  } catch (error) {
    console.error('Marklist upload error:', error);
    return NextResponse.json({ success: false, error: 'Failed to upload marklist' }, { status: 500 });
  }
}

const renameMarklistSchema = z.object({
  marklistId: z.string().min(1),
  marklistName: z.string().trim().min(1, 'Please enter a marklist name').max(100),
});

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = renameMarklistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid marklist name' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const updated = await db
      .update(studentMarklists)
      .set({ marklistName: parsed.data.marklistName, updatedAt: now })
      .where(
        and(
          eq(studentMarklists.id, parsed.data.marklistId),
          eq(studentMarklists.userId, user.id)
        )
      )
      .returning({ id: studentMarklists.id });

    if (updated.length === 0) {
      return NextResponse.json({ success: false, error: 'Marklist not found' }, { status: 404 });
    }

    const marklists = await getStudentMarklistsMeta(user.id);
    return NextResponse.json({ success: true, marklists });
  } catch (error) {
    console.error('Marklist rename error:', error);
    return NextResponse.json({ success: false, error: 'Failed to rename marklist' }, { status: 500 });
  }
}

export async function DELETE(req?: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please log in.' }, { status: 401 });
    }

    let marklistId: string | null = null;
    if (req) {
      const url = new URL(req.url);
      marklistId = url.searchParams.get('marklistId')?.trim() || null;
    }

    const now = new Date().toISOString();
    if (marklistId) {
      await db
        .delete(studentMarklists)
        .where(
          and(eq(studentMarklists.id, marklistId), eq(studentMarklists.userId, user.id))
        );
    } else {
      await db.delete(studentMarklists).where(eq(studentMarklists.userId, user.id));
    }

    await syncProfileLatestMarklist(user.id, now);
    const marklists = await getStudentMarklistsMeta(user.id);

    return NextResponse.json({ success: true, marklists });
  } catch (error) {
    console.error('Marklist delete error:', error);
    return NextResponse.json({ success: false, error: 'Failed to remove marklist' }, { status: 500 });
  }
}
