import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import pageDates from "@/seo/page-dates.json";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { skins, findSkin } from "@/lib/content";
import { dateLabel, metadata as makeMetadata, siteUrl } from "@/lib/site";
import {
  Breadcrumbs,
  PageIntro,
  Panel,
  ImportSteps,
  SkinCard,
  Faq,
  JsonLd,
} from "@/components/shared";
import { CopyButton } from "@/components/interactive";
import { Catalog, CatalogView } from "@/components/catalog";
import { SkinLikeButton } from "@/components/skin-like-button";
import { SkinStage } from "@/components/skin-stage";
import { PortraitImage } from "@/components/portrait-image";
import { AccessoryCost } from "@/components/accessory-cost";
import shopCatalog from "@/data/shop-catalog.json";
import { SkinAppearance } from "@/components/skin-appearance";
import { decodeLocalLook } from "@/lib/local-look";
import { skinLikesConfigured, skinLikeSnapshot, voterCookie, voterKey } from "@/lib/skin-likes";
import type { Query } from "@/lib/catalog";
import { listMetadata } from "@/lib/list-metadata";
import { shopHref } from "@/lib/shop-look";
import styles from "@/styles/site.module.css";
export const instant = false;

async function SkinLike({ slug, name }: { slug: string; name: string }) {
  const votes = skinLikesConfigured()
    ? await skinLikeSnapshot(voterKey((await cookies()).get(voterCookie)?.value), slug)
    : null;
  const vote = votes?.get(slug);
  return <SkinLikeButton slug={slug} name={name} count={votes ? (vote?.count ?? 0) : undefined} liked={vote?.liked ?? false} />;
}

