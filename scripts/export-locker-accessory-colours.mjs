import fs from "node:fs";

const { accessories } = JSON.parse(fs.readFileSync("public/models/locker/index.json", "utf8"));
const channel = value => Math.round(255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055))
  .toString(16).padStart(2, "0");
const palettes = {};
for (const [id, path] of Object.entries(accessories)) {
  const bytes = fs.readFileSync("public" + path);
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const surfaces = gltf.nodes.flatMap(node => gltf.meshes[node.mesh]?.primitives ?? []);
  const palette = surfaces.map(({ material }) => {
    const factor = gltf.materials[material]?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1];
    return factor.slice(0, 3).map(channel).join("");
  });
  palettes[id] = id === "fishbowl" ? [] : palette.slice(0, id === "bandana" ? 1 : 8);
}
fs.writeFileSync("data/locker-accessory-colours.json", JSON.stringify(palettes, null, 2) + "\n");
