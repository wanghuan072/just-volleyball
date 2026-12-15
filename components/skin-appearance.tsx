import Image from "next/image";
import catalog from "@/data/locker-catalog.json";
import type { Look } from "@/lib/local-look";
import { AppearanceSections, ColourButton } from "./appearance-controls";
import { Panel } from "./shared";
import styles from "@/styles/site.module.css";

type Entry = [label: string, value: unknown];
type Card = { title: string; subtitle?: string; image?: string; values?: Entry[]; details?: Entry[] };
type Option = { value: unknown; label: string; color?: string; image?: string };

const fields = new Map(catalog.fields.map(field => [field.key, field]));
const defaults: Look = catalog.defaults;
const asLook = (value: unknown): Look =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Look : {};
const colour = (value: unknown) => typeof value === "string" && /^#?[0-9a-f]{6}$/i.test(value) ? `#${value.replace("#", "").toLowerCase()}` : undefined;
const options = (key: string) => fields.get(key)?.options as Option[] | undefined;
const selected = (key: string, value: unknown) => options(key)?.find(option => option.value === value);

function entries(look: Look, keys: string[]): Entry[] {
  return keys.flatMap(key => {
    const field = fields.get(key);
    const value = look[key] ?? defaults[key];
    if (!field || value == null) return [];
    return [[field.label, selected(key, value)?.label ?? value]];
  });
}

function part(look: Look, title: string, key: string, colours: string[], adjustments: string[]): Card {
  const value = look[key] ?? defaults[key];
  const option = selected(key, value);
  return {
    title, subtitle: option?.label ?? (typeof value === "string" ? value : undefined), image: option?.image,
    values: option?.label === "None" ? [] : entries(look, colours),
    details: option?.label === "None" ? [] : entries(look, adjustments),
  };
}

function ValueList({ values }: { values: Entry[] }) {
  return (
    <dl className={styles.appearanceValues}>
      {values.map(([label, value]) => {
        const hex = colour(value);
        return hex
          ? <div key={label}><dt className={styles.visuallyHidden}>{label}</dt><dd><ColourButton label={label} hex={hex} /></dd></div>
          : <div key={label}><dt>{label}</dt><dd>{typeof value === "boolean" ? (value ? "On" : "Off") : typeof value === "number" ? Number(value.toFixed(2)) : String(value ?? "—")}</dd></div>;
      })}
    </dl>
  );
}

function SettingList({ cards }: { cards: Card[] }) {
  return cards.length ? (
    <div className={styles.appearanceList}>
      {cards.map(({ title, subtitle, image, values, details }, index) => (
        <article className={styles.appearanceRow} key={`${title}-${index}`}>
          <header>
            {image && <Image src={image} alt="" width={44} height={44} unoptimized />}
            <div><h4>{title}</h4>{subtitle && <p>{subtitle}</p>}</div>
          </header>
          {!!values?.length && <ValueList values={values} />}
          {!!details?.length && <details><summary>Adjustments</summary><ValueList values={details} /></details>}
        </article>
      ))}
    </div>
  ) : <p>No accessories are equipped in this code.</p>;
}

