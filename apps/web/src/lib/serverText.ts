import { msg, t } from "./i18n";

/**
 * The server writes its messages in English, some of them into the shared conversation,
 * where members may read different languages. They are translated here, for the reader.
 */
export const SERVER_TEXTS = [
  msg("Request body is too large"),
  msg("The file is too large"),
  msg("Space not found"),
  msg("This space is locked"),
  msg("Too many spaces created, try again later"),
  msg("Example not found"),
  msg("The export is too large"),
  msg("This file is not a Sofa space export"),
  msg("This space has no password"),
  msg("Too many attempts, try again later"),
  msg("Wrong password"),
  msg("Too many requests, wait a moment and try again"),
  msg("That request is not running anymore"),
  msg("Template not found"),
  msg("File not found"),
  msg("The file is empty"),
  msg("This space has reached its file limit"),
  msg("Internal server error"),
  msg("Stopped before it finished."),
  msg("Building a new tool..."),
  msg("Updating a tool..."),
  msg("This request was interrupted because the server restarted. Try again."),
  msg("Too many requests are waiting in this space. Wait for them to finish, then ask again."),
  msg(
    "The tool turned out too large to finish. Ask for something simpler, or split it into smaller tools.",
  ),
  msg("The AI provider declined this request. Try wording it differently."),
  msg(
    "I could not build a working tool for this request. Try again, or describe it a little differently.",
  ),
  msg("The AI gave no answer. Try again, or describe what you need differently."),
  msg("This took too long and was stopped. Try again, or ask for something smaller."),
  msg("The request was stopped before it finished. Try again."),
  msg("The AI provider rejected your AI key. Check the key and the model name, then try again."),
  msg(
    "The AI provider rejected the AI key of this server. Check the key and the model name, then try again.",
  ),
  msg("The AI provider does not know this model. Check the model name in the AI settings."),
  msg("The AI provider is rate limiting or out of credit right now. Try again in a moment."),
  msg("The AI provider had a problem on its side. Try again in a moment."),
  msg("The AI request failed. Nothing was changed; try again."),
  msg(
    "Changing a tool needs an AI, and none is connected to this space. Add an AI key in the settings and ask again.",
  ),
  msg(
    "No AI is connected to this space, so I can only add ready-made starter templates. Add an AI key in the settings to have custom tools built for you.",
  ),
];

/** `created "A", updated "B"` */
function changes(list: string): string {
  return list.replace(/(created|rebuilt|updated) "([^"]*)"/g, (_, verb: string, title: string) => {
    if (verb === "created") return t('created "{title}"', { title });
    if (verb === "rebuilt") return t('rebuilt "{title}"', { title });
    return t('updated "{title}"', { title });
  });
}

const PATTERNS: [RegExp, (...groups: string[]) => string][] = [
  [
    /^I added the "(.*)" starter template\. No AI is connected/,
    (title) =>
      t(
        'I added the "{title}" starter template. No AI is connected to this space, so this is a ready-made template rather than a custom tool. Add an AI key in the settings to have tools built and changed to fit your request.',
        { title },
      ),
  ],
  [
    /^(No AI is connected[^\n]*)\n\nAvailable starters:\n([\s\S]*)$/,
    (intro, list) =>
      `${t(intro)}\n\n${t("Available starters:")}\n${list
        .split("\n")
        .map((line) => {
          const [, title, text] = /^- (.*?): (.*)$/.exec(line) ?? [];
          return title && text ? `- ${t(title)}: ${t(text)}` : line;
        })
        .join("\n")}`,
  ],
  [
    /^The answer was cut off, but I (.*)\. Ask again for anything that is missing\.$/,
    (list) =>
      t("The answer was cut off, but I {changes}. Ask again for anything that is missing.", {
        changes: changes(list),
      }),
  ],
  [/^Done: I (.*)\.$/, (list) => t("Done: I {changes}.", { changes: changes(list) })],
  [
    /^(.*) Before that I ((?:created|rebuilt|updated) ".*)\.$/,
    (text, list) => `${t(text)} ${t("Before that I {changes}.", { changes: changes(list) })}`,
  ],
  [
    /^The AI provider did not accept the request: ([\s\S]*)$/,
    (detail) => t("The AI provider did not accept the request: {detail}", { detail }),
  ],
];

/** A message from the server in the reader's language; anything unknown stays as it is. */
export function serverText(text: string): string {
  for (const [pattern, write] of PATTERNS) {
    const match = pattern.exec(text);
    if (match) return write(...match.slice(1));
  }
  return t(text);
}
