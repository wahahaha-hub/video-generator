const { chromium } = require("playwright");
const { buildSync } = require("esbuild");
const code = buildSync({
  stdin: {
    resolveDir: require("node:path").resolve("lab-output/remotion"),
    contents: `
import React from "react"
import {createRoot} from "react-dom/client"
import {Player} from "@remotion/player"
import {useCurrentFrame,useVideoConfig} from "remotion"
function Test(){
 const frame=useCurrentFrame(),{durationInFrames}=useVideoConfig(),ref=React.useRef()
 React.useLayoutEffect(()=>{
 const c=ref.current.getContext('2d')
 c.fillStyle='#071120';c.fillRect(0,0,1280,720)
 c.save();c.translate(640,360);MotionLab.draw(c,'黄铜发射台',frame/durationInFrames);c.restore()
 ref.current.dataset.frame=String(frame)
 },[frame])
 return React.createElement('canvas',{width:1280,height:720,ref,id:'remotion-proof'})
}
window.playerRef=React.createRef()
const div=document.createElement('div')
document.body.replaceChildren(div)
createRoot(div).render(React.createElement(Player,{component:Test,ref:window.playerRef,compositionWidth:1280,compositionHeight:720,durationInFrames:180,fps:30,controls:true,style:{width:'900px'}}))
`,
  },
  bundle: true,
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
}).outputFiles[0].text;
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  try {
    const p = await b.newPage();
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:3210");
    await p.waitForSelector("article");
    await p.addScriptTag({ content: code });
    await p.waitForSelector("#remotion-proof");
    for (const n of [15, 93, 150]) {
      await p.evaluate((n) => window.playerRef.current.seekTo(n), n);
      await p.waitForSelector('#remotion-proof[data-frame="' + n + '"]');
      console.log(
        "Remotion seek",
        n,
        await p.evaluate(
          () => document.querySelector("#remotion-proof").toDataURL().length,
        ),
      );
    }
  } finally {
    await b.close();
  }
})();
