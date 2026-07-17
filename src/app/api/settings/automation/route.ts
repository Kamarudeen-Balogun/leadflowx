/**
 * Automation Settings API
 * 
 * GET  /api/settings/automation - Get organization automation settings
 * PUT  /api/settings/automation - Update automation settings
 */

import { NextRequest, NextResponse } from 'next/server'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// Default settings for new organizations
const defaultSettings = {
  autoEnrich: true,
  autoScore: true,
  autoDraft: false,
  autoSend: false,
  emailApprovalRequired: true,
  emailApprovalMinScore: 80,
  closeApprovalRequired: false,
  stageChangeApprovalRequired: false,
  notifyOnNewLead: true,
  notifyOnHighIntent: true,
  notifyOnEmailReply: true,
  notifyOnApprovalRequest: true,
}

// GET /api/settings/automation
export async function GET() {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get organization settings
    const settings = await prisma.organizationSettings.findUnique({
      where: { organizationId: auth.organizationId },
    })

    if (!settings) {
      // Return defaults if no settings exist yet
      return NextResponse.json(defaultSettings)
    }

    // Return settings (convert to match expected format)
    return NextResponse.json({
      autoEnrich: settings.autoEnrich,
      autoScore: settings.autoScore,
      autoDraft: settings.autoDraft,
      autoSend: settings.autoSend,
      emailApprovalRequired: settings.emailApprovalRequired,
      emailApprovalMinScore: settings.emailApprovalMinScore,
      closeApprovalRequired: settings.closeApprovalRequired,
      stageChangeApprovalRequired: settings.stageChangeApprovalRequired,
      notifyOnNewLead: settings.notifyOnNewLead,
      notifyOnHighIntent: settings.notifyOnHighIntent,
      notifyOnEmailReply: settings.notifyOnEmailReply,
      notifyOnApprovalRequest: settings.notifyOnApprovalRequest,
    })
  } catch (error) {
    console.error('[API] Error fetching automation settings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch settings' },
      { status: 500 }
    )
  }
}

// PUT /api/settings/automation
export async function PUT(request: NextRequest) {
  try {
    const auth = await getAuthContext()
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    
    // Validate settings keys
    const validKeys = Object.keys(defaultSettings)
    for (const key of Object.keys(body)) {
      if (!validKeys.includes(key)) {
        return NextResponse.json(
          { error: `Invalid setting: ${key}` },
          { status: 400 }
        )
      }
    }

    // Upsert organization settings
    const settings = await prisma.organizationSettings.upsert({
      where: { organizationId: auth.organizationId },
      create: {
        organizationId: auth.organizationId,
        ...defaultSettings,
        ...body,
      },
      update: body,
    })

    return NextResponse.json({
      autoEnrich: settings.autoEnrich,
      autoScore: settings.autoScore,
      autoDraft: settings.autoDraft,
      autoSend: settings.autoSend,
      emailApprovalRequired: settings.emailApprovalRequired,
      emailApprovalMinScore: settings.emailApprovalMinScore,
      closeApprovalRequired: settings.closeApprovalRequired,
      stageChangeApprovalRequired: settings.stageChangeApprovalRequired,
      notifyOnNewLead: settings.notifyOnNewLead,
      notifyOnHighIntent: settings.notifyOnHighIntent,
      notifyOnEmailReply: settings.notifyOnEmailReply,
      notifyOnApprovalRequest: settings.notifyOnApprovalRequest,
    })
  } catch (error) {
    console.error('[API] Error updating automation settings:', error)
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    )
  }
}