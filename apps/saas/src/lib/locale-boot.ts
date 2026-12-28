// SPDX-License-Identifier: AGPL-3.0-only
import {
  LANG_BOOT_GLOBAL,
  LANG_COOKIE_MAX_AGE,
  LANG_COOKIE_NAME,
  LANG_STORAGE_KEY,
  locales,
} from "./locale";

const VALID_LOCALES = JSON.stringify(locales);

export const LANGUAGE_BOOT_SCRIPT = `(function(){try{var K=${JSON.stringify(LANG_STORAGE_KEY)};var C=${JSON.stringify(LANG_COOKIE_NAME)};var G=${JSON.stringify(LANG_BOOT_GLOBAL)};var VALID=${VALID_LOCALES};var valid=function(v){return VALID.indexOf(v)!==-1;};var readCookie=function(){var list=document.cookie?document.cookie.split("; "):[];for(var i=0;i<list.length;i++){var part=list[i];var sep=part.indexOf("=");if(sep<0)continue;if(part.slice(0,sep)!==C)continue;try{var v=decodeURIComponent(part.slice(sep+1));return valid(v)?v:null;}catch(e){return null;}}return null;};var lang=null;try{var stored=localStorage.getItem(K);if(valid(stored))lang=stored;}catch(e){}if(!lang)lang=readCookie();if(!lang){var prefs=(navigator.languages&&navigator.languages.length)?navigator.languages:[navigator.language];for(var j=0;j<prefs.length;j++){var p=String(prefs[j]||"").toLowerCase().split("-")[0];if(valid(p)){lang=p;break;}}}if(!lang)lang="pt";document.documentElement.lang=lang;window[G]=lang;try{localStorage.setItem(K,lang);}catch(e){}if(readCookie()!==lang){try{var host=location.hostname;var domain=(host==="hosanna.live"||host.slice(-13)===".hosanna.live")?"; Domain=.hosanna.live":"";document.cookie=C+"="+lang+"; Path=/; Max-Age=${LANG_COOKIE_MAX_AGE}; SameSite=Lax"+domain;}catch(e){}}}catch(e){}})();`;
