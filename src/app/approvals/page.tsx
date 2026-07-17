'use client'

import { useEffect, useState } from 'react'
import ApprovalQueue from '@/components/ApprovalQueue'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function ApprovalsPage() {
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/auth/login')
        return
      }
      setLoading(false)
    }
    checkAuth()
  }, [router])

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-deep flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-bg-deep p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white mb-2 flex items-center gap-3">
            <span className="material-symbols-outlined text-primary">approval</span>
            Approval Queue
          </h1>
          <p className="text-gray-400">
            Review and approve AI-suggested actions before they are executed.
          </p>
        </div>

        {/* Approval Queue Component */}
        <ApprovalQueue />
      </div>
    </div>
  )
}