import Image from "next/image";
import { Breadcrumbs, PageIntro, Panel } from "@/components/shared";
import { pageMetadata } from "@/lib/site";
import styles from "@/styles/tools.module.css";
import siteStyles from "@/styles/site.module.css";

export const metadata = pageMetadata("/tools/");

const tools = [
  {
    href: "/tools/locker/",
    name: "Player Locker",
    description: "Create a player that feels like you. Mix faces, hairstyles, uniforms and accessories, then save your look or share an appearance code.",
    image: "/images/game/locker.webp",
    alt: "Just Volleyball Locker with a custom player and uniform options",
    features: ["Character customization", "Item try-on", "Appearance codes"],
    action: "Open Locker",
  },
];

export default function Page() {
  return (
    <>
      <Breadcrumbs items={[{ name: "Tools", href: "/tools/" }]} />
      <PageIntro
        title="Just Volleyball Tools"
        description="Build your player. Find your look. Take it onto the court."
      />
      <div className={styles.list}>
        {tools.map(tool => (
          <a key={tool.href} href={tool.href} className={styles.card}>
            <div className={styles.image}>
              <Image
                src={tool.image}
                alt={tool.alt}
                width={1920}
                height={1080}
                sizes="(max-width: 700px) 90vw, (max-width: 1200px) 38vw, 470px"
              />
            </div>
            <div className={styles.content}>
              <h2>{tool.name}</h2>
              <p>{tool.description}</p>
              <ul>{tool.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
              <span className={styles.action}>{tool.action}<span aria-hidden="true">→</span></span>
            </div>
          </a>
        ))}
      </div>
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
