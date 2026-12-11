import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '../../../store/index'
import { dispatchWebRuntimeInitialTerminalBootstrap } from './web-runtime-initial-terminal-bootstrap-dispatch'
import { createInitialTerminalSeeder } from './initial-terminal-seeder'

vi.mock('./web-runtime-initial-terminal-bootstrap-dispatch', () => ({
  dispatchWebRuntimeInitialTerminalBootstrap: vi.fn(async () => true)
}))

const REPO_ID = 'repo-1'
const WORKTREE_ID = `${REPO_ID}::C:/work/feature`

describe('web runtime initial terminal for a failed-delete leftover', () => {
  const { worktreesByRepo } = useAppStore.getState()
  afterEach(() => {
    useAppStore.setState({ worktreesByRepo })
  })

  it('does not ask the host for a shell in a folder awaiting a delete retry', async () => {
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
            comment: '',
            linkedIssue: null,
            linkedPR: null,
            linkedLinearIssue: null,
            isArchived: false,
            isUnread: false,
            isPinned: false,
            sortOrder: 0,
            lastActivityAt: 0,
            removalError: 'C:/work/feature is open in another program.'
          }
        ]
      }
    })

    await createInitialTerminalSeeder('env-1', WORKTREE_ID).seed()

    expect(dispatchWebRuntimeInitialTerminalBootstrap).not.toHaveBeenCalled()
  })
})
