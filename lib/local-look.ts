import format from "@/data/code-format.json";
import { crc32, readLook } from "./look-codec";
import { validateLockerInput } from "./locker-validation";
export type Look = Record<string, unknown>;
export async function encodeLocalLook(config: Look) {
  const plain = new TextEncoder().encode(
    JSON.stringify(validateLockerInput({ config }).config),
  );
  const zipped = new Uint8Array(
    await new Response(
      new Blob([plain]).stream().pipeThrough(new CompressionStream("deflate")),
    ).arrayBuffer(),
  );
  const bytes = new Uint8Array(zipped.length + 4);
  new DataView(bytes.buffer).setUint32(0, crc32(zipped));
  bytes.set(zipped, 4);
  return (
    "JV1:" + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
  );
}
export async function decodeLocalLook(code: string): Promise<Look> {
  const parsed = await readLook(code);
  if (!parsed.dictionary) throw Error(parsed.message);
  return validateLockerInput({config: parsed.dictionary}).config!;
}

export function previewNotice(config?: Look) {
  const ids = Object.values((config?.acc ?? {}) as Look).map(item => (item as Look)?.id);
  const missing = format.revision4.accessories.filter(id => ids.includes(id));
  const gear = [config, config?.gg as Look | undefined];
  const split = gear.some(g => g?.gso !== false && (g?.skm === false || Number(g?.sks) > 0));
  return [
    missing.length ? "Included in the code but unavailable in 3D: " + missing.join(", ") + "." : "",
    split ? "The code keeps separate sock settings. The preview uses one pair." : ""
  ].filter(Boolean).join(" ");
}
