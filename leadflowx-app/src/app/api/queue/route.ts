import { NextRequest, NextResponse } from "next/server";
import { getQueueStatus, processQueue, getAutoProcess, setAutoProcess, enqueueLead } from "@/lib/queue-processor";

// GET: Queue status + auto-process state
export async function GET() {
  const [status, autoProcess] = await Promise.all([
    getQueueStatus(),
    getAutoProcess(),
  ]);

  return NextResponse.json({ ...status, autoProcess });
}

// POST: Trigger queue processing or toggle auto-process
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));

  // Toggle auto-process
  if (body.action === "toggle") {
    const current = await getAutoProcess();
    const newVal = await setAutoProcess(!current);
    return NextResponse.json({ autoProcess: newVal });
  }

  // Set auto-process explicitly
  if (body.action === "setAutoProcess") {
    const newVal = await setAutoProcess(!!body.enabled);
    return NextResponse.json({ autoProcess: newVal });
  }

  // Enqueue a specific lead
  if (body.action === "enqueue" && body.leadId) {
    const item = await enqueueLead(body.leadId, body.priority || 0);
    return NextResponse.json(item);
  }

  // Process queue now (manual trigger)
  if (body.action === "process") {
    const results = await processQueue();
    return NextResponse.json(results);
  }

  // Default: process queue
  const results = await processQueue();
  return NextResponse.json(results);
}
