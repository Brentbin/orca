import { accessSync, constants } from 'node:fs'
import { spawnProcess } from '@orca/process-host'
import { app } from 'electron'
import { appImageEphemeralRootOf } from '../../../shared/desktop-distribution/appimage/appimage-ephemeral-root'
import { FD_CLOSING_EXEC_ARGS } from '../../daemon/launch/daemon-fd-closing-exec'
import { resolveProviderExecPath } from '../../provider-process/provider-exec-path'
import { envWithoutAppImageRuntime } from '../../pty/shell-startup/appimage-terminal-env'

// stdin reaches EOF only once this process has exited and released the single-instance lock.
const EXEC_AFTER_PARENT_EXIT = 'read -r _; exec "$@" </dev/null'

/** app.relaunch, except a FUSE-mounted AppImage relaunches through its file. Returns false when nothing was scheduled. */
export function appImageAwareRelaunch(options?: Electron.RelaunchOptions): boolean {
  const appImagePath = options?.execPath ? undefined : mountedAppImagePath()
  if (!appImagePath) {
    // Typed void, but Electron returns false when it cannot start the relauncher.
    const registered: unknown = app.relaunch(options)
    return registered !== false
  }
  // Electron's relauncher would run the binary in this mount after the mount is torn down, and its
  // helper sets NO_NEW_PRIVS, so even the AppImage file could not mount again through setuid fusermount.
  try {
    const shellArgs = [
      '-c',
      EXEC_AFTER_PARENT_EXIT,
      'orca-relaunch',
      appImagePath,
      ...(options?.args ?? process.argv.slice(1))
    ]
    // Outermost while this mount is alive: an inherited Chromium IPC socket or the AppImage
    // runtime's keepalive pipe would hold the old mount and its FUSE server for the next session.
    const fdClosingExec = fdClosingExecPath()
    const helper = spawnProcess({
      program: fdClosingExec ?? '/bin/sh',
      args: fdClosingExec ? [...FD_CLOSING_EXEC_ARGS, '/bin/sh', ...shellArgs] : shellArgs,
      detached: true,
      stdio: ['pipe', 'ignore', 'ignore'],
      env: envWithoutAppImageRuntime(process.env)
    })
    // An async spawn failure leaves pid undefined, which already reports false.
    helper.once('error', () => {})
    helper.unref()
    return helper.pid !== undefined
  } catch {
    return false
  }
}

// Extract-and-run stays on app.relaunch: a second run of the file would share the old run's
// extraction directory, which the old runtime deletes once this process exits.
function mountedAppImagePath(): string | undefined {
  return process.platform === 'linux' && appImageEphemeralRootOf(process.execPath)?.kind === 'mount'
    ? process.env.APPIMAGE || undefined
    : undefined
}

// Profile recovery can relaunch before the app environment that locates this binary is installed.
function fdClosingExecPath(): string | undefined {
  try {
    const path = resolveProviderExecPath('linux')
    accessSync(path, constants.X_OK)
    return path
  } catch (error) {
    console.warn(
      `[relaunch] no fd-closing exec (${error instanceof Error ? error.message : String(error)}); the relaunched app will inherit this process's descriptors`
    )
    return undefined
  }
}
