import { useAppStore } from '@/store'
import { shouldAutoCreateInitialTerminal } from '@/lib/workspace/activation/initial-surface/initial-terminal'
import { hasSplitLandingGroup } from '@/store/slices/tabs/split-landing-groups'
import type { ExecutionHostId } from '../../../../../../shared/execution-host/execution-host'

/** A failed delete keeps its leftover listed for Delete to retry, with its terminals already retired;
 *  a default shell there holds the folder open as its cwd (Windows) and fails the retry (#64010). */
export function awaitsWorktreeDeleteRetry(
  worktreeId: string,
  executionHostId?: ExecutionHostId
): boolean {
  return Boolean(
    useAppStore.getState().getKnownWorktreeById(worktreeId, executionHostId)?.removalError
  )
}

/** Automatic default-surface creation; a waiting split chooser is the surface the user left. Recovery inventory keeps the plain count. */
export function shouldSeedDefaultSurface(
  worktreeId: string,
  renderableTabCount: number,
  hasPersistedTerminalState = false
): boolean {
  return (
    shouldAutoCreateInitialTerminal(renderableTabCount, hasPersistedTerminalState) &&
    !hasSplitLandingGroup(useAppStore.getState(), worktreeId) &&
    !awaitsWorktreeDeleteRetry(worktreeId)
  )
}
