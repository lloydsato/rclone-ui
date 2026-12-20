import type { ListboxProps } from '@heroui/react'

/**
 * The `listboxProps` of a Select that picks several items. In such a list, React Aria clears every
 * pick when Escape is pressed, and Escape is also how a person closes the menu: they would lose
 * what they picked, even the picks that were saved before. So Escape only closes the menu here.
 * HeroUI's types don't list the prop, but its listbox passes it on to React Aria.
 */
export const KEEP_PICKS_ON_ESCAPE = { escapeKeyBehavior: 'none' } as Partial<ListboxProps>
