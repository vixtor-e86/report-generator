import { NextResponse } from 'next/server';
import { getUploadUrl, getPublicUrl } from '@/lib/r2';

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
    const { filename, contentType, folder = 'uploads' } = await request.json();

    if (!filename) {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
    }

    const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
    const resolvedContentType = contentType || EXTENSION_MIME_MAP[ext] || 'application/octet-stream';

    // Create a unique key for the file
    const cleanFileName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueKey = `${folder}/${Date.now()}-${cleanFileName}`;

    const { url } = await getUploadUrl(uniqueKey, resolvedContentType);
    const publicUrl = getPublicUrl(uniqueKey);

    return NextResponse.json({ 
      url, 
      key: uniqueKey,
      publicUrl,
      contentType: resolvedContentType
    });

  } catch (error) {
    console.error('Upload Sign Error:', error);
    return NextResponse.json({ error: 'Failed to generate upload URL' }, { status: 500 });
  }
}
