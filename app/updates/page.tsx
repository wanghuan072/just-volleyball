import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import { Suspense, type ReactNode } from "react";
import { updates } from "@/lib/content";
import { getNews } from "@/lib/news";
import { getPrice, getSavedPrice } from "@/lib/steam";
import { gameInfo } from "@/data/game-info";
import websiteChangelog from "@/data/website-changelog.json";
import { pageMetadata, dateLabel } from "@/lib/site";
import { Breadcrumbs, PageIntro } from "@/components/shared";
import styles from "@/styles/updates.module.css";

export const metadata = pageMetadata("/updates/");

function UpdateHistory({ entries, archiveLabel, className = styles.entries }: {
  entries: ReactNode[];
  archiveLabel: string;
  className?: string;
}) {
  const recent = entries.slice(0, 3);
  const older = entries.slice(3);
  return (
    <>
      <ul className={className}>{recent}</ul>
      {older.length > 0 && (
        <details className={styles.archive}>
          <summary>{archiveLabel} <span>{older.length}</span></summary>
          <ul className={className}>{older}</ul>
        </details>
      )}
    </>
  );
}

function WebsiteChangelog() {
  const days = Object.entries(websiteChangelog).sort(([a], [b]) => b.localeCompare(a));
  return (
    <section id="website-changelog" className={`${styles.section} ${styles.websiteSection}`}>
      <header><h2>Website Changelog</h2></header>
      <UpdateHistory archiveLabel="Older website updates" entries={days.map(([date, changes]) => (
        <li key={date}>
          <time className={styles.meta} dateTime={date}>{dateLabel(date)}</time>
          <ol>
            {changes.map(change => (
              <li key={change.id} id={`website-${change.id}`}>
                {"href" in change && change.href ? <a href={change.href}>{change.text}</a> : change.text}
              </li>
            ))}
          </ol>
        </li>
      ))} />
    </section>
  );
}

function ReleasePrice({ price, cached, fetchedAt }: Awaited<ReturnType<typeof getPrice>>) {
  return (
    <section id="release-price" className={styles.section}>
      <header><h2>Release &amp; Price</h2><span>Game information</span></header>
      <ul className={styles.facts}>
        <li><strong>Release date</strong><span>{gameInfo.releaseLabel}</span></li>
        <li><strong>Platform</strong><span>Windows PC · Steam</span></li>
        <li><strong>Developer</strong><span>{gameInfo.developer}</span></li>
        <li><strong>{cached ? "Last recorded US price" : "US Steam price"}</strong><span>{price ? price.final_formatted : "Check Steam for current pricing"}{price && price.discount_percent > 0 ? ` · ${price.discount_percent}% off` : ""}</span></li>
      </ul>
      {fetchedAt && <p className={styles.note}>Price checked {dateLabel(fetchedAt)} · USD · Prices and promotions vary by region.</p>}
      <p className={styles.note}>On December 28, 2026, Steam still listed the US holiday price at $5.59, down from $7.99. The advertised sale ends January 4, 2027.</p>
      <h3>What arrived with the full release</h3>
      <ul className={styles.changes}>
        <li><strong>Save data and character creation</strong><p>Steam Cloud support for save data and the Photo Studio inside the Locker joined the full-release feature set. Customize a player, save appearances and create player pictures.</p></li>
        <li><strong>Courts and environments</strong><p>Nationals Arena, Clouds and Space expanded the map selection. Court variations include evening and night versions of grass and beach environments.</p></li>
        <li><strong>Progression and rewards</strong><p>The release announcement listed more than 60 achievements and awards, daily and weekly goals, and more than 500 unlockable titles. Your profile tracks progress while the Shop and Locker handle appearance choices.</p></li>
        <li><strong>Custom lobbies</strong><p>Lobby modifiers include sweat, player collisions, ball indicators and CPU fill. Hosts can configure a match around the experience their group wants.</p></li>
        <li><strong>Online and offline play</strong><p>Play formats range from 1v1 to 6v6. Practice with bots offline or join online games, and use replay mode to review highlights and capture match moments.</p></li>
        <li><strong>Launch promotion</strong><p>The November 16 announcement described a 38% launch discount lasting approximately eight days. Check the price above and the Steam store for the offer currently available in your region.</p></li>
      </ul>
      <div className={styles.related}><a href="/characters/">Player profiles &amp; rewards →</a><a href="/tools/locker/">Create a player →</a><a href="/characters/shop/">Explore the Shop →</a></div>
      <a className={styles.link} href="https://store.steampowered.com/app/5037200/">View on Steam →</a>
    </section>
  );
}

