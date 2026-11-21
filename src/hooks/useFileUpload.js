import { useState } from 'react';
import { supabase } from '@/lib/supabase';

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

function resolveFileMimeType(file) {
  if (file?.type && file.type.trim() !== '') return file.type;
  const name = file?.name || '';
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  return EXTENSION_MIME_MAP[ext] || 'application/octet-stream';
}

export function useFileUpload(projectId = null) {
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  const deleteFile = async (fileKey, assetId) => {
    setDeleting(true);
    setError(null);
    try {
      const response = await fetch('/api/upload/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileKey, assetId })
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete file');
      }
      return true;
    } catch (err) {
      console.error('Delete error:', err);
      setError(err.message);
      return false;
    } finally {
      setDeleting(false);
    }
  };

  const uploadFile = async (file, purpose = 'general', folderOverride = null, caption = null) => {
    setUploading(true);
    setError(null);

    try {
      const resolvedType = resolveFileMimeType(file);
      const targetFolder = folderOverride || `projects/${projectId || 'temp'}/${purpose}`;

      let key = null;
      let publicUrl = null;
      let uploadedViaPresigned = false;

      // 1. Try Presigned URL + Direct Browser PUT first
      try {
        const response = await fetch('/api/upload/sign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            contentType: resolvedType,
            folder: targetFolder
          })
        });

        if (response.ok) {
          const signData = await response.json();
          const uploadResponse = await fetch(signData.url, {
            method: 'PUT',
            body: file,
            headers: { 'Content-Type': resolvedType }
          });

          if (uploadResponse.ok) {
            key = signData.key;
            publicUrl = signData.publicUrl;
            uploadedViaPresigned = true;
          }
        }
      } catch (directPutErr) {
        // Direct browser PUT can fail on www.w3writelab.com or mobile networks due to R2 CORS preflight (403);
        // fall back seamlessly to server-side upload below.
        console.warn('Direct R2 PUT blocked or failed, falling back to server upload:', directPutErr?.message);
      }

      // 2. Automatic Server-Side R2 Fallback (Bypasses R2 CORS blocks on www. subdomain & mobile browsers)
      if (!uploadedViaPresigned) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', targetFolder);

        const fallbackRes = await fetch('/api/upload/direct', {
          method: 'POST',
          body: formData
        });

        if (!fallbackRes.ok) {
          const errData = await fallbackRes.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to upload file to storage');
        }

        const fallbackData = await fallbackRes.json();
        key = fallbackData.key;
        publicUrl = fallbackData.publicUrl;
      }

      // 3. Save Metadata to Supabase
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data: asset, error: dbError } = await supabase
        .from('premium_assets')
        .insert({
          user_id: user?.id,
          project_id: projectId, // Can be null if generic
          file_key: key,
          file_url: publicUrl || key, // Fallback if no public domain
          file_type: resolvedType,
          original_name: file.name,
          size_bytes: file.size,
          purpose: purpose,
          caption: caption // ✅ Added caption support
        })
        .select()
        .single();

      if (dbError) throw dbError;

      return asset;

    } catch (err) {
      console.error('Upload error:', err);
      setError(err.message);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { uploadFile, deleteFile, uploading, deleting, error };
}
