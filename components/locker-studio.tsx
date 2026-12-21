"use client";

import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import Image from "next/image";
import { LockerCardStudio } from "./locker-card-studio";
import { frontOrbit, type Orbit } from "./preview-orbit";
import type { PlayerPreviewHandle } from "./local-player-preview";
import { SkinStage } from "./skin-stage";
import { encodeLocalLook, decodeLocalLook, previewNotice } from "@/lib/local-look";
import faceAssets from "@/public/models/locker/faces/index.json";
import accessoryColours from "@/data/locker-accessory-colours.json";
import { validateLockerInput } from "@/lib/locker-validation";

import { embedAppearanceCodeInPng, readPlayerCard } from "@/lib/appearance-png";
import { readLookOutfit, shopHref, tryOnAccessory, type AccessoryCategory, type LookOutfit } from "@/lib/shop-look";
import styles from "@/styles/locker.module.css";

type Config = Record<string, unknown>;
type Option = { value: string | number; label: string; color?:string; image?:string };
type Field = { key: string; label: string; kind: string; default: unknown; min?: number; max?: number; step?: number; options?: Option[]; section: string };
export type LockerCatalog = { hair: {id:string;label:string;image?:string}[]; facialHair: {id:string;label:string;image?:string}[]; faces: Record<string,{id:string;label:string;index:number;image?:string}[]>; accessories:{id:string;label:string;category:string;price:number;supporter:boolean;availableInBuild?:boolean}[]; fields:Field[]; defaults:Config };
type Result = { image:string; config:Config; code:string; missingAccessories?:string[]; requiredAccessories?:string[]; alphaBounds?:[number,number,number,number]; width?:number; height?:number; orbitAtlas?: never };
type Saved = {name:string;config:Config};
const sections = ["face", "body", "voice", "hair", "accessories", "outfit", "presets", "studio"];
const symbols:Record<string,string>={face:"☻",body:"♟",voice:"♪",hair:"♛",accessories:"♧",outfit:"♙",presets:"▣",studio:"▧"};
const slots = ["head","head2","head3","face","face2","face3","extra","extra2","extra3"];
const faceKeys = { eyes: "es", brows: "bs", nose: "ns", mouth: "ms", blush: "blsh" } as const;
const isObject = (v: unknown): v is Config => !!v && typeof v === "object" && !Array.isArray(v);
const dict = (v:unknown): Config => isObject(v) ? v : {};
function normalizeAccessorySlots(config: Config): Config {
  if (!isObject(config.acc)) return config;
  return { ...config, acc: Object.fromEntries(
    Object.entries(config.acc).filter(([, value]) => !isObject(value) || Object.keys(value).length > 0),
  ) };
}
function shopAccessory(catalog: LockerCatalog, id: string | null) {
  const item = catalog.accessories.find(entry => entry.id === id && entry.availableInBuild && entry.price > 0);
  if (!item || !["head", "face", "extra"].includes(item.category)) return null;
  return { id: item.id, category: item.category as AccessoryCategory };
}
function download(name:string, data:string) { const a=document.createElement("a");a.href=data;a.download=name;a.click(); }

