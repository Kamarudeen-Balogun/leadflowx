import { startBackgroundTasks } from '@/lib/background-tasks';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    startBackgroundTasks();
  }
}
