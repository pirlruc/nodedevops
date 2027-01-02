// Checks of one page that need no browser of their own.

const trimmed = (path) => path.replace(/(.)\/$/, "$1");
const address = (url) => `${trimmed(url.pathname)}${url.search}`;

/** The reason why the page that loaded is not the page to check, or "". */
export function wrongPage(response, ended, asked) {
  if (!response?.ok()) return `HTTP ${response?.status()}`;
  // A redirect, for example to a login page, checks another page than the caller named.
  if (address(ended) === address(asked)) return "";
  return `asked for ${address(asked)}, the browser ended at ${address(ended)}`;
}

/** Runs source in each frame, and returns the addresses of the frames that went away. */
export async function addScripts(frames, source) {
  const gone = [];
  for (const frame of frames) {
    try {
      await frame.evaluate(source);
    } catch (error) {
      if (!frame.isDetached()) throw error;
      gone.push(frame.url());
    }
  }
  return gone;
}
