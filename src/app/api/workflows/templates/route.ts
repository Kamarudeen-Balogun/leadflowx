/**
 * API endpoint for workflow templates
 * GET /api/workflows/templates - Get all templates or filter by category
 * 
 * Supports both AI-powered templates (default) and legacy templates
 */

import { NextRequest, NextResponse } from 'next/server';
import { AI_WORKFLOW_TEMPLATES, getAITemplatesByCategory, getAICategories, TEMPLATE_CATEGORIES } from '@/lib/workflow-templates-ai';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const mode = searchParams.get('mode') || 'ai'; // 'ai' or 'legacy'
    
    // Get AI-powered templates
    const templatesByCategory = getAITemplatesByCategory();
    const categories = getAICategories();
    
    if (category) {
      // Get templates for a specific category
      const templates = templatesByCategory[category] || [];
      
      return NextResponse.json({
        success: true,
        templates,
        category,
        categories,
        mode: 'ai',
      });
    }
    
    // Get all AI templates
    const allTemplates = Object.values(AI_WORKFLOW_TEMPLATES);
    
    return NextResponse.json({
      success: true,
      templates: allTemplates,
      categories,
      total: allTemplates.length,
      mode: 'ai',
      note: 'AI-powered templates generate personalized email content based on your business context',
    });
  } catch (error: any) {
    console.error('[API] Error fetching workflow templates:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch templates' },
      { status: 500 }
    );
  }
}
