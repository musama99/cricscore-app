import * as FileSystem from "expo-file-system/legacy";

/**
 * Safely removes a temporary cache file.
 *
 * Cleanup failures are intentionally non-fatal because the primary save/share
 * operation may already have completed successfully.
 */
export const deleteTemporaryFile = async (
  fileUri?: string | null,
): Promise<void> => {
  if (!fileUri) return;

  try {
    await FileSystem.deleteAsync(fileUri, { idempotent: true });
  } catch (error) {
    console.warn("Unable to delete temporary file.", error);
  }
};
