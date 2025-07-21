import { error, memo } from "../model/util";

// CSS is more based than anyone will accept
// But we live in a JS world
export let getPrimaryColor = memo(() => document.readyState === 'loading'
  ? error("Tried to get primary color before page was loaded.")
  : getComputedStyle(document.body).getPropertyValue('--primary'));

