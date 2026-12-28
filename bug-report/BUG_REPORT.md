# Rclone UI: test-drive bug report

- **Version:** 4.0.1, commit `20220d7`, built from source
- **Date:** 2026-12-28
- **Platform:** Linux only (Debian 13, GTK4 and WebKitGTK 6, virtual X11 display)
- **How:** the real app was built, opened and used against throwaway test data: local folders, plus alias, crypt, combine, memory, HTTP and S3 remotes. The S3 server was a local one.

Nothing has been fixed. This branch adds only this report.

## Summary

Every page opens without a page error, and the core operations (copy, move, sync, bisync, delete, purge, mount, serve, schedules) work. No bug found here lost or damaged files. The most serious problems appear when the rclone config has a password.

| # | Severity | Bug |
|---|---|---|
| 1 | High | Automounts never start when the config is encrypted |
| 2 | High | A locked config looks as if every remote is gone |
| 3 | Medium | Six of the eight serve types hide why they failed |
| 4 | Medium | The storage total on Remotes counts one disk several times |
| 5 | Medium | Batch Rename changes `$` in plain-text replacements |
| 6 | Medium | Two watchers can keep the same pair of folders |
| 7 | Low | Batch Rename previews names that contain `/` as valid |
| 8 | Low | Commander briefly says "This folder is empty" while loading |
| 9 | Low | Commander's sidebar lists folders that do not exist |
| 10 | Low | A schedule using `7` for Sunday is refused with a misleading message |
| 11 | Low | Compare sorts numbered files differently from the panels |
| 12 | Low | Serving or mounting a missing folder reports success |
| 13 | Low | History shows download links as broken paths |
| 14 | Low | Some failure messages are vague or show internal details |

High: a feature does not work, or the app gives a seriously wrong impression. Medium: wrong result or missing information, with a workaround. Low: confusing or cosmetic.

## High

### 1. Automounts never start when the config is encrypted

**Steps**
1. Create an automount and check that it mounts when the app starts.
2. Encrypt the config in Remotes, then quit and reopen the app.
3. Enter the correct password as soon as it is asked for.

**Expected:** the automount starts once the config is unlocked.
**Actual:** it stays "Not mounted" ("0 of 1 mounted") until started by hand. The log says `an automount's remote is not in the config (or the config is locked)`. With the password removed, the same automount starts normally.

**Cause:** `Boot` checks the list of remotes once, before the password prompt appears, and skips anything missing (`core/mounts/boot.go:73-78`). Nothing tries again after unlocking. `OnUnlocked` (`core/config/service.go:73`) exists for this, but mounts do not use it. Schedules already wait for the unlock correctly.

**Not checked:** mounts and serves carried over from the previous run may have the same problem.

### 2. A locked config looks as if every remote is gone

**Steps**
1. With an encrypted config, start the app and cancel the password prompt.
2. Open Remotes.

**Expected:** a message that the config is locked, with a way to unlock it.
**Actual:** "No remotes yet", with a New remote button. Creating a remote then fails with `couldn't find type field in config`, and Copy and Commander say "That remote isn't in the config file". The config file itself is untouched (same checksum), but it looks as if everything was lost.

![Remotes with a locked config](locked-config.png)

**Cause:** the empty state at `src/pages/Remotes/index.tsx:325-327` does not check for the locked state. Only the config panel does (`src/pages/Remotes/Config/ConfigPanel.tsx`).

## Medium

### 3. Six of the eight serve types hide why they failed

**Steps:** start a WebDAV serve with an address that has no port, such as `hello`.

**Expected:** the reason, as HTTP and SFTP show: "listen tcp: address hello: missing port in address".
**Actual:** `webdav:hello exited before it was ready: exit status 1`. WebDAV, FTP, S3, Restic, NFS and DLNA all do this.

**Cause:** the app keeps only log lines of level error or higher as the reason (`core/children/registry.go:225`). For these six types rclone logs the reason at the lower "notice" level.

**Related:** the form does not check the address, so typing `8099` instead of `:8099` is an easy way to reach this.

### 4. The storage total on Remotes counts one disk several times

**Steps:** add several remotes that live on the same disk (alias and crypt remotes, for example) and open Remotes.

**Expected:** the disk is counted once.
**Actual:** the page showed 66.4 GB used and 209 GB free for a disk with 16.6 GB used and 52.4 GB free. The remotes it grouped together also changed between refreshes.

**Cause:** remotes are treated as one disk only if their used, free and total bytes match exactly (`src/pages/Remotes/usage.ts:110`). On a disk in use, those numbers change between one remote's reading and the next.

**Note:** part of the excess came from a combine remote, where rclone itself adds up its upstreams.

### 5. Batch Rename changes `$` in plain-text replacements

**Steps:** in Commander, select `file1.txt`, open Batch Rename and leave Regex **off**. Find `file`, replace with `$&x`.

**Expected:** `$&x1.txt`.
**Actual:** `filex1.txt`. Likewise `$$` becomes `$`.

**Cause:** JavaScript's `replace` gives `$` a special meaning even when searching for plain text (`src/components/navigator/BatchRenameDrawer.tsx:89`). Passing the replacement as a function, `() => form.replace`, avoids it.

### 6. Two watchers can keep the same pair of folders

**Steps:** create a watcher for folders A and B, then a second one for the same pair, in either order.

