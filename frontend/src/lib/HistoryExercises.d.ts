declare global {
  interface Window {
    HistoryExercises: {
      renderTermTasks(containerId: string, data: Array<{ def: string; term: string }>): void;
      renderMatching(containerId: string, pairs: Array<{ left: string; right: string }>): void;
      renderChronology(containerId: string, items: Array<{ id: string; date: string; event: string }>, correctOrder: string[]): void;
      renderOpenQuestions(containerId: string, questions: Array<{ q: string; a: string }>): void;
      renderToggleTabs(containerId: string, tabs: Array<{ label: string; content: string }>, initial?: number): void;
      renderQuickCheck(containerId: string, questions: Array<{ q: string; a: string }>): void;
      renderStepAccordion(containerId: string, steps: Array<{ title: string; content: string }>): void;
      renderRulerStrip(containerId: string, rulers: Array<{ id: string; label: string }>, correctOrder: string[]): void;
      renderMultiSelectQuiz(containerId: string, questions: Array<{ q: string; options: string[]; correct: number[] }>): void;
      renderStressPick(containerId: string, words: Array<{ word: string; stressedIndex: number }>): void;
      renderVocabList(containerId: string, items: Array<{ term: string; definition: string }>): void;
      renderPronunciationCards(containerId: string, cards: Array<{ word: string; phonetic: string; audio?: string }>): void;
      renderVocabPractice(containerId: string, items: Array<{ term: string; definition: string }>): void;
      renderVariantPicker(containerId: string, variants: Array<{ label: string; content: string }>): void;
    };
  }
}

export {};
