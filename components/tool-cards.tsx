import Image from "next/image";
import styles from "@/styles/tools.module.css";

const tools = [
  {
    href: "/tools/locker/",
    name: "Player Locker",
    description: "Edit your player’s face, hairstyle, body and uniform. Save a preset or copy an appearance code.",
    summary: "Edit your player and save a look.",
    image: "/images/game/locker.webp",
    alt: "A custom player beside the Locker’s uniform settings",
    width: 1920,
    height: 1080,
    features: ["Character editor", "Saved presets", "Appearance codes"],
    action: "Open Locker",
  },
  {
    href: "/characters/shop/",
    name: "Shop & Try-On",
    description: "Check chip prices, try accessories on a 3D player, and take the outfit into the Locker.",
    summary: "Try on accessories and check chip prices.",
    image: "/images/game/shop-preview.webp",
    alt: "A 3D player beside the Shop’s accessory selection",
    width: 1200,
    height: 675,
    features: ["Accessory try-on", "Chip prices", "Locker transfer"],
    action: "Open Shop",
  },
];

export function ToolCards({ compact = false }: { compact?: boolean }) {
  const Title = compact ? "h3" : "h2";
  return (
    <div className={compact ? styles.compactList : styles.list}>
      {tools.map(tool => (
        <a key={tool.href} href={tool.href} className={styles.card}>
          <Image
            className={styles.image}
            src={tool.image}
            alt={tool.alt}
            width={tool.width}
            height={tool.height}
            sizes={compact
              ? "(max-width: 768px) 46vw, 270px"
              : "(max-width: 768px) 94vw, (max-width: 1024px) 46vw, (max-width: 1450px) 31vw, 450px"}
          />
          <div className={styles.content}>
            <Title>{tool.name}</Title>
            <p>{compact ? tool.summary : tool.description}</p>
            {!compact && <ul>{tool.features.map(feature => <li key={feature}>{feature}</li>)}</ul>}
            <span className={styles.action}>{tool.action}<span aria-hidden="true">→</span></span>
          </div>
        </a>
      ))}
    </div>
  );
}
