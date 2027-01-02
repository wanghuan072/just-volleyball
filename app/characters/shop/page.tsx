import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import { Breadcrumbs, Panel, SectionHeading } from "@/components/shared";
import { ShopCatalog, type ShopItem, type ShopLook } from "@/components/shop-catalog";
import locker from "@/data/locker-catalog.json";
import shop from "@/data/shop-catalog.json";
import cosmetics from "@/data/cosmetic-updates.json";
import { skins } from "@/lib/content";
import { pageMetadata } from "@/lib/site";
import styles from "@/styles/site.module.css";


export const metadata = pageMetadata("/characters/shop/");

const accessories: ShopItem[] = (["head", "face", "extra"] as const).flatMap(category =>
  locker.accessories
    .filter(item => item.category === category && item.availableInBuild && item.price > 0)
    .map(({ id, label, price }) => ({ id, name: label, price, category })),
);
const titles: ShopItem[] = shop.titles.map(({ id, name, price, requirement }) => (
  { id, name, price, requirement, category: "title" }
));
const effects: ShopItem[] = shop.effects.map(effect => ({ ...effect, category: "effect" }));
const { rankedUpdate } = cosmetics;
const announcedTitles: ShopItem[] = [
  { version: "1.0.4", titles: cosmetics.titlesFrom104 },
  rankedUpdate,
].flatMap(({ titles, version }) => titles.map(name => ({
  id: `announced-${name}`, name, category: "title" as const, price: null, announcedIn: version,
})));
const announcedEffects: ShopItem[] = rankedUpdate.effects.map(name => ({
  id: `announced-${name}`, name, category: "effect", price: null, announcedIn: rankedUpdate.version,
}));
const items = [...accessories, ...titles, ...effects, ...announcedTitles, {
  id: "announced-jane-volleyball",
  ...rankedUpdate.achievementTitle,
  category: "title",
  price: null,
  announcedIn: rankedUpdate.version,
}, ...announcedEffects] satisfies ShopItem[];
const looks: ShopLook[] = skins.map(skin => ({
  slug: skin.slug, name: skin.name, code: skin.code,
  accessories: skin.evidence.requiredAccessories.map(item => item.id),
}));

export default function Page() {
  return (
    <>
      <Breadcrumbs items={[
        { name: "Characters", href: "/characters/" },
        { name: "Shop", href: "/characters/shop/" },
      ]} />
      <ShopCatalog items={items} looks={looks} baseConfig={locker.defaults} priceVersion={shop.gameVersion} />

      <PromoBanner placement="shop" />
      <section className={styles.characterSection}>
        <Panel className={styles.characterFeature}>
          <SectionHeading icon="tag" title="Where to Buy, Unlock, and Equip Items" />
          <dl className={`${styles.characterFacts} ${styles.characterFactsRow}`}>
            <div>
              <dt>Head, Face, and Extras</dt>
              <dd>Open <strong>Shop</strong> from the main menu and choose one of these three tabs. The v{shop.gameVersion} records list paid items on those shelves at 1,000 chips each. Check the in-game shelf for current prices. Equip owned items in <strong>Locker → Accessories</strong>. See the <a href="/customization/#accessories">accessory ownership guide</a> for supporter items.</dd>
            </div>
            <div>
              <dt>Titles and Effects</dt>
              <dd>Open <strong>Shop → Titles</strong> and switch between the <strong>Titles</strong> and <strong>Effects</strong> shelves. Buy a title with chips or complete its listed achievement. Use <strong>Profile → Edit Title</strong> to equip it and style it with an owned effect.</dd>
            </div>
          </dl>
          <details className={styles.shopFreeEffects}>
            <summary>{shop.freeEffects.length} free flag effects in the title editor</summary>
            <p>These effects are available in <strong>Profile → Edit Title</strong> at 0 chips. The Shop Effects shelf lists effects with a price.</p>
            <ul>{shop.freeEffects.map(effect => <li key={effect.id}>{effect.name}</li>)}</ul>
          </details>
          <p>See <a href="/characters/#progression">how to earn chips</a> through matches, level-ups, and awards.</p>
        </Panel>
      </section>
      <PVEarnSlot />
      <Panel className={styles.article}>
        <h2 id="catalog-coverage">Which items does the web Shop show?</h2>
        <p>Patch notes were checked through v{cosmetics.reviewedThrough}. Try-on and recorded prices use the v{shop.gameVersion} catalog. <a href="/updates/#patch-1-0-5">Patch 1.0.5</a> added hats, accessories, titles and effects, but its announcement gives no item-by-item prices or list of names.</p>
        <p>Search the Titles or Title effects shelf for additions named in v1.0.4 and the <a href="/updates/#ranked-update-1-10">December 8 update</a>. Items without a published price are marked accordingly. Jane Volleyball unlocks alongside John Volleyball. The Nigeria flag effect is listed separately from the Nigeria title.</p>
        <h2>Try an accessory with your current look</h2>
        <p>Choose an item to see it on the player, then use the Locker action to continue editing the combination. If you arrived from a skin, check how the accessory fits that hairstyle and outfit rather than judging only the item thumbnail. In the Locker you can adjust placement and colours before saving a separate preset.</p>
        <h2>Check what you already own before spending chips</h2>
        <p>The prices here help you plan a look, but this website cannot read your game inventory. A skin’s total accessory cost assumes you own none of its required items; subtract the items you already have when deciding what you still need. Check the in-game Shop before purchasing, particularly if your game version differs from the catalog.</p>
        <p>Trying on an item here is a preview, not a purchase. An imported code does not grant ownership, and website selections do not change your chip balance. Titles and effects also have their own price or achievement requirement; they are not automatically unlocked by copying an outfit.</p>
        <p><a href="/guides/how-to-get-chips/#calculator">How many matches will it take to afford this look?</a></p>
        <h2>Keep the finished combination</h2>
        <p>Once you are happy with the outfit, save it in the <a href="/tools/locker/">Locker</a> and export its appearance code. For ready-made combinations, browse <a href="/skins/">Skins &amp; Codes</a> and compare each look’s required accessories before choosing one.</p>
      </Panel>
    </>
  );
}
