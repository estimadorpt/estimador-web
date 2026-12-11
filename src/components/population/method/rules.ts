/**
 * The methodology drawings' plain rules, kept out of the components so tests
 * can read them: the anchors the story's ruler links to.
 */

/** The ids of the "### 1." to "### 5." headings, the same in both locales. */
export const STEP_IDS = ['passo-1', 'passo-2', 'passo-3', 'passo-4', 'passo-5'] as const;

/** The id of the "## " heading that opens the story's why, per locale: its own text's slug (a test holds them). */
export const WHY_IDS = { pt: 'porque-e-precisa-uma-populacao-sintetica', en: 'why-a-synthetic-population-is-needed' } as const;
