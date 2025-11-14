
export type Language = 'en' | 'zh' | 'ms';

export interface EssayData {
  title: string;
  essayWithBlanks: string;
  answers: string[];
}

export interface UiText {
  [key: string]: {
    [lang in Language]: string;
  };
}