async function LiveReleasePrice() {
  return <ReleasePrice {...await getPrice()} />;
}

const groups = [
  { id: "patches", title: "Patch Notes & Fixes", label: "Released", items: updates.filter(item => item.version || item.slug === "controller-fixes") },
  { id: "gameplay", title: "Gameplay & Player Tips", label: "Player guidance", items: updates.filter(item => item.slug === "new-player-tips") },
  { id: "upcoming", title: "Upcoming Updates", label: "Planned", items: updates.filter(item => item.slug === "future-updates-ranked-music") },
].map(group => ({
  ...group,
  items: group.items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
}));
const latestPatch = groups[0].items.find(item => item.version);

async function Announcements() {
  const data = await getNews();
  const known = new Set(updates.map(item => item.title));
  const items = data.items.filter(item => !known.has(item.title));
  if (!items.length) return null;
  return <section id="announcements" className={styles.section}>
    <header><h2>More Announcements</h2><span>{data.cached ? "Saved announcements" : "Latest announcements"}</span></header>
    <UpdateHistory archiveLabel="Older announcements" className={styles.announcements} entries={items.map(item => <li key={item.id}><time dateTime={item.publishedAt}>{dateLabel(item.publishedAt)}</time><a href={item.url}>{item.title} ↗</a></li>)} />
  </section>;
}

export default function Page() {
  return <>
    <Breadcrumbs items={[{ name: "Updates", href: "/updates/" }]} />
    <PageIntro title="Just Volleyball Updates — Patch Notes & News" description="Catch up on patch notes, player tips, release information and what’s coming next." />
    <PromoBanner placement="updates" />
    <div className={styles.shell}>
    <aside className={styles.sidebar}>
      {latestPatch && <a className={styles.latest} href={`#${latestPatch.slug}`}>
        <span>Latest game patch</span>
        <strong>v{latestPatch.version}</strong>
        <time dateTime={latestPatch.publishedAt}>{dateLabel(latestPatch.publishedAt)}</time>
      </a>}
      <nav className={styles.nav} aria-label="Update sections">
        <a href="#release-price">Release &amp; Price</a>
        {groups.map(group => <a key={group.id} href={`#${group.id}`}>{group.title}</a>)}
        <a href="#website-changelog">Website Changelog</a>
      </nav>
    </aside>
    <div className={styles.layout}>
      <Suspense fallback={<ReleasePrice {...getSavedPrice()} />}><LiveReleasePrice /></Suspense>
      {groups.map(group => <section key={group.id} id={group.id} className={styles.section}>
        <header><h2>{group.title}</h2><span>{group.label}</span></header>
        {group.id === "patches" && <p className={styles.note}>The latest patch listed on Steam as of December 28, 2026 was 1.1.8, released on December 19.</p>}
        {group.id === "upcoming" && <p className={styles.note}>The November 22 development update below is an archive of the original plans and targets.</p>}
        {group.id === "upcoming" && <p className={styles.note}>Ranked opened in the <a href="#ranked-update-1-10">December 8 update</a> and was marked Beta in <a href="#patch-1-1-6">patch 1.1.6</a>. See the <a href="/guides/ranked/">Ranked guide</a> for the current queue, reconnecting and host reports. The developer’s December 8 update lists netcode, action camera improvements and league mode as work in progress.</p>}
        <UpdateHistory archiveLabel={group.id === "patches" ? "Older patches" : `Older ${group.title.toLowerCase()}`} entries={group.items.map(item => <li key={item.slug} id={item.slug}>
          <div className={styles.meta}><time dateTime={item.publishedAt}>{dateLabel(item.publishedAt)}</time>{item.version && <span>v{item.version}</span>}</div>
          <div><h3>{item.version ? `Patch ${item.version}` : item.slug === "future-updates-ranked-music" ? "Ranked, music & stability improvements" : item.slug === "new-player-tips" ? "New player tips & tricks" : item.title}</h3>
            <p className={styles.note}>{item.summary}</p>
            <ul className={styles.changes}>{item.content.map(change => <li key={change.heading}><strong>{change.heading}</strong><p>{change.text}</p></li>)}</ul>
            {item.slug === "patch-1-1-8" && <div className={styles.related}>
              <a href="/guides/save-file/">Check your save recovery options →</a>
              <a href="/guides/ranked/">Read the Ranked guide →</a>
            </div>}
            <a className={styles.link} href={item.sourceUrl}>Read the Steam announcement →</a>
          </div>
        </li>)} />
      </section>)}
      <PVEarnSlot />
      <WebsiteChangelog />
      <Suspense fallback={null}><Announcements /></Suspense>
    </div>
    </div>
  </>;
}
