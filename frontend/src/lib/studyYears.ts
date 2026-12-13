/** Year of study at the university (1-й курс, 2-й …), not a learning material. */
export const STUDY_YEAR_MIN = 1;
export const STUDY_YEAR_MAX = 6;

export const STUDY_YEAR_OPTIONS = Array.from(
  { length: STUDY_YEAR_MAX - STUDY_YEAR_MIN + 1 },
  (_, i) => {
    const value = STUDY_YEAR_MIN + i;
    return { value, label: `${value} курс` };
  }
);

export function studyYearLabel(year: number): string {
  return `${year} курс`;
}
