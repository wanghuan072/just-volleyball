import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import Image from "next/image";
import { Breadcrumbs, PageIntro, Panel } from "@/components/shared";
import { ToolCards } from "@/components/tool-cards";
import { pageMetadata } from "@/lib/site";
import siteStyles from "@/styles/site.module.css";
import styles from "@/styles/tools-hero.module.css";

export const metadata = pageMetadata("/tools/");

export default function Page() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Tools", href: "/tools/" }]} />
      <Panel className={styles.heroPanel}>
        <div className={styles.hero}>
          <PageIntro
            title="Just Volleyball Tools"
            description="Build your player. Find your look. Take it onto the court."
          />
          <div className={styles.heroVisual} aria-hidden="true">
            <Image
              src="/images/game/locker.webp"
              width={1920}
              height={1080}
              sizes="(max-width: 768px) 1px, 190px"
              alt=""
            />
            <Image
              src="/images/game/shop-preview.webp"
              width={1200}
              height={675}
              sizes="(max-width: 768px) 1px, 190px"
              alt=""
            />
          </div>
        </div>
      </Panel>
      <PromoBanner placement="tools" />
      <ToolCards />
      <PVEarnSlot />
      <Panel className={siteStyles.article}>
        <h2>Choose a starting point for your player</h2>
        <p>Use the Locker when you want to change individual parts of a look. If you would rather start with an existing outfit, browse <a href="/skins/">Skins &amp; Codes</a> and open a look in the Locker. You can then adjust the colours, hairstyle or accessories instead of rebuilding it from scratch.</p>
        <p>Looking for a particular accessory? The <a href="/characters/shop/">Shop</a> lets you browse items and try them on before continuing in the editor. Website try-on does not spend chips or unlock anything in your game.</p>
        <h2>Keep a copy before you leave</h2>
        <p>Save the finished look on this device and copy its appearance code as a backup. Local presets belong to this browser, so export anything you want to move to another device. For steps on sharing a look, read <a href="/character-codes/how-to-create/">how to create an appearance code</a>.</p>
      </Panel>
    </>
  );
}
