import { PVEarnSlot } from "@/components/pvearn-slot";
import { PromoBanner } from "@/components/promo-banner";
import { Suspense } from "react";
import pageDates from "@/seo/page-dates.json";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { guides, findGuide } from "@/lib/content";
import { controlRows, guideRedirects, guideImageSize } from "@/data/guides";
import { metadata as makeMetadata, siteUrl, dateLabel } from "@/lib/site";
import { Breadcrumbs, JsonLd, Faq } from "@/components/shared";
import styles from "@/styles/guides.module.css";

import { CopyButton } from "@/components/interactive";
import { ChipBudget } from "@/components/chip-budget";

// Only root-relative internal paths in editorial text can become links.
function paragraphContent(text: string) {
  const parts = text.split(/\[([^\]]+)\]\((\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/(?:#[a-z0-9-]+|[?]look=[a-z0-9-]+)?)\)/g);
  return parts.map((part, i) => {
    if (i % 3 === 0) return part;
    if (i % 3 === 1) return <a key={i} href={parts[i + 1]}>{part}</a>;
    return null;
  });
}

export function generateStaticParams() {
  return [...guides.map(guide=>({slug:guide.slug})),...Object.keys(guideRedirects).map(slug=>({slug}))];
}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  const guide=findGuide(slug);
  return guide ? makeMetadata(guide.seo.title,guide.seo.description,`/guides/${guide.slug}/`) : {};
}
export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p role="status">Opening guide…</p>}>
      <Article params={params} />
    </Suspense>
  );
}
async function Article({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  if(guideRedirects[slug]) redirect(`/guides/${guideRedirects[slug]}/`);
  const guide=findGuide(slug);
  if(!guide) notFound();
  const modified = pageDates[`/guides/${guide.slug}/` as keyof typeof pageDates]?.lastModified;
  return <>
    <Breadcrumbs items={[{name:"Guides",href:"/guides/"},{name:guide.shortTitle,href:`/guides/${guide.slug}/`}]}/>
    <header className={styles.articleHero}>
      <div><p className={styles.category}>{guide.category}</p><h1>{guide.title}</h1><p>{guide.description}</p><span className={styles.date}>Updated {modified ? dateLabel(modified) : "November 24, 2026"}</span></div>
      <Image src={guide.image} alt={guide.imageAlt} {...guideImageSize(guide.image)} sizes="(max-width:900px) 90vw, 560px" loading="eager"/>
    </header>
    <PromoBanner placement="guide_detail" />
    <div className={styles.articleLayout}>
      <aside className={styles.contents}><h2>In this guide</h2><nav aria-label="Table of contents">{guide.sections.map((section,index)=><a href={section.chipBudget ? "#calculator" : `#section-${index}`} key={section.heading}>{section.heading}</a>)}<a href="#questions">Frequently asked questions</a></nav><a className={styles.back} href="/guides/">← All guides</a></aside>
      <article className={styles.article}>
        <p className={styles.context}>{guide.status}</p>
        {guide.sections.map((section,index)=><section id={section.chipBudget ? "calculator" : `section-${index}`} key={section.heading}>
          <h2>{section.heading}</h2>
          {section.paragraphs.map(paragraph=><p key={paragraph}>{paragraphContent(paragraph)}</p>)}
          {section.copyPath && <CopyButton code={section.copyPath} label="Copy folder path" />}
          {section.chipBudget && <ChipBudget />}
          {guide.slug==="controls"&&index===0&&<div className={styles.table}><table><thead><tr><th>Input</th><th>Default action</th></tr></thead><tbody>{controlRows.map(([input,action])=><tr key={input}><td>{input}</td><td>{action}</td></tr>)}</tbody></table></div>}
          {section.steps&&<ol>{section.steps.map(step=><li key={step}>{step}</li>)}</ol>}
          {section.table && <div className={styles.table}><table>
            <caption>{section.table.caption}</caption>
            <thead><tr>{section.table.headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
            <tbody>{section.table.rows.map(row => <tr key={row[0]}>{row.map((cell, index) => index === 0
              ? <th key={index} scope="row">{cell}</th>
              : <td key={index}>{cell}</td>)}</tr>)}</tbody>
          </table></div>}
          {section.image && <figure className={styles.figure}>
            <Image src={section.image.src} alt={section.image.alt}
              {...guideImageSize(section.image.src)}
              sizes="(max-width:760px) 86vw, (max-width:1200px) 65vw, 950px" />
            <figcaption>{section.image.caption}</figcaption>
          </figure>}
        </section>)}
        <PVEarnSlot />
        <section id="questions"><Faq items={guide.faq}/></section>
        {guide.related.length > 0 && <div className={styles.actions}><a href="/updates/">Read game updates →</a>{guide.slug==="demo"?<a href="/tools/locker/">Explore outfits →</a>:<a href="/characters/">Explore your player →</a>}</div>}
      </article>
    </div>
    {guide.related.length > 0 && <section className={styles.topic}><h2>Keep exploring</h2><div className={styles.related}>{guide.related.map(slug=>{const other=findGuide(slug);return other&&<a href={`/guides/${slug}/`} key={slug}><h3>{other.shortTitle}</h3><p>{other.description}</p><span>Read guide →</span></a>;})}</div></section>}
    <JsonLd data={{"@context":"https://schema.org","@type":"Article",headline:guide.title,description:guide.description,dateModified:modified,mainEntityOfPage:siteUrl+`/guides/${guide.slug}/`,image:siteUrl+guide.image,author:{"@type":"Organization",name:"Just Volleyball",url:siteUrl+"/about/"}}}/>
  </>;
}
