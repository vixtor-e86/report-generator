// src/lib/standardTemplate.js
// Shared helpers for resolving, saving, and resetting per-project templates in the Standard workspace.

const STANDARD_TEMPLATE_MARKER_PREFIX = 'standard_project:';

/**
 * Normalize chapters array from either base or custom templates so every chapter
 * has consistent numeric `number`/`chapter` identifiers and clean section strings.
 */
export function normalizeTemplateStructure(structure = {}) {
  const rawChapters = Array.isArray(structure?.chapters) ? structure.chapters : [];
  const rawNums = rawChapters.map((ch) => Number(ch?.number || ch?.chapter) || 0);
  const hasDuplicatesOrMissing =
    rawNums.length > 1 &&
    (new Set(rawNums.filter(Boolean)).size !== rawNums.length || rawNums.some((n) => !n));

  const chapters = rawChapters.map((ch, idx) => {
    const chNum = hasDuplicatesOrMissing ? idx + 1 : Number(ch?.number || ch?.chapter || idx + 1);
    const cleanedSections = Array.isArray(ch?.sections)
      ? ch.sections.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean)
      : [];

    return {
      ...ch,
      id: chNum,
      number: chNum,
      chapter: chNum,
      title: (typeof ch?.title === 'string' && ch.title.trim()) ? ch.title.trim() : `Chapter ${chNum}`,
      sections: cleanedSections,
    };
  });

  return {
    ...structure,
    chapters,
  };
}

/**
 * Resolve the effective template for a Standard project by combining the base `templates`
 * metadata (faculty, template_type, ai_instruction, name) with any project-specific override
 * stored in `custom_templates`.
 */
export async function getResolvedStandardTemplate(supabaseAdmin, project) {
  if (!project) return null;

  const marker = `${STANDARD_TEMPLATE_MARKER_PREFIX}${project.id}`;

  const [{ data: baseTemplate }, { data: customTemplate }] = await Promise.all([
    project.template_id
      ? supabaseAdmin
          .from('templates')
          .select('id, name, template_type, faculty, ai_instruction, structure')
          .eq('id', project.template_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabaseAdmin
      .from('custom_templates')
      .select('*')
      .eq('user_id', project.user_id)
      .eq('description', marker)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!baseTemplate && !customTemplate) {
    return null;
  }

  const effectiveStructure = normalizeTemplateStructure(
    customTemplate?.structure || baseTemplate?.structure || { chapters: [] }
  );

  return {
    id: customTemplate?.id || baseTemplate?.id || project.template_id,
    source_template_id: baseTemplate?.id || project.template_id,
    name: customTemplate?.name || baseTemplate?.name || 'Project Template',
    template_type: baseTemplate?.template_type || '5-chapter',
    faculty: baseTemplate?.faculty || project.faculty || 'Engineering',
    ai_instruction: baseTemplate?.ai_instruction || '',
    structure: effectiveStructure,
    isCustomized: Boolean(customTemplate),
  };
}

/**
 * Save a user-edited template structure for a single Standard project inside `custom_templates`
 * without mutating the shared `templates` catalog, and sync chapter titles in `standard_chapters`.
 */
export async function saveStandardProjectTemplate(supabaseAdmin, project, newStructure) {
  const marker = `${STANDARD_TEMPLATE_MARKER_PREFIX}${project.id}`;
  const normalizedStructure = normalizeTemplateStructure(newStructure);

  const [{ data: baseTemplate }, { data: existingCustom }] = await Promise.all([
    project.template_id
      ? supabaseAdmin
          .from('templates')
          .select('id, name, template_type, faculty, ai_instruction')
          .eq('id', project.template_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabaseAdmin
      .from('custom_templates')
      .select('id')
      .eq('user_id', project.user_id)
      .eq('description', marker)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (existingCustom) {
    const { error: updateError } = await supabaseAdmin
      .from('custom_templates')
      .update({
        structure: normalizedStructure,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingCustom.id);

    if (updateError) throw updateError;
  } else {
    const { error: insertError } = await supabaseAdmin
      .from('custom_templates')
      .insert({
        user_id: project.user_id,
        name: baseTemplate?.name || 'Custom Standard Template',
        description: marker,
        structure: normalizedStructure,
        source_template_id: project.template_id || null,
      });

    if (insertError) throw insertError;
  }

  // Keep chapter titles in standard_chapters synchronized so sidebar/topbar/export stay accurate
  await Promise.all(
    normalizedStructure.chapters.map((ch) =>
      supabaseAdmin
        .from('standard_chapters')
        .update({
          title: ch.title,
          updated_at: new Date().toISOString(),
        })
        .eq('project_id', project.id)
        .eq('chapter_number', ch.number)
    )
  );

  return {
    structure: normalizedStructure,
    name: baseTemplate?.name || 'Project Template',
    template_type: baseTemplate?.template_type || '5-chapter',
    faculty: baseTemplate?.faculty || project.faculty || 'Engineering',
    isCustomized: true,
  };
}

/**
 * Remove the per-project override and restore the original base template structure and chapter titles.
 */
export async function resetStandardProjectTemplate(supabaseAdmin, project) {
  const marker = `${STANDARD_TEMPLATE_MARKER_PREFIX}${project.id}`;

  const { error: deleteError } = await supabaseAdmin
    .from('custom_templates')
    .delete()
    .eq('user_id', project.user_id)
    .eq('description', marker);

  if (deleteError) throw deleteError;

  const resolved = await getResolvedStandardTemplate(supabaseAdmin, project);
  if (resolved?.structure?.chapters) {
    await Promise.all(
      resolved.structure.chapters.map((ch) =>
        supabaseAdmin
          .from('standard_chapters')
          .update({
            title: ch.title,
            updated_at: new Date().toISOString(),
          })
          .eq('project_id', project.id)
          .eq('chapter_number', ch.number)
      )
    );
  }

  return resolved;
}
