import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import catalog from "@/data/locker-catalog.json";
import cosmetics from "@/data/cosmetic-updates.json";
import { LockerStudio, type LockerCatalog } from "@/components/locker-studio";
import { Breadcrumbs, Panel } from "@/components/shared";
import { pageMetadata } from "@/lib/site";
import styles from "@/styles/site.module.css";

export const metadata = pageMetadata("/tools/locker/");
export default function Page(){return <><Breadcrumbs items={[{name:"Tools",href:"/tools/"},{name:"Locker",href:"/tools/locker/"}]}/><LockerStudio catalog={catalog as unknown as LockerCatalog}/>
  <PromoBanner placement="locker" />
  <Panel className={styles.article}>
    <h2>Check your look from more than one angle</h2>
    <p>Drag across the player preview to rotate and tilt it. After adding an accessory, check the sides as well as the front, especially if you change its position or scale. Switch between captain uniform and gym outfit to check the clothing you intend to use. Voice settings are saved with the look, but this preview does not play voice audio.</p>
    <h2>Save locally, then export a backup</h2>
    <p>Moving to another PC? Keep a separate copy of each look. The <a href="/guides/save-file/">Windows save file guide</a> covers your in-game profiles and presets.</p>
    <p>Use <strong>save look on this device</strong> or the Presets section to keep a combination in this browser. You can store up to 50 presets. They are not an online account backup: another browser or device will not have them, and clearing website data can remove them.</p>
    <p>Copy the appearance code for sharing. Download look JSON if you want an editable backup to load into this website later. Download PNG and the Studio player-card export include appearance data in the PNG; keep that original file if you want to import the picture again.</p>
    <PVEarnSlot />
    <h2>Import a look without losing the original</h2>
    <p>Save your current preset first. In Presets, paste a complete JV1 or JV2 code and choose <strong>Import and preview</strong>, or select an original PNG player card. Choose a PNG up to 8 MB. The Locker reads the embedded code first and scans for a player QR code if the file has no embedded code. A portrait alone won’t work.</p>
    <p>If a file will not open, try the original text code rather than a cropped or converted image. The <a href="/guides/appearance-code-troubleshooting/">troubleshooting guide</a> explains how to check a code and card separately.</p>
    <h2>Previewing an item does not unlock it</h2>
    <p>The editor does not check your game inventory or spend chips. Before taking a shared look into the game, check its required accessories in the <a href="/characters/shop/">Shop</a>. In-game lighting, team uniforms and accessory fitting can differ from this browser preview; confirm the final result in your game before sharing it as tested.</p>
    <h2>What the browser Locker can preview</h2>
    <p>The editable parts and try-on models use the v{catalog.gameVersion} catalog. Patch notes were checked through v{cosmetics.reviewedThrough}. The in-game Locker added independent left and right socks in <a href="/updates/#patch-1-0-5">v1.0.5</a>. JV2 revision 4 imports keep separate sock settings and newer accessory IDs. The preview uses one pair of socks and lists any pieces it cannot show. The <a href="/characters/shop/#catalog-coverage">Shop catalog notes</a> explain which newer titles and effects can be looked up and where their prices come from.</p>
  </Panel>
</>;}