export function generateStaticParams() { return [...skins.map(s => ({slug:s.slug})), {slug:"anime"}, {slug:"haikyuu"}]; }
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  const { slug } = await params;
  if (!skins.length) return { robots: { index: false, follow: true } };
  if (["haikyuu", "anime"].includes(slug))
    return listMetadata(
      `Just Volleyball ${slug === "haikyuu" ? "Haikyuu" : "Anime"} Skins`,
      `Browse ${slug} community outfits, compare their accessories and copy a character code for your Locker.`,
      `/skins/${slug}/`,
      searchParams,
      slug,
    );
  const skin = findSkin(slug);
  return skin
    ? makeMetadata(
        skin.seo.title,
        skin.seo.description,
        `/skins/${slug}/`,
      )
    : {};
}
export default async function Page(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  return SkinContent(props);
}
async function SkinContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Query>;
}) {
  const { slug } = await params;
  if (!skins.length) notFound();
  if (["haikyuu", "anime"].includes(slug)) {
    const name = slug === "haikyuu" ? "Haikyuu" : "Anime";
    return (
      <>
        <Breadcrumbs
          items={[
            { name: "Skins", href: "/skins/" },
            { name, href: `/skins/${slug}/` },
          ]}
        />
        <PageIntro
          title={`Just Volleyball ${name} Skins`}
          description={slug === "haikyuu"
            ? "Hinata, Kageyama and Atsumu need no Shop accessories. Nishinoya’s sprout is 1,000 chips. Copy a code, then import it from Locker, Presets."
            : "Anime looks include Asta at 7,000 chips and Minato, Johnny Joestar and Mahoraga at 6,000 chips. Each card lists the accessories and the character code."}
        />
        <PromoBanner placement="skin_category" />
        <Panel>
          <Suspense fallback={<CatalogView category={slug} />}>
            <Catalog searchParams={searchParams} category={slug} />
          </Suspense>
        </Panel>
        <PVEarnSlot />
      </>
    );
  }
  const skin = findSkin(slug);
  if (!skin) notFound();
  const look = await decodeLocalLook(skin.code).catch(() => null);
  const hair = skin.evidence.decoded.hairId || "Bald";
  const color = skin.evidence.decoded.hairColor;
  const number = skin.evidence.decoded.jerseyNumber;
  const cost = skin.evidence.accessoryCost;
  const items = skin.evidence.requiredAccessories.map(item => ({
    id: item.id, name: item.displayName, price: item.price, href: shopHref(skin.slug, item.id),
  }));
  const faq: [string, string][] = [
    [`How many chips does ${skin.name} need in Just Volleyball?`, items.length
      ? `The v${shopCatalog.gameVersion} catalog lists ${cost.toLocaleString("en-US")} chips if you own none of the required items. Mark the ones you already own above to see the remaining cost.`
      : "This appearance needs no Shop accessories."],
    [`Is ${skin.name} an official Just Volleyball character?`, `${skin.name} is a community appearance credited to ${skin.sourceAccount}.`],
    [`What if the ${skin.name} code does not import?`, `Copy the full ${skin.name} code, open Just Volleyball, and use Locker, Presets, then Import. Update the game if it is rejected. Unlock the accessories named above before you confirm. Hair ${hair} and jersey ${number} should match this page after import.`],
  ];
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Skins", href: "/skins/" },
          { name: skin.name, href: `/skins/${slug}/` },
        ]}
      />
      <Panel className={styles.skinDetail}>
        <header className={styles.skinDetailHeading}>
          <div>
            <p className={styles.skinCredit}>Community look · {skin.sourceAccount}</p>
            <h1>{skin.name}</h1>
            <div className={styles.tags}>
              {skin.tags.map(tag => (
                <a key={tag} href={tag === "anime" || tag === "haikyuu" ? `/skins/${tag}/` : `/skins/?${new URLSearchParams({ category: tag })}`}>#{tag}</a>
              ))}
            </div>
          </div>
          <Suspense fallback={null}>
            <SkinLike slug={skin.slug} name={skin.name} />
          </Suspense>
        </header>
        <div className={styles.skinDetailVisual}>
          <SkinStage key={skin.slug} config={look} stillPreview={<PortraitImage skin={skin} fitStage />} />
          <dl className={styles.skinFacts}>
            <div><dt>Hair style</dt><dd>{skin.evidence.decoded.hairId || "Bald"}</dd></div>
            <div><dt>Jersey number</dt><dd>{skin.evidence.decoded.jerseyNumber}</dd></div>
            <div><dt>Hair colour</dt><dd>#{skin.evidence.decoded.hairColor}</dd></div>
          </dl>
        </div>
        <div className={styles.skinDetailInfo}>
          <div className={styles.codeBox}>
            <h2>Just Volleyball Character Code</h2>
            <code>{skin.code}</code>
            <div className={styles.skinDetailActions}>
              <CopyButton code={skin.code} />
              <a className={styles.secondaryButton} href={`/tools/locker/?code=${encodeURIComponent(skin.code)}`}>Customize in Locker</a>
            </div>
          </div>
          <section className={styles.skinRequirements}>
            <h2>Required accessories</h2>
            {items.length > 0 ? (
              <>
                <AccessoryCost items={items} />
                <p className={styles.sourceNote}>Estimate based on game v{shopCatalog.gameVersion} prices. Check the in-game Shop before buying.</p>
                <a className={styles.secondaryButton} href={shopHref(skin.slug)}>View required items in Shop</a>
              </>
            ) : (
              <p>No accessories required.</p>
            )}
          </section>
        </div>
      </Panel>
      <PromoBanner placement="skin_detail" />
      {look && <SkinAppearance key={skin.slug} look={look} />}
      <div className={styles.skinDetailSupport}>
        <Panel>
          <h2>How to import</h2>
          <ImportSteps />
          <a className={styles.smallLink} href="/character-codes/how-to-import/">Full import guide</a>
        </Panel>
        <Panel>
          <h2>About this {skin.name} look</h2>
          <p>{skin.name} is a community outfit for Just Volleyball, shared by {skin.sourceAccount}. The appearance code on this page saves the {hair} hair style, hair colour #{color}, and jersey number {number}. Another code that uses the same character idea can still differ in hair, number, colours or accessories, so match this picture before you import it.</p>
          {look && <p>To rebuild it by hand, start with the hair and jersey settings above. Use Appearance settings for the face and uniform, then check any equipped items and their adjustments under Accessories.</p>}
          {"lookNotes" in skin && Array.isArray(skin.lookNotes) && skin.lookNotes.map((paragraph: string) => <p key={paragraph}>{paragraph}</p>)}
          <p>This {skin.code.split(":")[0]} code was checked against the website’s v{shopCatalog.gameVersion} catalog. Check the in-game preview before applying it to your profile.</p>
        </Panel>
      </div>
      <Panel>
        <Faq items={faq} />
        <p className={styles.sourceNote}>{skin.rightsNote} Source listing checked {dateLabel(skin.sourceCheckedAt)}.</p>
      </Panel>
      <PVEarnSlot />
      <section className={styles.related}>
        <h2>More looks for your Locker</h2>
        <div className={styles.catalogGrid}>
          {skins
            .filter((s) => s.slug !== slug)
            .slice(0, 4)
            .map((s) => (
              <SkinCard key={s.id} skin={s} />
            ))}
        </div>
      </section>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: faq.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
      }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "CreativeWork",
        name: skin.name, description: skin.seo.description,
        url: `${siteUrl}/skins/${skin.slug}/`, image: siteUrl + skin.image,
        dateModified: pageDates[`/skins/${skin.slug}/` as keyof typeof pageDates]?.lastModified,
        creator: { "@type": "Person", name: skin.sourceAccount },
        isBasedOn: skin.sourceUrl,
      }}/>
    </>
  );
}
