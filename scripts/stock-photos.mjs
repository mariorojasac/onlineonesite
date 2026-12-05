// Free stock photos (Unsplash License: free to use, no attribution needed)
// for the /services page. They are downloaded at build time into
// dist/services/img/ so the page serves them from this site, which the
// Content-Security-Policy requires. If a download fails the build keeps
// going and main.js hides the missing image.
// Replace these with real job photos when there are some.
export const STOCK_PHOTOS = [
  // name, Unsplash image id, width, source page
  ["hero", "photo-1623161551706-318825cd18ef", 1200, "https://unsplash.com/photos/kP2_hVDqOzk"],
  ["repairs", "photo-1768839725085-829e6ac7ac26", 800, "https://unsplash.com/photos/Re1O5byZ8bY"],
  ["painting", "photo-1562259949-e8e7689d7828", 800, "https://unsplash.com/photos/Cl-OpYWFFm0"],
  ["hvac", "photo-1792799881226-e841c0f9c125", 800, "https://unsplash.com/photos/8RbiLgfqoqQ"],
  ["pressure-washing", "photo-1782235869457-069673be2dc3", 800, "https://unsplash.com/photos/n9E3UZ89Ib8"],
  ["low-voltage", "photo-1783683783819-e6cb806bba69", 800, "https://unsplash.com/photos/y4GHs9GEFdM"],
  ["fixtures", "photo-1523413555809-0fb1d4da238d", 800, "https://unsplash.com/photos/6rNTDKruMWU"],
  ["outdoor", "photo-1513467758076-4ce409980956", 800, "https://unsplash.com/photos/Ai98ProjadE"],
  ["computer", "photo-1646756089735-487709743361", 800, "https://unsplash.com/photos/iedYX4wsxwI"],
];

export async function downloadStockPhotos(outDir) {
  const { mkdirSync, writeFileSync } = await import("node:fs");
  mkdirSync(outDir, { recursive: true });
  let ok = 0;
  await Promise.all(
    STOCK_PHOTOS.map(async ([name, id, w]) => {
      const url = `https://images.unsplash.com/${id}?fm=jpg&q=70&w=${w}&fit=crop&auto=format`;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
        const type = res.headers.get("content-type") || "";
        if (!res.ok || !type.startsWith("image/")) throw new Error(`${res.status} ${type}`);
        writeFileSync(`${outDir}/${name}.jpg`, Buffer.from(await res.arrayBuffer()));
        ok++;
      } catch (err) {
        console.warn(`Stock photo ${name} not downloaded: ${err.message}`);
      }
    }),
  );
  console.log(`Stock photos: ${ok}/${STOCK_PHOTOS.length} downloaded`);
}
