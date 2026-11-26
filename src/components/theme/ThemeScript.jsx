// Runs before the page paints, so a dark-mode visitor never sees a white
// flash: reads the saved choice ("light", "dark" or "system") and sets
// <html data-theme>. Without a saved choice it follows the device.
const CODE = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

const ThemeScript = () => <script dangerouslySetInnerHTML={{ __html: CODE }} />;

export default ThemeScript;
