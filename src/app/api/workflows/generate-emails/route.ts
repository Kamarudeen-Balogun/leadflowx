/**
 * API endpoint for generating workflow emails using AI
 * POST /api/workflows/generate-emails
 */

import { NextRequest, NextResponse } from 'next/server';
import { generateWorkflowSequence, generateWorkflowEmail, WorkflowEmailContext } from '@/lib/ai-agent';
import { friendlyAiError } from '@/lib/ai/errors';
import { getAuthContext } from '@/lib/auth';

export async function POST(request: NextRequest) {
  // Paid AI generation — require an authenticated session so this can't be
  // driven anonymously to burn tokens.
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const { mode, ...params } = body;

    if (mode === 'sequence') {
      // Generate a complete email sequence
      const { businessName, businessType, industry, workflowType, numberOfEmails, customInstructions } = params;
      
      if (!businessName || !businessType || !workflowType || !numberOfEmails) {
        return NextResponse.json(
          { success: false, error: 'Missing required fields: businessName, businessType, workflowType, numberOfEmails' },
          { status: 400 }
        );
      }

      const emails = await generateWorkflowSequence({
        businessName,
        businessType,
        industry,
        workflowType,
        numberOfEmails: Number(numberOfEmails),
        customInstructions,
      }, auth.organizationId);

      return NextResponse.json({
        success: true,
        emails,
        metadata: {
          businessName,
          businessType,
          workflowType,
          generatedAt: new Date().toISOString(),
        },
      });
    } else if (mode === 'single') {
      // Generate a single email
      const { businessName, businessType, industry, emailPurpose, emailSequence, totalEmails, leadName, leadCompany, leadTitle, previousEmails, customInstructions } = params;
      
      if (!businessName || !businessType || !emailPurpose) {
        return NextResponse.json(
          { success: false, error: 'Missing required fields: businessName, businessType, emailPurpose' },
          { status: 400 }
        );
      }

      const context: WorkflowEmailContext = {
        businessName,
        businessType,
        industry,
        emailPurpose,
        emailSequence: Number(emailSequence) || 1,
        totalEmails: Number(totalEmails) || 1,
        leadName,
        leadCompany,
        leadTitle,
        previousEmails,
        customInstructions,
      };

      const email = await generateWorkflowEmail(context, auth.organizationId);

      return NextResponse.json({
        success: true,
        email,
        metadata: {
          businessName,
          businessType,
          emailPurpose,
          generatedAt: new Date().toISOString(),
        },
      });
    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid mode. Use "sequence" or "single"' },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('[API] Error generating workflow emails:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, error: friendlyAiError(error) },
      { status: 502 }
    );
  }
}