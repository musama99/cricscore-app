export type ImageExportLayout = {
  width: number;
  height: number;
};

export type ImageCaptureSize = {
  width: number;
  height: number;
  scale: number;
};

/**
 * Produces a high-resolution capture size while protecting Android devices
 * from extremely large bitmap allocations.
 *
 * Long scorecards receive the highest safe scale rather than being captured
 * only at the phone's screen width. Normal exports reach the preferred width.
 */
export function getHighQualityCaptureSize(
  layout: ImageExportLayout,
  preferredWidth = 1440,
  maxHeight = 16000,
  maxPixels = 20_000_000,
): ImageCaptureSize {
  const sourceWidth = Math.max(1, layout.width);
  const sourceHeight = Math.max(1, layout.height);

  const preferredScale = preferredWidth / sourceWidth;
  const heightSafeScale = maxHeight / sourceHeight;
  const pixelSafeScale = Math.sqrt(maxPixels / (sourceWidth * sourceHeight));

  const scale = Math.max(
    1,
    Math.min(preferredScale, heightSafeScale, pixelSafeScale),
  );

  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
    scale,
  };
}

export function isValidImageExportLayout(
  layout: ImageExportLayout,
): boolean {
  return (
    Number.isFinite(layout.width) &&
    Number.isFinite(layout.height) &&
    layout.width > 0 &&
    layout.height > 0
  );
}

export function getFixedAspectCaptureSize(
  preferredWidth: number,
  aspectWidth: number,
  aspectHeight: number,
): ImageCaptureSize {
  const safeWidth = Math.max(1, Math.round(preferredWidth));
  const safeAspectWidth = Math.max(1, aspectWidth);
  const safeAspectHeight = Math.max(1, aspectHeight);

  return {
    width: safeWidth,
    height: Math.max(
      1,
      Math.round(safeWidth * (safeAspectHeight / safeAspectWidth)),
    ),
    scale: 1,
  };
}
