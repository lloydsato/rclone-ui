import { t } from '@lingui/core/macro'

const SLASH = /[\\/]/

/**
 * Why `name` can't name an entry in a folder, or ''. The core refuses these names for a rename.
 * A new folder is made at its path, so there "a/b" would make a folder inside another one, which
 * the panel doesn't show, and ".." a folder somewhere else.
 */
export function nameProblem(name: string): string {
    if (SLASH.test(name) || name === '.' || name === '..') return t`A name cannot contain / or \\`
    return ''
}

export function renamesDone<T>(
    state: string,
    sent: readonly T[],
    failures: readonly { step: number | null }[]
): T[] {
    if (state !== 'failed' || failures.length === 0) return []
    if (failures.some((failure) => failure.step === null)) return []
    const failed = new Set(failures.map((failure) => failure.step))
    return sent.filter((_, step) => !failed.has(step))
}
