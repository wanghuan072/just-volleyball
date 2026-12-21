"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./icon";
import { SkinStage } from "./skin-stage";
import { decodeLocalLook, encodeLocalLook, previewNotice } from "@/lib/local-look";
import { lockerHref, previewShopAccessory, readLookOutfit, shopHref, type AccessoryCategory, type LookOutfit } from "@/lib/shop-look";
import styles from "@/styles/shop.module.css";

const categories = [
  ["head", "Head", "shirt"],
  ["face", "Face", "users"],
  ["extra", "Extras", "tag"],
  ["title", "Titles", "news"],
  ["effect", "Title effects", "ball"],
] as const;

export type ShopItem = {
  id: string;
  name: string;
  category: (typeof categories)[number][0];
  price: number | null;
  requirement?: string;
  announcedIn?: string;
};

export type ShopLook = {
  slug: string;
  name: string;
  code: string;
  accessories: string[];
};

type Accessory = ShopItem & { category: AccessoryCategory };
type Context = { look: string; code: string };
const pageSize = 24;
const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const chips = new Intl.NumberFormat("en-US");

function isAccessory(item: ShopItem): item is ShopItem & { category: AccessoryCategory } {
  return item.category === "head" || item.category === "face" || item.category === "extra";
}

function ChipPrice({ item }: { item: ShopItem }) {
  if (item.announcedIn && !item.requirement) return <span className={styles.earned}>Price not listed</span>;
  if (item.price === null) return <span className={styles.earned}>Achievement</span>;
  return <span className={styles.price}><span aria-hidden="true">◆</span> {chips.format(item.price)} chips</span>;
}

