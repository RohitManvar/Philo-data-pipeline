const KEY = "enlyghten_intro_seen";
const PLAY_MS = 6600;
const LEAVE_MS = 750;

/**
 * Decides, before first paint (see _document), whether to play the opening animation: once per
 * browser session, on the front page only, and never for people who ask for reduced motion.
 * It lives outside React so that skipping works even before the page has hydrated.
 */
export const INTRO_SCRIPT = `(function(){
if(location.pathname!=="/"||/[?&](q|era|school|page)=/.test(location.search))return;
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
try{if(sessionStorage.getItem("${KEY}"))return;sessionStorage.setItem("${KEY}","1")}catch(e){return}
var d=document.documentElement,ev=["click","keydown","wheel","touchmove"],t=setTimeout(leave,${PLAY_MS});
function leave(e){
if(e&&e.type==="keydown"&&/^(Shift|Control|Alt|Meta)$/.test(e.key))return;
clearTimeout(t);ev.forEach(function(n){removeEventListener(n,leave)});
d.dataset.intro="leave";setTimeout(function(){delete d.dataset.intro},${LEAVE_MS})}
["socrates","plato","aristotle"].forEach(function(n){new Image().src="/intro/"+n+".webp"});
d.dataset.intro="play";ev.forEach(function(n){addEventListener(n,leave,{passive:true})})})()`;

/** Loads the front page afresh with the animation playing again. */
export function replayIntro() {
  try { sessionStorage.removeItem(KEY); } catch {}
  window.location.assign("/");
}
