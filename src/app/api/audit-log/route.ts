import { NextRequest, NextResponse } from 'next/server'
import { getAuthContext } from '@/lib/auth'
import { getAuditLogs, AuditAction } from '@/lib/audit'

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthContext()
    
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const organizationId = auth.organizationId

    // Get query parameters
    const searchParams = request.nextUrl.searchParams
    const leadId = searchParams.get('leadId') || undefined
    const action = searchParams.get('action') as AuditAction | undefined
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Get audit logs
    const result = await getAuditLogs({
      organizationId,
      leadId,
      action,
      limit: Math.min(limit, 100), // Cap at 100
      offset,
    })

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error fetching audit logs:', error)
    return NextResponse.json(
      { error: 'Failed to fetch audit logs' },
      { status: 500 }
    )
  }
}