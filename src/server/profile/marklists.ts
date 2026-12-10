import { asc, eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { studentMarklists } from '@/server/db/schema/users';
import { MarklistMeta } from '@/lib/auth/signupSchema';

/** Returns marklist metadata (excluding base64 file bytes) for a student. */
export async function getStudentMarklistsMeta(userId: string): Promise<MarklistMeta[]> {
  const rows = await db
    .select({
      id: studentMarklists.id,
      marklistName: studentMarklists.marklistName,
      fileName: studentMarklists.fileName,
      mimeType: studentMarklists.mimeType,
      sizeBytes: studentMarklists.sizeBytes,
      uploadedAt: studentMarklists.createdAt,
    })
    .from(studentMarklists)
    .where(eq(studentMarklists.userId, userId))
    .orderBy(asc(studentMarklists.createdAt));

  return rows;
}
