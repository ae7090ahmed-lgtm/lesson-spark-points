export interface WheelSlot {
  id: string;
  label: string;
  kind: string;
  value: number;
  weight: number;
}

export type Puzzle =
  | { id: string; type: "order"; title: string; items: string[] }
  | { id: string; type: "match"; title: string; pairs: string[][] };

export interface Lab {
  id: string;
  title: string;
  description: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface ActivityState {
  /** Today's date in Cairo (YYYY-MM-DD), so the browser picks the same daily questions as the server. */
  today: string;
  points: number;
  hints: number;
  finishedLessons: number;
  wheelLeft: number;
  chestsEarned: number;
  chestsAvailable: number;
  puzzlesDone: string[];
  labsDone: string[];
  puzzlePlaysLeft: number;
  labPlaysLeft: number;
  contestPlaysLeft: number;
  dailyDone: boolean;
  weeklyDone: boolean;
  wrongIds: string[];
  owned: string[];
  /** category -> item id, for the title, frame, skin and theme the student wears. */
  equipped: Record<string, string>;
}

export type Failure = { ok: false; error: string };
