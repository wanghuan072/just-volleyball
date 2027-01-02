import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import { guideImageSize } from "@/data/guides";
import Image from "next/image";
import { guides } from "@/lib/content";
import { Breadcrumbs, PageIntro, Panel } from "@/components/shared";
import { pageMetadata } from "@/lib/site";
import styles from "@/styles/guides.module.css";
import siteStyles from "@/styles/site.module.css";

export const metadata = pageMetadata("/guides/");

export default function Page() {
  return <>
    <Breadcrumbs items={[{name:"Guides",href:"/guides/"}]} />
    <div className={styles.intro}>
      <PageIntro title="Just Volleyball Guides — Get Started & Play Together" description="From your first download to your first rally. Find the release details, learn your controls and get a game going with friends." />
      <a className={styles.primary} href="/guides/beginner/">Start with the beginner guide →</a>
    </div>
    <PromoBanner placement="guides" />
    <div className={styles.list}>
      {guides.map(guide => <a key={guide.slug} href={`/guides/${guide.slug}/`} className={styles.listCard}>
        <div className={styles.listCover}><Image src={guide.image} alt={guide.imageAlt} {...guideImageSize(guide.image)} sizes="(max-width:700px) 90vw, 400px"/></div>
        <div className={styles.cardBody}><h2>{guide.title}</h2><p>{guide.description}</p><span>Read guide →</span></div>
      </a>)}
    </div>
    <PVEarnSlot />
    <Panel className={siteStyles.article}>
      <h2>Find the help you need for your next session</h2>
      <p>If you are learning to play, keep the <a href="/guides/controls/">controls guide</a> handy and use the <a href="/guides/beginner/">beginner practice routine</a> to work on one contact at a time. A reliable receive and a hittable set give you more to build on than trying every advanced shot in your first match.</p>
      <p>For a game with friends, start with the <a href="/guides/online/">online guide</a> before everyone joins. It covers getting a group into a match, while the release and demo guides address access to the game. Check those pages when you are deciding which version to install rather than looking for that information in a controls tutorial.</p>
      <h2>Appearance codes and gameplay need different checks</h2>
      <p>If a shared outfit will not load, use <a href="/guides/appearance-code-troubleshooting/">code troubleshooting</a> to check the text or original player card. Missing accessories are a separate issue from learning the controls: importing a look does not unlock its items. For changes introduced by a patch, check <a href="/updates/">Updates</a> alongside the guide you are following.</p>
    </Panel>
  </>;
}
