/**
 * Applies the saved theme before first paint.
 *
 * This has to be a blocking inline script in <head>. Anything that runs after
 * hydration — an effect, a client component — paints the light theme first and
 * then corrects it, which is a full-page yellow flash for every dark-mode
 * visitor on every navigation. There is no React-side equivalent.
 *
 * It also puts back `motion-paused` (the "Pause motion" switch) from
 * `localStorage.motion`, for the same reason: a page that starts moving and
 * then stops is the flash this script exists to prevent.
 *
 * Kept to one statement and wrapped in try/catch: localStorage throws outright
 * in Safari private mode, and a throw here would leave the page unstyled.
 */
const script = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(t!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';if(localStorage.getItem('motion')==='paused')document.documentElement.classList.add('motion-paused');}catch(e){}})();`

export default function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />
}
