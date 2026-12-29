/**
 * Whether a rundown session is the awarding evening, by its title: "Wastra Couture Awarding Night" (owner, 29 Dec 2026),
 * "Award Night" before that. The free time that names it ("… persiapan Awarding Night") is not the evening. Pure.
 */
export const isAwardNight = (title: string): boolean => /award(ing)? night|\bgala\b/i.test(title) && !/persiapan|siapkan/i.test(title);
