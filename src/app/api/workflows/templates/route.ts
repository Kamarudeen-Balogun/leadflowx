/**
 * API endpoint for workflow templates
 * GET /api/workflows/templates - Get all templates or filter by category
 */

import { NextRequest, NextResponse } from 'next/server';
import { WORKFLOW_TEMPLATES, getWorkflowTemplatesByCategory, getTemplateCategories } from '@/lib/workflow-engine';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    
    if (category) {
      // Get templates for a specific category
      const templatesByCategory = getWorkflowTemplatesByCategory();
      const templates = templatesByCategory[category] || [];
      
      return NextResponse.json({
        success: true,
        templates,
        category,
      });
    }
    
    // Get all templates
    const allTemplates = Object.values(WORKFLOW_TEMPLATES);
    const categories = getTemplateCategories();
    
    return NextResponse.json({
      success: true,
      templates: allTemplates,
      categories,
      total: allTemplates.length,
    });
  } catch (error: any) {
    console.error('[API] Error fetching workflow templates:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch templates' },
      { status: 500 }
    );
  }
}