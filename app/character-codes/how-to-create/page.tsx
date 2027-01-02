import { PVEarnSlot } from "@/components/pvearn-slot";
import { Breadcrumbs, PageIntro, Panel } from "@/components/shared";
import { pageMetadata } from "@/lib/site";
import styles from "@/styles/site.module.css";
export const metadata = pageMetadata("/character-codes/how-to-create/");
export default function Page() {
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Skins & Codes", href: "/skins/" },
          { name: "Create a Code", href: "/character-codes/how-to-create/" },
        ]}
      />
      <PageIntro
        title="Create Your Own Just Volleyball Character Code"
        description="Build a look in the game, then export it using the game’s sharing tools."
      />
      <Panel className={styles.article}>
        <h2>Export from the game</h2>
        <ol>
          <li>Customize your appearance in the Locker.</li>
          <li>Save it into one of the Locker&apos;s 50 preset slots, then choose Share.</li>
          <li>Use the player card&apos;s Copy code action.</li>
          <li>Save the complete original string somewhere safe.</li>
          <li>
            Keep a separate copy of your original player card if you use Save
            picture.
          </li>
        </ol>
        <h2>Check before sharing</h2>
        <p>
          Import your export into a spare preset and compare the appearance
          yourself. When sharing publicly, include the game version, a real
          preview, your creator name and the required accessories. Code export
          strips the display name; copying a code does not establish authorship
          or grant the recipient ownership of its items.
        </p>
        <h2>Keep the original card</h2>
        <p>
          Editing or cropping an exported card may remove the data used for
          picture imports. Keep the original separately from any decorative
          social-media image.
        </p>
        
        <p>
          <a href="/character-codes/how-to-import/">Read the import guide</a> or{" "}
          <a href="/legal/contact-us/">contact us about a correction</a>.
        </p>
      </Panel>
      <PVEarnSlot />
      <Panel className={styles.article}>
        <h2>Create a code with the website Locker</h2>
        <p>To build a look here, open the <a href="/tools/locker/">Player Locker</a>, choose your face, hair and outfit, then check the preview. Use <strong>Copy appearance code</strong> to copy the complete string. If clipboard access is blocked, select the text in the Game appearance code field and copy it manually.</p>
        <p>Save a preset before trying a different combination. Website presets stay in this browser; they do not appear automatically in your game or on another device. Keep an exported code or download a look JSON as a separate backup. A JSON backup is for loading back into this website, rather than pasting into the game’s code field.</p>
        <h2>Share enough information to recreate the look</h2>
        <p>Send the code as plain text without shortening it or adding spaces inside it. Include a preview and name any required accessories so another player can check what they already own. An appearance code describes a look; it does not transfer chips, unlock items or copy your match progress.</p>
        <p>For picture sharing, keep the downloaded PNG intact. A screenshot can show the outfit but does not carry the original card’s embedded appearance data. If a messaging app converts the picture, send the original as a file or include the text code alongside it.</p>
        <h2>Check the result before publishing</h2>
        <p>Load your saved code back into the website to check that it opens, then test it in your game before describing it as game-tested. Compare the hairstyle, outfit and accessory placement. The website preview uses its own lighting, so colours and fitted items can look different in a match. If import fails, work through the <a href="/guides/appearance-code-troubleshooting/">appearance code troubleshooting guide</a> with the original code still available.</p>
        <p>Moving your presets to a new computer? Follow the <a href="/guides/save-file/">save file checklist</a> before clearing the old device.</p>
      </Panel>
    </>
  );
}
