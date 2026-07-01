import AsyncStorage from "@react-native-async-storage/async-storage";

export type MatchStatus = "in_progress" | "innings_break" | "completed";

export type SavedMatch = {
  id: string;
  matchName: string;
  battingTeam: string;
  bowlingTeam: string;
  status: MatchStatus;
  result?: string;
  scoreText?: string;
  updatedAt: string;
  data: any;
};

const STORAGE_KEY = "CRICKET_SCORECARD_MATCHES";

export async function getSavedMatches(): Promise<SavedMatch[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  return JSON.parse(raw);
}

export async function saveMatch(match: SavedMatch) {
  const matches = await getSavedMatches();
  const existingIndex = matches.findIndex((m) => m.id === match.id);

  if (existingIndex >= 0) {
    matches[existingIndex] = match;
  } else {
    matches.unshift(match);
  }

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
}

export async function deleteMatch(id: string) {
  const matches = await getSavedMatches();
  const updated = matches.filter((m) => m.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}
