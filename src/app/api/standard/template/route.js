// src/app/api/standard/template/route.js
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  getResolvedStandardTemplate,
  saveStandardProjectTemplate,
  resetStandardProjectTemplate,
} from '@/lib/standardTemplate';

async function verifyStandardProjectOwner(projectId, userId) {
  if (!projectId || !userId) {
    return { error: NextResponse.json({ error: 'Missing projectId or userId' }, { status: 400 }) };
  }

  const { data: project, error: projectError } = await supabaseAdmin
    .from('standard_projects')
    .select('*')
    .eq('id', projectId)
    .single();

  if (projectError || !project) {
    return { error: NextResponse.json({ error: 'Project not found' }, { status: 404 }) };
  }

  if (project.user_id !== userId) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 403 }) };
  }

  return { project };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const userId = searchParams.get('userId');

    const { project, error } = await verifyStandardProjectOwner(projectId, userId);
    if (error) return error;

    const template = await getResolvedStandardTemplate(supabaseAdmin, project);
    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, template });
  } catch (err) {
    console.error('Get standard template error:', err);
    return NextResponse.json({ error: 'Failed to load template' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { projectId, userId, structure } = await request.json();
    if (!structure || !Array.isArray(structure.chapters)) {
      return NextResponse.json({ error: 'Valid template structure is required' }, { status: 400 });
    }

    const { project, error } = await verifyStandardProjectOwner(projectId, userId);
    if (error) return error;

    const saved = await saveStandardProjectTemplate(supabaseAdmin, project, structure);

    return NextResponse.json({ success: true, template: saved });
  } catch (err) {
    console.error('Save standard template error:', err);
    return NextResponse.json({ error: err.message || 'Failed to save template' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const userId = searchParams.get('userId');

    const { project, error } = await verifyStandardProjectOwner(projectId, userId);
    if (error) return error;

    const template = await resetStandardProjectTemplate(supabaseAdmin, project);

    return NextResponse.json({ success: true, template });
  } catch (err) {
    console.error('Reset standard template error:', err);
    return NextResponse.json({ error: err.message || 'Failed to reset template' }, { status: 500 });
  }
}
