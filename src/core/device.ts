/** Handy oder Tablet ohne Maus. VR-Browser melden sich teils auch als Touch-Geraet und werden ausgenommen. */
const ua = navigator.userAgent;
export const isTouch = new URLSearchParams(location.search).has('touch') || (navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches && !/OculusBrowser|Quest|Pico|\bVR\b/i.test(ua) && (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)));
let lock: any = null, want = false;
const take = async () => { try { lock = await (navigator as any).wakeLock?.request('screen'); } catch { /* Akku sparen o. ae. */ } };
/** Browserseite im Headset: Der Controller ist dort nur ein Zeiger, Tasten und Sticks kommen nicht an */
export const isHeadset = !isTouch && /OculusBrowser|Quest|Pico/i.test(ua);
/** Bildschirmrollen mit Knoepfen und Zeiger statt Tastatur bedienen */
export const touchUi = isTouch || isHeadset;
/** Bildschirm waehrend der Runde anlassen */
export function keepAwake(on: boolean) { want = on; if (on) void take(); else { void lock?.release?.().catch(() => {}); lock = null; } }
document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible') void take(); });
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* iPhone */ } };