type History = {past:Config[];present:Config;future:Config[]};
type Action = {type:"set";value:Config|((c:Config)=>Config)}|{type:"undo"|"redo"};
function historyReducer(s:History,a:Action):History { if(a.type==="undo")return s.past.length?{past:s.past.slice(0,-1),present:s.past[s.past.length-1],future:[s.present,...s.future]}:s;if(a.type==="redo")return s.future.length?{past:[...s.past,s.present],present:s.future[0],future:s.future.slice(1)}:s;if(a.type==="set")return {past:[...s.past.slice(-39),s.present],present:typeof a.value==="function"?a.value(s.present):a.value,future:[]};return s;}
export function LockerStudio({catalog}:{catalog:LockerCatalog}) {
  const [{present:config,past,future},dispatch]=useReducer(historyReducer,{past:[],present:catalog.defaults,future:[]});
  const setConfig=useCallback((value:Config|((c:Config)=>Config))=>dispatch({type:"set",value}),[]);
  const [section,setSection]=useState("face");
  const [faceTab,setFaceTab]=useState("look");
  const [hairTab,setHairTab]=useState("hair");
  const [renderedConfig,setRenderedConfig]=useState("");
  const [renderedContext,setRenderedContext]=useState("");
  const [orbit,setOrbit]=useState(frontOrbit);
  const { yaw, pitch } = orbit;
  const [outfit,setOutfit]=useState<LookOutfit>("uniform");
  const [view,setView]=useState<"full" | "head">("full");
  const [result,setResult]=useState<Result|null>(null);
  const [previewReady,setPreviewReady]=useState<Config>();
  const [busy,setBusy]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [openingShop,setOpeningShop]=useState(false);
  const [message,setMessage]=useState("Preparing your player…");
  const [available,setAvailable]=useState<boolean|null>(null);
  const [auto,setAuto]=useState(true);
  const [importError,setImportError]=useState("");
  const [importStatus,setImportStatus]=useState("");
  const [readingCard,setReadingCard]=useState(false);
  const [code,setCode]=useState("");
  const [json,setJson]=useState("");
  const [saved,setSaved]=useState<Saved[]>([]);
  const [name,setName]=useState("");
  const [search,setSearch]=useState("");
  const previewRef=useRef<PlayerPreviewHandle>(null);
  const importing=useRef(false);
  const version=useRef(0);
  const mounted=useRef(true);
  const initialCode=useRef("");const importedLink=useRef(false);
  const initialOutfit=useRef<LookOutfit>("uniform");
  const initialItem=useRef<ReturnType<typeof shopAccessory>>(null);
  
  useEffect(()=>{
    mounted.current=true;
    const params = new URLSearchParams(window.location.search);
    initialCode.current = params.get("code") ?? "";
    initialOutfit.current = readLookOutfit(params.get("outfit"));
    initialItem.current = shopAccessory(catalog, params.get("item"));
    const item = initialItem.current;
    const shouldApply = item && !initialCode.current;
    const resetNavigation = (event: PageTransitionEvent) => { if (event.persisted) setOpeningShop(false); };
    window.addEventListener("pageshow", resetNavigation);
    queueMicrotask(()=>{if(mounted.current){setAvailable(true);setMessage("Ready to customize");}});
    let cancelled = false;
    queueMicrotask(()=>{
      if (cancelled) return;
      setOutfit(initialOutfit.current);
      if (item) setSection("accessories");
      if (shouldApply) {
        initialItem.current = null;
        setConfig(current => tryOnAccessory(current, item.id, item.category)?.config ?? current);
      }
      try {
        const presets=JSON.parse(localStorage.getItem("jv-locker-presets")??"[]");
        if(Array.isArray(presets))setSaved(presets.filter(s=>s&&typeof s.name==="string"&&s.config&&typeof s.config==="object"&&!Array.isArray(s.config)).slice(0,50));
      } catch {}
    });
    return()=>{cancelled=true; mounted.current=false; window.removeEventListener("pageshow", resetNavigation);};
  },[catalog,setConfig]);
  const render=useCallback(async function run(payload:Record<string,unknown>) {
    const current=++version.current;
    if(payload.code){
      importing.current=true;
      setImportError("");
      setImportStatus("Reading appearance code…");
    }
    setBusy(true);
    try {
      const appearance=payload.code?await decodeLocalLook(String(payload.code)):payload.config as Config;
      let configValue=normalizeAccessorySlots({...catalog.defaults,...appearance});
      const item = payload.code ? initialItem.current : null;
      if (item) configValue = tryOnAccessory(configValue,item.id,item.category)?.config ?? configValue;
      const appearanceCode=await encodeLocalLook(configValue);
      if(!mounted.current||current!==version.current)return;
      const required=Object.values(dict(configValue.acc)).flatMap(v=>typeof dict(v).id==="string"&&dict(v).id?[String(dict(v).id)]:[]);
      setResult({config:configValue,code:appearanceCode,image:"",requiredAccessories:required});
      setRenderedContext(JSON.stringify([payload.outfit,payload.view]));
      setRenderedConfig(JSON.stringify(payload.code?configValue:payload.config));
      setMessage("Updating player preview…");
      if(payload.code){
        initialCode.current="";initialItem.current=null;
        setConfig(configValue);setCode("");setImportStatus("Look imported.");
      }
    }catch(error){
      if(mounted.current&&current===version.current){
        if (payload.code) {
          initialCode.current="";initialItem.current=null;
          setImportStatus("");
          setImportError(error instanceof Error ? error.message : "Could not import this look.");
        }
        setMessage(error instanceof Error?error.message:"Could not load this look.");
      }
    } finally {
      if(current===version.current){
        importing.current=false;
        if(mounted.current)setBusy(false);
      }
    }
  },[catalog.defaults,setConfig]);
  useEffect(()=>{if(!available||importedLink.current||!initialCode.current)return;importedLink.current=true;void render({code:initialCode.current,...frontOrbit,outfit:initialOutfit.current,view:"full"});},[available,render]);
  const renderCurrent = useEffectEvent(() => {
    if (!importing.current) {
      if (renderedConfig !== JSON.stringify(config) || renderedContext !== JSON.stringify([outfit, view])) {
        void render({ config, ...orbit, outfit, view });
      }
    }
  });
  useEffect(()=>{
    if(!available||!auto||initialCode.current)return;
    const timer=setTimeout(()=>renderCurrent(),0);
    return()=>clearTimeout(timer);
  },[config,outfit,view,auto,available]);
  function rotatePlayer(next: Orbit) {
    if (importing.current || (next.yaw === yaw && next.pitch === pitch)) return;
    setOrbit(next);
  }
  const currentPreview = !!result && previewReady === result.config &&
    renderedContext === JSON.stringify([outfit, view]) && renderedConfig === JSON.stringify(config);
  const readyShopCode = renderedConfig === JSON.stringify(config) ? result?.code : undefined;
  async function openCurrentLookInShop() {
    setOpeningShop(true);
    try {
      const code = await encodeLocalLook(normalizeAccessorySlots(config));
      window.location.assign(shopHref(undefined, undefined, code, outfit));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not open this look in the Shop.");
      setOpeningShop(false);
    }
  }
  async function exportPlayer() {
    if (!currentPreview || exporting || !result) return;
    setExporting(true);
    try {
      const image=previewRef.current?.capture(result.config);
      if(!image||!result?.code)throw Error("The player preview is not ready yet.");
      const raw=Uint8Array.from(atob(image.split(",")[1]),c=>c.charCodeAt(0));
      const png=embedAppearanceCodeInPng(raw,result.code);
      const url=URL.createObjectURL(new Blob([new Uint8Array(png)],{type:"image/png"}));
      download("just-volleyball-player.png",url);setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not export the portrait.");
    } finally {
      setExporting(false);
    }
  }
  function change(key:string,value:unknown){setConfig(c=>{const extra:Config={};if(key==="skc")extra.skx=true;if(key==="vo")extra.vp=([.78,.92,1,1.12,1.3][Number(value)]-.78)/.52;if(["hair","hcol","hc"].includes(key)){extra.hcols=[];extra.hgrad=[];}if(key==="hc"){const colour=catalog.fields.find(f=>f.key==="hc")?.options?.find(o=>o.value===value)?.color;if(colour)extra.hcol=colour.replace(/^#/,"");}return {...c,[key]:value,...extra};});}
  function editField(f:Field,value:unknown){if(f.section==="gear"&&outfit!=="uniform")setConfig(c=>({...c,gg:{...dict(c.gg),[f.key]:value}}));else change(f.key,value);}
  function accessoryField(slot:string,key:string,value:unknown){setConfig(c=>{const acc=dict(c.acc);return {...c,acc:{...acc,[slot]:{...dict(acc[slot]),[key]:value}}};});}
  function equip(slot: string, id: string) {
    setConfig(current => {
      const acc = { ...dict(current.acc) };
      if (id) acc[slot] = { id };
      else delete acc[slot];
      return { ...current, acc };
    });
  }
  function faceOptions() {
    const category = (faceTab === "look" ? "blush" : faceTab) as keyof typeof faceKeys;
    const items = catalog.faces[category] ?? [];
    if (category === "brows" || category === "nose") return [{ id: "none", label: "None", index: -1 }, ...items];
    return items;
  }
  function chooseFace(item: ReturnType<typeof faceOptions>[number]) {
    const category = (faceTab === "look" ? "blush" : faceTab) as keyof typeof faceKeys;
    if (category === "blush") setConfig(c => ({ ...c, bl: true, blk: item.id, blsh: item.index }));
    else change(faceKeys[category], item.index);
  }
  function savePresets(items:Saved[]){try{localStorage.setItem("jv-locker-presets",JSON.stringify(items));setSaved(items);setMessage("Saved on this device");}catch{setMessage("Device storage is unavailable or full.");}}
  const activeGear = outfit === "uniform" ? config : { ...config, ...dict(config.gg) };
  const fields = catalog.fields.filter(field => {
    const { key } = field;
    if (section === "hair") return field.section === "hair" && key !== "hair" && key !== "fh" &&
      (hairTab === "beard" ? key.startsWith("f") && Boolean(config.fh) : !key.startsWith("f") && Boolean(config.hair));
    if (section !== "outfit") return field.section === section;
    if (field.section === "gear") {
      if (["sk", "skl"].includes(key)) return activeGear.gso !== false;
      if (["kps", "kpsl", "kpw", "kpm", "kp", "kpl"].includes(key) && activeGear.gkp === false) return false;
      if (["kpsl", "kpl"].includes(key)) return activeGear.kpm === false;
      if (key === "shl") return activeGear.shm === false;
      return true;
    }
    if (field.section !== "outfit" || key.startsWith("kh.")) return false;
    if (outfit === "uniform") return key === "num" || key === "kst";
    if (key === "hdc" || key === "hdx") return Number(config.gsh) === 3 && (key !== "hdc" || config.hdx === true);
    return ["gt", "gs", "gsh"].includes(key) || (outfit === "pinny" && key === "num");
  });
  function control(f:Field){const value=(f.section==="gear"&&outfit!=="uniform"?(dict(config.gg)[f.key]??config[f.key]):config[f.key])??f.default;return <label key={f.key} className={styles.control}><span>{f.label}</span>{f.key==="lh"?<div className={styles.chips}><button aria-pressed={!value} onClick={()=>change("lh",false)}>right handed</button><button aria-pressed={Boolean(value)} onClick={()=>change("lh",true)}>left handed</button></div>:f.kind==="boolean"?<input type="checkbox" checked={Boolean(value)} onChange={e=>editField(f,e.target.checked)}/>:f.kind==="color"?<input type="color" value={`#${String(value).replace(/^#/,"")}`} onChange={e=>editField(f,e.target.value.slice(1))}/>:f.key==="skin"?<div className={styles.swatches}>{f.options?.map(o=><button key={o.value} aria-label={o.label} aria-pressed={value===o.value} style={{background:o.color?`#${o.color.replace(/^#/,"")}`:undefined}} onClick={()=>setConfig(c=>({...c,skin:o.value,skx:false}))}/>)}</div>:f.kind==="select"&&["hs","ear","slen","shl"].includes(f.key)?<div className={styles.chips}>{f.options?.map(o=><button key={o.value} aria-pressed={String(value)===String(o.value)} onClick={()=>editField(f,o.value)}>{o.label}</button>)}</div>:f.key==="kst"?<div className={styles.kitGrid}>{f.options?.map(o=><button key={o.value} aria-label={o.label} aria-pressed={Number(value)===Number(o.value)} onClick={()=>change("kst",Number(o.value))}>{o.image&&<Image src={o.image} width={160} height={160} unoptimized alt={o.label}/>}<span>{o.label}</span></button>)}</div>:f.kind==="select"?<select value={String(value)} onChange={e=>editField(f,typeof f.options?.find(o=>String(o.value)===e.target.value)?.value==="number"?Number(e.target.value):e.target.value)}>{f.options?.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:<div className={styles.range}><input type="range" min={f.min??0} max={f.max??(f.kind==="integer"?99:1)} step={f.step??(f.kind==="integer"?1:0.02)} value={Number(value)} onChange={e=>editField(f,Number(e.target.value))}/><output>{Number(value).toFixed(f.kind==="integer"?0:2)}</output></div>}</label>;}
  return <div className={styles.studio}>
    <header className={styles.lockerHeading}>
      <h1>Just Volleyball Locker</h1>
      {readyShopCode ? (
        <a className={styles.shopLink} href={shopHref(undefined, undefined, readyShopCode, outfit)}>
          Try this look in Shop <span aria-hidden="true">→</span>
        </a>
      ) : (
        <button className={styles.shopLink} type="button" disabled={!available || openingShop || busy}
          onClick={() => void openCurrentLookInShop()}>
          {openingShop ? "Opening Shop…" : "Try this look in Shop"} <span aria-hidden="true">→</span>
        </button>
      )}
    </header>
    <section className={styles.preview} aria-label="Player preview">
      <div className={styles.previewTitle}><h2>Player preview</h2><label>Outfit<select value={outfit} onChange={e=>setOutfit(readLookOutfit(e.target.value))}><option value="uniform">Captain uniform</option><option value="casual">Gym outfit</option><option value="pinny">Training pinny</option></select></label></div>
        <SkinStage previewRef={previewRef} viewportClassName={styles.stage} config={result?.config??catalog.defaults} outfit={outfit} view={view} onViewChange={setView}
          orbit={orbit} onOrbit={rotatePlayer} onImage={image=>setResult(current=>current?{...current,image}:current)}
          onReady={() => { if (result) { setPreviewReady(result.config); setMessage("Preview updated"); } }}
          onError={error => { setPreviewReady(undefined); setMessage(error); }} />
      <div className={styles.previewFooter}>
        <p role="status" className={styles.status}>{message}</p>
        {previewNotice(result?.config) && <p className={styles.note}>{previewNotice(result?.config)}</p>}
        <div className={styles.row}>
          <label><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/> Auto update</label>
          <button disabled={available!==true} onClick={()=>void render({config,...orbit,outfit,view})}>Update preview</button>
        </div>
      </div>
      <details className={styles.sharePanel}>
        <summary>Share &amp; export</summary>
        <div className={styles.row}><button disabled={!result||busy||exporting||!currentPreview} onClick={()=>void exportPlayer()}>{exporting ? "Rendering PNG…" : "Download PNG"}</button><button disabled={!result?.code||busy||renderedConfig!==JSON.stringify(config)} onClick={async()=>{try{await navigator.clipboard.writeText(result!.code);setMessage("Appearance code copied");}catch{setMessage("Copy the code from the export field below.");}}}>Copy appearance code</button></div>
        {result?.code&&<label className={styles.export}><span>Game appearance code</span><textarea readOnly value={result.code} rows={3}/></label>}
        <p className={styles.note}>The web Locker exports a JV1 code. Preview it in your current Steam game before applying it. Appearance codes and JSON backups work without the 3D preview. PNG export needs a rendered player.</p>
        <button onClick={() => download("just-volleyball-look.json", `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(config, null, 2))}`)}>Download look JSON</button>
        {!!(result?.requiredAccessories??result?.missingAccessories)?.length&&<p className={styles.note}>Required items: {(result?.requiredAccessories??result?.missingAccessories)?.join(", ")}. Importing does not unlock them.</p>}
      </details>
    </section>
    <section className={styles.editor} aria-label="Appearance editor">
      <div className={styles.tabs} role="tablist" aria-label="Appearance categories">{sections.map(s=><button key={s} role="tab" aria-selected={s===section} onClick={()=>{setSection(s);setSearch("");}}><span aria-hidden="true">{symbols[s]}</span>{s==="outfit"?"outfits":s}</button>)}</div>
      <div className={styles.controls}>
        <h2>{section==="outfit"?"outfits":section}</h2>
        {section==="face"&&<div className={styles.faceTabs}>{["look","eyes","brows","nose","mouth"].map(t=><button key={t} aria-pressed={faceTab===t} onClick={()=>setFaceTab(t)}>{t}</button>)}</div>}
        {section==="voice"&&<p>Voice settings are saved with your look. Audio playback is not available in this portrait preview.</p>}
        {section==="studio"&&<LockerCardStudio image={result?.image} code={result?.code} orbit={orbit} disabled={busy||!result||!currentPreview}/> }
        {section==="hair"&&<><div className={styles.faceTabs}><button aria-pressed={hairTab==="hair"} onClick={()=>setHairTab("hair")}>hair</button><button aria-pressed={hairTab==="beard"} onClick={()=>setHairTab("beard")}>facial hair</button></div><div className={styles.hairGrid}>{(hairTab==="hair"?catalog.hair:catalog.facialHair).map(h=><button key={h.id} aria-label={h.label} aria-pressed={String(config[hairTab==="hair"?"hair":"fh"]??"")===h.id} onClick={()=>change(hairTab==="hair"?"hair":"fh",h.id)}>{h.image?<Image src={h.image} width={160} height={160} alt={h.label} unoptimized/>:<span className={styles.hairPlaceholder}>{h.id?"♛":"○"}</span>}<span>{h.label}</span></button>)}</div></>}
        {section==="face"&&faceTab==="look"&&catalog.fields.filter(f=>["skin","skx","skc"].includes(f.key)).map(control)}
        {section!=="face"&&fields.map(control)}
        {section==="face"&&faceTab==="look"&&fields.filter(f=>["bl","blc"].includes(f.key)).map(control)}
        
        
        {section === "face" && <details open>
          <summary>{faceTab === "look" ? "blush" : "select a shape"}</summary>
          <div className={styles.faceGrid}>{faceOptions().map(item => {
            const category = (faceTab === "look" ? "blush" : faceTab) as keyof typeof faceKeys;
            const sources = faceAssets[category] as { base?: string }[];
            const image = ("image" in item ? item.image : undefined) || sources[item.index]?.base;
            const active = category === "blush"
              ? config.bl === true && Number(config.blsh ?? 0) === item.index
              : Number(config[faceKeys[category]]) === item.index;
            return <button key={item.index} type="button" title={item.label} aria-pressed={active} onClick={() => chooseFace(item)}>
              {image && (category === "blush"
                ? <span className={styles.blushShape} aria-hidden="true" style={{
                  backgroundColor: "#" + String(config.blc ?? "f58585").replace(/^#/,""),
                  maskImage: 'url("' + image + '")', WebkitMaskImage: 'url("' + image + '")',
                }} />
                : <Image src={image} width={256} height={128} unoptimized alt="" />)}
              <span>{item.label}</span>
            </button>;
          })}</div>
        </details>}
        {section==="face"&&<details className={styles.adjust}><summary>adjust {faceTab==="look"?"blush":faceTab}</summary>{fields.filter(f=>faceTab==="look"?["bz","bw","bhy","bx","bo","blr"].includes(f.key):faceTab==="eyes"?["eyc","elc","ez","ew","eyz","eh","ex","er","epx"].includes(f.key):faceTab==="brows"?["bwc","bh","br","bsp","bsz","bwid","bht","bpx"].includes(f.key):faceTab==="nose"?f.key.startsWith("n")&&f.key!=="ns":f.key.startsWith("m")&&f.key!=="ms").map(control)}</details>}
        {section==="accessories"&&<><p>Up to nine slots. Reusing an item does not grant ownership.</p><input aria-label="Filter accessory options" placeholder="Filter accessories…" value={search} onChange={e=>setSearch(e.target.value)}/>{slots.map(slot=>{const acc=dict(config.acc);const item=dict(acc[slot]);const palette=(accessoryColours as Record<string,string[]>)[String(item.id)]??[];return <div key={slot}><label className={styles.control}><span>{slot}</span><select value={String(item.id??"")} onChange={e=>equip(slot,e.target.value)}><option value="">None</option>{typeof acc.id==="string" && acc.id && !catalog.accessories.some(a=>a.id===acc.id) && <option value={acc.id}>{acc.id} · Preview unavailable</option>}{catalog.accessories.filter(a=>a.label.toLowerCase().includes(search.toLowerCase())||a.id===item.id).map(a=><option key={a.id} value={a.id} disabled={a.availableInBuild===false}>{a.label} · {a.availableInBuild===false?"Unavailable in this build":a.supporter?"Supporter":`${a.price} chips`}</option>)}</select></label>{Boolean(item.id)&&<details><summary>adjust {slot}</summary>{!palette.length&&<p className={styles.note}>This item has fixed material colours.</p>}<div className={styles.accessoryColours}>{palette.map((defaultColour,i)=><label key={i}><span>Colour {i+1}</span><input type="color" value={`#${String((item.cols as string[]|undefined)?.[i]||defaultColour).replace(/^#/,"")}`} onChange={e=>{const cols=[...((item.cols as string[])??[])];while(cols.length<=i)cols.push("");cols[i]=e.target.value.slice(1);accessoryField(slot,"cols",cols);}}/></label>)}</div>{palette.length>0&&<button onClick={()=>setConfig(c=>{const entries=dict(c.acc);return {...c,acc:{...entries,[slot]:{...dict(entries[slot]),cols:[],grads:[]}}};})}>Reset item colours</button>}{["px","py","pz","rx","ry","rz","sc","sx","sy","sz"].map(key=><label key={key} className={styles.control}><span>{({px:"Move horizontal",py:"Move vertical",pz:"Move depth",rx:"Rotate X",ry:"Rotate Y",rz:"Rotate Z",sc:"Overall scale",sx:"Scale X",sy:"Scale Y",sz:"Scale Z"} as Record<string,string>)[key]}</span><div className={styles.range}><input type="range" min="0" max="1" step="0.02" value={Number(item[key]??0.5)} onChange={e=>accessoryField(slot,key,Number(e.target.value))}/><output>{Number(item[key]??0.5).toFixed(2)}</output></div></label>)}<label className={styles.control}><span>Flip item</span><input type="checkbox" checked={Boolean(item.fl)} onChange={e=>accessoryField(slot,"fl",e.target.checked)}/></label></details>}</div>;})}<p>Additional imported slots and per-material gradients are preserved in the complete configuration below.</p></>}
        {section==="outfit"&&<p className={styles.note}>Editing {outfit==="uniform"?"uniform equipment":"gym equipment (casual and pinny)"}. Change “showing” above the player to switch equipment sets.</p>}
        {section==="outfit"&&outfit==="uniform"&&<fieldset><legend>Captain kit colours</legend>{["Jersey","Shorts","Trim","Number"].map((label,i)=><label key={label} className={styles.control}><span>{label}</span><input type="color" value={`#${String((config.kh as string[]|undefined)?.[i]??"ffffff")}`} onChange={e=>{const kh=[...((config.kh as string[])??["4d8cf2","17171c","ffffff","ffffff"])];kh[i]=e.target.value.slice(1);change("kh",kh);}}/></label>)}</fieldset>}
        {section==="presets"&&<><label className={styles.export}>
          <span>Import a JV1 / JV2 appearance code</span>
          <textarea rows={4} value={code} disabled={readingCard} onChange={e=>{
            setCode(e.target.value);setImportError("");setImportStatus("");
          }} placeholder="JV2:…"/>
        </label>
        <button className={styles.primary} disabled={!code.trim()||available!==true||readingCard||busy}
          onClick={()=>void render({code:code.trim(),...orbit,outfit,view})}>Import and preview</button>
        {importError && <p role="alert" className={styles.importError}>{importError}</p>}
        {importStatus && <p role="status" className={styles.importStatus}>{importStatus} {importStatus === "Look imported." && previewNotice(result?.config)}</p>}
        <label className={styles.export}>
          <span>Import a game-exported PNG player card</span>
          <input type="file" accept="image/png,.png" disabled={available!==true||readingCard||busy} onChange={async e=>{
            const input=e.currentTarget;
            const file=input.files?.[0];
            if(!file)return;
            setReadingCard(true);setImportError("");setImportStatus("Reading player card…");
            try {
              const imported=await readPlayerCard(file);
              setCode(imported);
              await render({code:imported,...orbit,outfit,view});
            } catch(error) {
              setImportStatus("");
              setImportError(error instanceof Error?error.message:"Could not read the player card.");
            } finally {
              input.value="";setReadingCard(false);
            }
          }}/>
          <small>Use a PNG with embedded appearance data or a readable player QR code. Up to 8 MB, processed on your device.</small>
        </label><hr/><label className={styles.control}><span>Preset name</span><input value={name} maxLength={60} onChange={e=>setName(e.target.value)} placeholder="My look"/></label><button disabled={saved.length>=50} onClick={()=>savePresets([...saved,{name:name.trim()||`Look ${saved.length+1}`,config}])}>Save on this device · {saved.length}/50</button>{saved.map((s,i)=><div key={i} className={styles.saved}><button onClick={()=>{setConfig(s.config);setMessage(`Loaded ${s.name}`);}}>{s.name}</button><button aria-label={`Remove ${s.name}`} onClick={()=>savePresets(saved.filter((_,n)=>n!==i))}>Remove</button></div>)}<button onClick={()=>download("just-volleyball-look.json",`data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(renderedConfig===JSON.stringify(config)?result?.config??config:config,null,2))}`)}>Download look JSON</button><label className={styles.export}><span>Load look JSON</span><input type="file" accept="application/json,.json" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>128000)throw Error("File too large");const parsed=JSON.parse(await file.text());if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("Expected a look object");setConfig(validateLockerInput({config:normalizeAccessorySlots(parsed)}).config!);setMessage("Configuration loaded");}catch(error){setMessage(error instanceof Error?error.message:"Invalid JSON");}e.target.value="";}}/></label></>}
        <details className={styles.advanced} onToggle={e=>{if(e.currentTarget.open)setJson(JSON.stringify(config,null,2));}}><summary>Complete appearance configuration</summary><p>Edit appearance fields, accessory transforms and material colours. Import/export keeps appearance fields, including additional settings in imported looks.</p><textarea aria-label="Complete appearance JSON" rows={12} value={json} onChange={e=>setJson(e.target.value)}/><button onClick={()=>{try{const parsed=JSON.parse(json);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("Expected an object");setConfig(parsed);setMessage("Configuration applied");}catch(error){setMessage(error instanceof Error?error.message:"Invalid JSON");}}}>Apply configuration</button></details>
      </div>
      <footer className={styles.editorFooter}>
        <div className={styles.history}><button disabled={!past.length} onClick={()=>dispatch({type:"undo"})}>undo</button><button disabled={!future.length} onClick={()=>dispatch({type:"redo"})}>redo</button><button onClick={()=>{const r=catalog.faces;setConfig(c=>({...c,hair:catalog.hair[Math.floor(Math.random()*catalog.hair.length)].id,es:r.eyes[Math.floor(Math.random()*r.eyes.length)].index,ms:r.mouth[Math.floor(Math.random()*r.mouth.length)].index}));}}>randomize</button>
        <button className={styles.reset} onClick={()=>{setConfig(catalog.defaults);setOrbit(frontOrbit);setOutfit("uniform");setMessage("Default look restored");if(available&&!importing.current)void render({config:catalog.defaults,...frontOrbit,outfit:"uniform",view});}}>Reset appearance</button></div>
        <button className={styles.saveLook} disabled={saved.length>=50} onClick={()=>savePresets([...saved,{name:name.trim()||`Look ${saved.length+1}`,config}])}>Save look on this device</button>
      </footer>
    </section>
  </div>;
}
