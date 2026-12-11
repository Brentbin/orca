import { describe, expect, it } from 'vitest'
import { useAppStore } from '@/store/index'
import type { Worktree } from '../../../../../../shared/worktree/types'
import {
  createMockStore,
  registerWorktreeActivationReset
} from '../worktree-activation.test-fixture'
import { ensureWorktreeHasInitialTerminal } from './worktree-initial-terminal-seeding'
import { shouldSeedDefaultSurface } from './automatic-default-surface'

const REPO_ID = 'repo-1'
const WORKTREE_ID = `${REPO_ID}::C:/work/feature`

function listRow(row: Partial<Worktree>): void {
  useAppStore.setState({
    worktreesByRepo: {
      [REPO_ID]: [
        {
          id: WORKTREE_ID,
          repoId: REPO_ID,
          path: 'C:/work/feature',
          head: 'abc',
          branch: 'refs/heads/feature',
          isBare: false,
          isMainWorktree: false,
          displayName: 'feature',
          ...row
        } as Worktree
      ]
    }
  })
}

describe('default surface for a failed-delete leftover (#64010)', () => {
  registerWorktreeActivationReset()

  it('does not seed a shell whose cwd would lock the folder awaiting a delete retry', () => {
    listRow({ removalError: 'C:/work/feature is open in another program.' })
    const store = createMockStore()

    const tabId = ensureWorktreeHasInitialTerminal(
      store,
      WORKTREE_ID,
      undefined,
      undefined,
      undefined,
      undefined,
      { reseedEmptiedWorkspace: true }
    )

    expect(tabId).toBeNull()
    expect(store.createTab).not.toHaveBeenCalled()
    expect(shouldSeedDefaultSurface(WORKTREE_ID, 0)).toBe(false)
  })

  it('still seeds the default shell for an ordinary empty workspace', () => {
    listRow({})
    const store = createMockStore()

    const tabId = ensureWorktreeHasInitialTerminal(
      store,
      WORKTREE_ID,
      undefined,
      undefined,
      undefined,
      undefined,
      { reseedEmptiedWorkspace: true }
    )

    expect(tabId).toBe('tab-1')
    expect(shouldSeedDefaultSurface(WORKTREE_ID, 0)).toBe(true)
  })
})
