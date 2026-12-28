export { guides, guideRedirects, type Guide } from "./guide-articles";
export const controlRows = [
  [
    "W / A / S / D",
    "Move"
  ],
  [
    "Mouse",
    "Aim outgoing contact"
  ],
  [
    "Left mouse button",
    "Receive on ground; attack in air; charge/toss when serving"
  ],
  [
    "E",
    "Set: tap or hold and release"
  ],
  [
    "Right mouse button",
    "Dive on ground; block in air"
  ],
  [
    "Space",
    "Jump / charge jump"
  ],
  [
    "Shift",
    "Strafe"
  ],
  [
    "Ctrl / configured double tap",
    "Sprint"
  ],
  [
    "R",
    "Serve action"
  ],
  [
    "C",
    "Cycle camera"
  ],
  [
    "V",
    "Camera zoom"
  ]
];

const imageSizes: Record<string, [number, number]> = {
  "/images/game/outfit-lineup.png": [1280, 720],
  "/images/game/outfit-costs.png": [1280, 720],
  "/images/game/outfit-colours.png": [1280, 720],
  "/images/game/gameplay.jpg": [1560, 808],
  "/images/game/trailer-net.jpg": [600, 337],
  "/images/game/web-presets.webp": [1485, 1070],
  "/images/game/web-itadori.webp": [1485, 1104],
  "/images/game/character-profile.png": [1763, 910],
  "/images/game/character-awards.png": [1763, 910],
};

export function guideImageSize(src: string) {
  const [width, height] = imageSizes[src] ?? [1920, 1080];
  return { width, height };
}
