import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'

// Split the large, rarely changing libraries into their own long-cacheable chunks so the
// entry chunk only carries the site's own code. Order matters: the first match wins.
const vendorChunks=[
 // React stands alone, with the helpers it needs, so pages without 3D never download three.js.
 ['react',/commonjsHelpers|[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/],
 ['three-postprocessing',/[\\/]node_modules[\\/]three[\\/]examples[\\/]/],
 ['three',/[\\/]node_modules[\\/]three[\\/]/],
 ['r3f',/[\\/]node_modules[\\/](@react-three|zustand|its-fine|react-reconciler|suspend-react|react-use-measure|debounce)[\\/]/],
 // Only the Journal splits text into lines, so the other pages never download it.
 ['gsap-text',/[\\/]node_modules[\\/]gsap[\\/]SplitText/],
 ['gsap',/[\\/]node_modules[\\/]gsap[\\/]/],
]

// The Journal has real addresses such as /journal/issues/after-hours/4. On Vercel the rewrites in vercel.json
// send them to journal.html; this does the same for `npm run dev` and `npm run preview`.
const journalRoutes=server=>{server.middlewares.use((req,res,next)=>{if(/^\/journal(\/[\w/-]*)?(\?|$)/.test(req.url))req.url='/journal.html'+(req.url.match(/\?.*/)?.[0]||'');next()})}

// `npm run preview` also sends the Journal's security headers from vercel.json, so its checks run under the real
// rules. `npm run dev` does not: Vite's own live-reload scripts would be blocked.
const journalHeaders=JSON.parse(readFileSync(new URL('./vercel.json',import.meta.url))).headers.find(h=>h.source==='/journal/:path*').headers
const journalPreview=server=>{server.middlewares.use((req,res,next)=>{if(/^\/journal([/?]|\.html|$)/.test(req.url))journalHeaders.forEach(h=>res.setHeader(h.key,h.value));next()});journalRoutes(server)}

// Blogs, gallery photos, events and traffic counting from AWS SBG Studio (admin-page/) come through these addresses. When hosted, vercel.json needs a rewrite
// from /journal-live/:path*, /gallery-live/:path*, /events-live/:path* and /traffic-live/:path* to the Studio's address. Without it the built-in content shows.
const studio=process.env.STUDIO_URL||'http://127.0.0.1:4209',proxy={'/journal-live':studio,'/gallery-live':studio,'/events-live':studio,'/traffic-live':studio}

export default defineConfig({
 server:{proxy},
 preview:{proxy},
 plugins:[{name:'journal-routes',configureServer:journalRoutes,configurePreviewServer:journalPreview}],
 esbuild:{jsx:'automatic'},
 build:{
  // three.js is a single ~700 kB module and cannot be split further.
  chunkSizeWarningLimit:800,
  // Four pages: the main experience, the standalone Team page, the photo Gallery and the SBG Journal.
  rollupOptions:{input:{main:'index.html',team:'team.html',gallery:'gallery.html',journal:'journal.html'},output:{manualChunks(id){
   for(const [name,pattern] of vendorChunks)if(pattern.test(id))return name
   // The portrait mask data is only needed by the intro renderer.
   if(/[\\/]src[\\/]rd[\\/]portrait-data[\w-]*\.js$/.test(id))return 'portrait-data'
  }}}
 }
})