**Expected:** a refusal or a warning. Schedules already warn about this.
**Actual:** both are saved silently, and both run a two-way sync on the same folders at the same time.

**Cause:** `Save` (`core/watchers/service.go:182`) does not check for an existing pair. The check exists as `Keeps` (line 332), but only schedules use it.

## Low

### 7. Batch Rename previews names that contain `/` as valid

Replacing `file` with `a/b` previews "2 to rename" with the Rename button enabled. The refusal ("A name cannot contain / or \\") appears only after pressing it. The preview checks only for empty names and clashes among the selected files (`BatchRenameDrawer.tsx:131-137`), so names already used by other files in the folder are not flagged either. Nothing is overwritten.

![Batch Rename with a slash](batch-rename-slash.png)

### 8. Commander briefly says "This folder is empty" while loading

Opening a place that takes a moment to list shows "This folder is empty" for about 0.2 seconds before the loading state. It was measured after leaving a folder that failed to open, and also seen when Commander first opened. Moving between two folders that load is fine, because the old rows stay in place.

**Cause:** the loading state is deliberately delayed by 200 ms, and with no earlier rows to keep, the empty message fills the gap (`src/components/navigator/useFileNavigation.ts:177`).

### 9. Commander's sidebar lists folders that do not exist

Desktop, Downloads, Documents, Music, Pictures and Videos are listed even if they are missing. Clicking one gives "This folder can't be shown". The list comes from rclone unfiltered (`core/rclone/disks.go:12`).

### 10. A schedule using `7` for Sunday is refused with a misleading message

`0 0 * * 7` is accepted by many cron tools. Here it is refused with "Use 5 fields, or @hourly…", although it has five fields. `0 0 * * 0` works. The same message is used for every invalid value (`core/schedules/cron.go:45-48`).

### 11. Compare sorts numbered files differently from the panels

Compare lists `file1, file10, file11, file2`; the panels list `file1, file2, file10, file11`. Compare uses a plain text sort (`core/browse/compare.go:177`). Disk Usage uses the same function for names.

### 12. Serving or mounting a missing folder reports success

Serving or mounting `local-src:nope`, which does not exist, reports "running". Copy refuses the same path, and automounts check it first.

### 13. History shows download links as broken paths

A download from `http://127.0.0.1:1/x` is listed as `http:/127.0.0.1:1/x`, and an invalid link `not a url` as `/not a url`. The page formats the link as if it were a file path (`pathsOf` in `src/pages/History/describe.ts`). The launcher shows the same links correctly.

### 14. Some failure messages are vague or show internal details

- A failed single copy, move or download appears in the History list only as "1 of 1 operations failed", without the reason.
- Copying a file to the top of an S3 remote (`s3test:`, no bucket) fails with `HeadObject… input member Key must not be empty` instead of saying a bucket is needed.
- The error for moving a folder into itself shows an internal path, `:local:/home/…`.
- Local file names in a transfer's details are missing the leading `/`.

## Deliberate in the code, but worth a look

- **Startup screen on Linux:** it stays above every other window until "Tap to start" is pressed. On other systems the code closes it when it loses focus; Linux is skipped because of a Wayland problem (`src/pages/Startup.tsx:78`).
- **Text and spreadsheet previews:** they are always light, so the text preview is bright white in dark mode (`src/components/navigator/preview/CodeMirrorPreview.tsx:166`, `XlsxPreview.tsx:26`).

## What worked

- **Transfers:** copy, move, sync, bisync, delete, purge and download, including dry run, bandwidth limit, stop, unusual file names, and refusals for overlapping or missing folders. Bisync's first-run and too-many-deletes protections work.
- **Mounts and serves:** starting, stopping, refusing non-empty folders, restarting after a crash, and unmounting everything on quit.
- **Automation:** schedules ran on time, and could be paused and duplicated. Watchers synced changes. Webhook notifications arrived.
- **Commander:** browsing, renaming, previews, Compare, Disk Usage and drag and drop. Renaming onto an existing file or folder is refused.
- **Config:** encrypting, wrong password, unlocking and removing the password.
- **Other:** History search and filters, launcher search, light theme, and five pages in Spanish.

### Automated checks

| Check | Result |
|---|---|
| Type check (`tsc`) | Pass |
| Lint (`biome ci`) | Pass, 22 warnings |
| Frontend tests (`vitest`) | Pass, 536 tests |
| Core Go tests (`go test ./core/...`) | Pass. Three tests in `core/remotes` fail when run as root and pass as a normal user |
| Frontend and app builds | Pass |
| `go test ./app/...`, `go vet` | Not run |

## What was not tested

- macOS and Windows
- Real cloud providers and their sign-in
- Mobile remote control, email notifications, the Agents (MCP) server and automatic updates
- Tray icon, desktop notifications and system keychain (not available in the test machine)
- Completing the Wizard and Guides, and retrying or clearing History
- Creating schedules, watchers and templates through their forms (schedules and watchers were created by calling the app directly)
- Languages other than Spanish. Chinese opened, but the test machine had no Chinese font
- Deleting in edge cases, such as a disk's root folder or an S3 folder. These were skipped as unsafe to probe

One oddity could not be confirmed as an app bug: after a drag and drop, the drag label stayed on screen. The virtual display is a likely cause.