export function ShopCatalog({ items, looks, baseConfig, priceVersion }: {
  items: ShopItem[];
  looks: ShopLook[];
  baseConfig: Record<string, unknown>;
  priceVersion: string;
}) {
  const [context, setContext] = useState<Context>({ look: "", code: "" });
  const [contextReady, setContextReady] = useState(false);
  const [category, setCategory] = useState<ShopItem["category"]>("head");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("default");
  const [requiredOnly, setRequiredOnly] = useState(false);
  const [earnedOnly, setEarnedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const [fittings, setFittings] = useState<Accessory[]>([]);
  const [decoded, setDecoded] = useState<{ code: string; config?: Record<string, unknown>; error?: string }>();
  const [outfit, setOutfit] = useState<LookOutfit>("uniform");
  const [openingLocker, setOpeningLocker] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState("");
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const look = looks.find(candidate => candidate.slug === params.get("look"));
    const item = items.find(candidate => isAccessory(candidate) && candidate.id === params.get("item"));
    const code = params.get("code") ?? "";
    const outfit = readLookOutfit(params.get("outfit"));
    const resetNavigation = (event: PageTransitionEvent) => { if (event.persisted) setOpeningLocker(false); };
    window.addEventListener("pageshow", resetNavigation);
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setContext({ look: look?.slug ?? "", code: code.length <= 16388 ? code : "" });
      setOutfit(outfit);
      setContextReady(true);
      if (item && isAccessory(item)) {
        setCategory(item.category);
        setSelected(item);
        if (!look?.accessories.includes(item.id)) setFittings([item]);
        setQuery(item.name);
      } else if (look?.accessories.length) {
        setRequiredOnly(true);
      }
    });
    return () => { active = false; window.removeEventListener("pageshow", resetNavigation); };
  }, [items, looks]);

  const look = looks.find(candidate => candidate.slug === context.look);
  const code = look?.code ?? context.code;
  const activeBase = code ? (decoded?.code === code ? decoded.config : undefined) : baseConfig;
  const previewError = code && decoded?.code === code ? decoded.error : undefined;
  const busy = Boolean(code && !activeBase && !previewError);

  useEffect(() => {
    if (!code) return;
    let active = true;
    decodeLocalLook(code).then(
      config => { if (active) setDecoded({ code, config }); },
      error => { if (active) setDecoded({ code, error: error instanceof Error ? error.message : "Unable to load this look." }); },
    );
    return () => { active = false; };
  }, [code, retry]);

  const previewConfig = useMemo(() => fittings.reduce(
    (config, item) => previewShopAccessory(config, item.id, item.category),
    activeBase ?? baseConfig,
  ), [activeBase, baseConfig, fittings]);
  const fittingTotal = fittings.reduce((sum, item) => sum + (item.price ?? 0), 0);

  const requirements = items.filter(item => isAccessory(item) && look?.accessories.includes(item.id));
  const total = requirements.reduce((sum, item) => sum + (item.price ?? 0), 0);
  const related = selected && isAccessory(selected)
    ? looks.filter(candidate => candidate.accessories.includes(selected.id))
    : [];

  const needle = query.trim().toLowerCase();
  const filtered = items.filter(item =>
    (requiredOnly ? isAccessory(item) && look?.accessories.includes(item.id) : item.category === category) &&
    (!earnedOnly || (item.price === null && (!item.announcedIn || Boolean(item.requirement)))) &&
    (!needle || [item.name, item.id, item.requirement].some(value => value?.toLowerCase().includes(needle))),
  );
  const results = sort === "default" ? filtered : filtered.sort((a, b) => {
      const byName = collator.compare(a.name, b.name);
      if (sort === "name") return byName;
      if (a.price === null || b.price === null) return Number(a.price === null) - Number(b.price === null) || byName;
      return (sort === "high" ? b.price - a.price : a.price - b.price) || byName;
  });
  const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
  const start = (page - 1) * pageSize;

  function changeShelf(next: ShopItem["category"]) {
    setCategory(next);
    setRequiredOnly(false);
    setEarnedOnly(false);
    setQuery("");
    changePage(1);
  }

  function changePage(next: number, reveal = false) {
    setPage(next);
    if (reveal) list.current?.scrollIntoView({ block: "start" });
  }

  function selectItem(item: ShopItem) {
    setSelected(item);
    setStatus("");
    if (!isAccessory(item) || openingLocker) return;
    if (look?.accessories.includes(item.id)) {
      setFittings(current => current.some(entry => entry.category === item.category)
        ? current.filter(entry => entry.category !== item.category)
        : current);
      return;
    }
    setFittings(current => current.some(entry => entry.id === item.id)
      ? current.filter(entry => entry.id !== item.id)
      : [...current.filter(entry => entry.category !== item.category), item]);
  }

  async function openCombination() {
    setOpeningLocker(true);
    setStatus("");
    try {
      const combinedCode = await encodeLocalLook(previewConfig);
      window.location.assign(lockerHref(combinedCode, undefined, outfit));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not open this combination in Locker.");
      setOpeningLocker(false);
    }
  }

  return (
    <div className={styles.shop}>
      <header className={styles.shopHeading}>
        <h1>Just Volleyball Shop</h1>
        <a href="/skins/">Browse skins <span aria-hidden="true">→</span></a>
      </header>

      <section id="shop-player" className={styles.preview} aria-label="Player try-on">
        <div className={styles.lookBar}>
          <label>Preview player
            <select value={look?.slug ?? (context.code ? "locker" : "")} onChange={event => {
              setStatus("");
              const slug = event.target.value;
              setContext(current => ({ ...current, look: slug === "locker" ? "" : slug, code: slug === "locker" ? current.code : "" }));
              setFittings([]);
              setRequiredOnly(false);
              changePage(1);
            }}>
              <option value="">Default player</option>
              {context.code ? <option value="locker">Your Locker look</option> : null}
              {looks.map(entry => <option key={entry.slug} value={entry.slug}>{entry.name}</option>)}
            </select>
          </label>
          <label>Outfit
            <select value={outfit} onChange={event => setOutfit(readLookOutfit(event.target.value))}>
              <option value="uniform">Captain uniform</option>
              <option value="casual">Gym outfit</option>
              <option value="pinny">Training pinny</option>
            </select>
          </label>
        </div>
        <SkinStage config={contextReady && !busy && !previewError ? previewConfig : null}
          outfit={outfit} loading={!contextReady || busy} emptyMessage={previewError}
          viewportClassName={styles.stage}
          overlay={selected?.category === "title" ? <span className={styles.playerTitle}>{selected.name}</span> : null} />

        <div className={styles.selection}>
          {selected ? (
            <>
              <div><strong>{selected.name}</strong> <ChipPrice item={selected} /></div>
              {selected.requirement ? <p>{selected.requirement}</p> : null}
              {selected.announcedIn && <p>Announced in v{selected.announcedIn}. Check the game for availability.</p>}
              {!isAccessory(selected) ? <p>{selected.category === "effect" ? "Equip purchased effects in the in-game title editor." : "Equip unlocked titles in Profile → Edit Title."}</p> : null}
            </>
          ) : <p>Try one accessory per category. Choosing another item in the same category replaces it.</p>}
          {fittings.length ? (
            <div className={styles.fittings}>
              <div className={styles.fittingHeader}>
                <h2>Try-on combination</h2>
                <button type="button" disabled={openingLocker} onClick={() => { setFittings([]); setStatus(""); }}>Clear try-on</button>
              </div>
              <ul>
                {fittings.map(item => (
                  <li key={item.category}>
                    <button type="button" disabled={openingLocker} onClick={() => selectItem(item)} aria-label={`Remove ${item.name} from try-on`}>
                      {item.name}<span aria-hidden="true"> ×</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p>{fittings.length} selected · {chips.format(fittingTotal)} chips at listed prices</p>
            </div>
          ) : null}
          <div className={styles.actions}>
            {fittings.length > 0 && !previewError ? (
              <button type="button" disabled={busy || openingLocker} onClick={() => void openCombination()}>
                {openingLocker ? "Opening Locker…" : "Edit this combination in Locker"}
              </button>
            ) : <a href={lockerHref(previewError ? undefined : code, undefined, outfit)}>Edit player in Locker</a>}
          </div>
          <p className={styles.status} role="status">{previewError || (busy ? "Loading look…" : status)}</p>
          {!previewError && !busy && previewNotice(previewConfig) && <p className={styles.status}>{previewNotice(previewConfig)}</p>}
          {previewError ? <button type="button" onClick={() => setRetry(current => current + 1)}>Retry preview</button> : null}
        </div>
      </section>

      <section className={styles.shelf} aria-label="Shop inventory">
        <header className={styles.shelfHeader}>
          <div className={styles.shelfTitle}>
            <h2>{requiredOnly ? "Required accessories" : "Shop inventory"}</h2>
            <span aria-live="polite">{results.length} items</span>
            <a className={styles.viewPlayer} href="#shop-player">View player ↑</a>
          </div>
          <a className={styles.catalogCoverage} href="#catalog-coverage">Recorded chip prices · v{priceVersion}</a>
          {look && requirements.length ? (
            <div className={styles.requirements}>
              <a href={`/skins/${look.slug}/`}>{look.name}</a>
              <button type="button" aria-pressed={requiredOnly} onClick={() => {
                setRequiredOnly(!requiredOnly);
                setEarnedOnly(false);
                setQuery("");
                changePage(1);
              }}>{requirements.length} required · {chips.format(total)} chips</button>
            </div>
          ) : null}
          <div className={styles.rail} role="group" aria-label="Shop categories">
            {categories.map(([id, label, icon]) => (
              <button key={id} type="button" aria-pressed={!requiredOnly && category === id} onClick={() => changeShelf(id)}>
                <Icon name={icon} />
                {label}
              </button>
            ))}
          </div>
          <div className={styles.controls}>
            <input aria-label="Search Shop" type="search" placeholder="Search items" value={query} onChange={event => {
              setQuery(event.target.value);
              changePage(1);
            }} />
            <select aria-label="Sort Shop" value={sort} onChange={event => {
              setSort(event.target.value);
              changePage(1);
            }}>
              <option value="default">Default order</option>
              <option value="low">Price low to high</option>
              <option value="high">Price high to low</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
          {category === "title" && !requiredOnly ? <label className={styles.achievementFilter}>
            <input type="checkbox" checked={earnedOnly} onChange={event => {
              setEarnedOnly(event.target.checked);
              changePage(1);
            }} /> Achievement titles only
          </label> : null}
        </header>
        <div ref={list} className={styles.scroll}>
          {results.length ? (
            <div className={styles.grid}>
              {results.slice(start, start + pageSize).map(item => (
                <button key={`${item.category}/${item.id}`} type="button"
                  aria-pressed={isAccessory(item) ? fittings.some(entry => entry.id === item.id) : item.id === selected?.id && item.category === selected.category}
                  className={styles.item} onClick={() => selectItem(item)}>
                  {isAccessory(item) ? (
                    <Image src={`/images/shop/${item.id}.webp`} width={240} height={240} unoptimized alt={`${item.name} accessory preview`} aria-hidden="true" />
                  ) : <span className={styles.titleTile}>{item.name}</span>}
                  {isAccessory(item) ? <strong>{item.name}</strong> : null}
                  <ChipPrice item={item} />
                </button>
              ))}
            </div>
          ) : <p className={styles.empty}>No items match your search.</p>}
        </div>
        <footer className={styles.shelfFooter}>
          {pageCount > 1 ? (
            <div className={styles.actions}>
              <button type="button" disabled={page === 1} onClick={() => changePage(page - 1, true)}>Previous</button>
              <span>{page} / {pageCount}</span>
              <button type="button" disabled={page === pageCount} onClick={() => changePage(page + 1, true)}>Next</button>
            </div>
          ) : null}
        </footer>
        {related.length ? (
          <div className={styles.related}>
            <h3>Looks that use {selected?.name}</h3>
            <ul>{related.slice(0, 4).map(entry => <li key={entry.slug}><a href={shopHref(entry.slug, selected?.id)}>{entry.name}</a></li>)}</ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}
