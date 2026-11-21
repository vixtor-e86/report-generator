import { NextResponse } from 'next/server';
import { uploadFileToR2 } from '@/lib/r2';

export const dynamic = 'force-dynamic';

const EXTENSION_MIME_MAP = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xls: 'application/vnd.ms-excel',
  csv: 'text/csv',
  txt: 'text/plain',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif'
};

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = formData.get('folder') || 'uploads';

    if (!file) {
      return NextResponse.json({ error: 'File is required' }, { status: 400 });
    }

    const filename = file.name || 'uploaded_file';
    const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
    const resolvedContentType = file.type || EXTENSION_MIME_MAP[ext] || 'application/octet-stream';

    const cleanFileName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueKey = `${folder}/${Date.now()}-${cleanFileName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { publicUrl } = await uploadFileToR2(uniqueKey, buffer, resolvedContentType);

    return NextResponse.json({
      success: true,
      key: uniqueKey,
      publicUrl: publicUrl || uniqueKey,
      contentType: resolvedContentType
    });
  } catch (error) {
    console.error('Server direct R2 upload error:', error);
    return NextResponse.json({ error: 'Failed to upload file to storage' }, { status: 500 });
  }
}