export function SkinAppearance({ look }: { look: Look }) {
  const face = [
    part(look, "Eyes", "es", ["eyc", "elc"], ["ez", "ew", "eyz", "eh", "epx", "ex", "er"]),
    part(look, "Brows", "bs", ["bwc"], ["bsz", "bwid", "bht", "bh", "bpx", "bsp", "br"]),
    part(look, "Nose", "ns", [], ["nfl", "nz", "nw", "ny", "nh", "nx"]),
    part(look, "Mouth", "ms", [], ["mz", "mw", "my", "mh", "mpx", "mr"]),
    look.bl ? part(look, "Blush", "blk", ["blc"], ["bz", "bw", "bhy", "bx", "blr", "bo"]) : { title: "Blush", subtitle: "Off" },
  ];
  const skinTone = selected("skin", look.skin ?? defaults.skin);
  const body = [
    { title: "Skin", subtitle: look.skx ? "Custom colour" : skinTone?.label,
      values: [["Colour", look.skx ? look.skc : skinTone?.color]] as Entry[] },
    { title: "Proportions", values: [...entries(look, ["h", "w", "hs", "ear"]), ["Dominant hand", look.lh ? "Left" : "Right"]] as Entry[] },
  ];
  const style = catalog.hair.find(hair => hair.id === look.hair);
  const hairColours = Array.isArray(look.hcols) ? look.hcols.filter(colour) : [];
  const hair: Card[] = [{
    title: "Hairstyle", subtitle: style?.label ?? String(look.hair || "Bald"), image: style?.image,
    values: look.hair ? (hairColours.length ? hairColours : [look.hcol ?? selected("hc", look.hc)?.color]).filter(colour)
      .map((value, index) => [`Colour ${index + 1}`, value]) : [],
    details: style?.id ? entries(look, ["hfl"]) : [],
  }];
  if (look.fh) {
    const beard = catalog.facialHair.find(item => item.id === look.fh);
    const beardColours = Array.isArray(look.fhcols) ? look.fhcols.filter(colour) : [];
    hair.push({ title: "Facial hair", subtitle: beard?.label ?? String(look.fh), image: beard?.image,
      values: beardColours.map((value, index) => [`Colour ${index + 1}`, value]),
      details: entries(look, ["fpx", "fpy", "fpz", "frx", "fry", "frz", "fsc", "fsx", "fsy", "fsz"]) });
  }
  const moveLabels = ["Horizontal", "Vertical", "Depth", "Tilt", "Turn", "Roll", "Overall scale", "Scale X", "Scale Y", "Scale Z"];
  const accessories = Object.entries(asLook(look.acc)).flatMap(([slot, raw]) => {
    const item = asLook(raw);
    if (typeof item.id !== "string" || !item.id) return [];
    const product = catalog.accessories.find(entry => entry.id === item.id);
    const slotNumber = slot.match(/\d+$/)?.[0];
    const area = slot.startsWith("head") ? "Head" : slot.startsWith("face") ? "Face" : slot.startsWith("extra") ? "Extras" : slot;
    return [{
      title: product?.label ?? item.id,
      image: product?.availableInBuild ? `/images/shop/${product.id}.webp` : undefined,
      subtitle: [area, slotNumber ? `Slot ${slotNumber}` : undefined].filter(Boolean).join(" · "),
      values: Array.isArray(item.cols) ? item.cols.filter(colour).map((value, index): Entry => [`Colour ${index + 1}`, value]) : [],
      details: catalog.accessoryMoves.map((key, index): Entry => [moveLabels[index], item[key] ?? 0.5]),
    }];
  });
  const kit = Array.isArray(look.kh) ? look.kh : [];
  const gym = { ...look, ...asLook(look.gg) };
  const gear = (set: Look) => [
    ...entries(set, ["sl", "gso", "gkp", "sh"]),
    ...entries(set, set.gso ? ["sk", "skl"] : []),
    ...entries(set, set.gkp ? ["kp", "kps", "kpw", ...(set.kpm === false ? ["kpl", "kpsl"] : [])] : []),
    ...entries(set, set.shm === false ? ["shl"] : []),
  ];
  const uniform = [
    { title: "Captain uniform", subtitle: selected("kst", look.kst)?.label,
      values: [...entries(look, ["num"]),
        ...["Jersey", "Shorts", "Trim", "Number colour"].map((label, index): Entry => [label, kit[index]]).filter(([, value]) => colour(value))],
      details: gear(look) },
    { title: "Gym outfit", subtitle: selected("gsh", gym.gsh)?.label,
      values: entries(gym, ["gt", "gs", ...(gym.hdx ? ["hdc"] : [])]), details: gear(gym) },
  ];
  const voice = [{ title: "Voice settings", values: entries(look, ["vo", "vpk", "vp", "vs"]) }];
  const groups: Record<string, Card[]> = { Accessories: accessories, Face: face, Body: body, Hair: hair, Uniform: uniform, Voice: voice };
  return (
    <Panel className={styles.skinAppearance}>
      <header className={styles.appearanceHeading}>
        <h2>Appearance settings</h2>
        <p>Select a colour swatch to copy its hex value.</p>
      </header>
      <AppearanceSections sections={Object.entries(groups).map(([title, cards]) => ({
        title, content: (
          <>
            {title === "Accessories" && cards.some(card => card.image) && (
              <p className={styles.appearanceNote}>Item thumbnails show Shop colours. The swatches show the colours saved in this skin.</p>
            )}
            <SettingList cards={cards} />
          </>
        ),
      }))} />
    </Panel>
  );
}
