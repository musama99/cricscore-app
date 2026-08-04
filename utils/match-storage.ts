import AsyncStorage from "@react-native-async-storage/async-storage";

export type MatchStatus = "in_progress" | "innings_break" | "completed";

export type StoredSuperOverRound = {
  round: number;
  battingFirstTeam: string;
  firstInnings: Record<string, unknown>;
  secondInnings: Record<string, unknown>;
  result: string;
};

export type SavedMatch = {
  id: string;
  matchName: string;
  battingTeam: string;
  bowlingTeam: string;
  status: MatchStatus;
  result?: string;
  scoreText?: string;
  updatedAt: string;
  superOverRounds?: StoredSuperOverRound[];
  data: any;
};

const STORAGE_KEY = "CRICKET_SCORECARD_MATCHES";

let mutationQueue: Promise<void> = Promise.resolve();

function queueMutation(task: () => Promise<void>): Promise<void> {
  const nextTask = mutationQueue.catch(() => undefined).then(task);

  mutationQueue = nextTask.catch(() => undefined);

  return nextTask;
}

export async function getSavedMatches(): Promise<SavedMatch[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? (parsed as SavedMatch[]) : [];
  } catch (error) {
    console.warn("Unable to read saved matches.", error);
    return [];
  }
}

export function saveMatch(match: SavedMatch): Promise<void> {
  return queueMutation(async () => {
    const matches = await getSavedMatches();
    const existingIndex = matches.findIndex((item) => item.id === match.id);

    if (existingIndex >= 0) {
      matches[existingIndex] = match;
    } else {
      matches.unshift(match);
    }

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
  });
}

export function deleteMatch(id: string): Promise<void> {
  return queueMutation(async () => {
    const matches = await getSavedMatches();
    const updatedMatches = matches.filter((item) => item.id !== id);

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedMatches));
  });
}

export function clearSavedMatches(): Promise<void> {
  return queueMutation(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
  });
}
