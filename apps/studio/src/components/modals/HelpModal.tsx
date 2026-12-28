// SPDX-License-Identifier: AGPL-3.0-only
import { useI18n } from "@/src/lib/i18n";
import { Modal } from "@hosanna/ui";
import { Keyboard, Lightbulb } from "lucide-react";
import React from "react";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SNIPPET_KEYS = [
  ["!", "misc.help.snippets.template"],
  ["t / title", "misc.help.snippets.title"],
  ["sb / subtitle", "misc.help.snippets.subtitle"],
  ["a / artist", "misc.help.snippets.artist"],
  ["k / key", "misc.help.snippets.key"],
  ["tempo", "misc.help.snippets.tempo"],
  ["duration", "misc.help.snippets.duration"],
  ["capo", "misc.help.snippets.capo"],
  ["youtube", "misc.help.snippets.youtube"],
  ["c / comment", "misc.help.snippets.comment"],
  ["cb / column", "misc.help.snippets.column"],
  ["cc", "misc.help.snippets.chorusRecall"],
  ["chorus", "misc.help.snippets.chorusBlock"],
  ["verse", "misc.help.snippets.verseBlock"],
  ["bridge", "misc.help.snippets.bridgeBlock"],
  ["tab", "misc.help.snippets.tabBlock"],
  ["soc / eoc", "misc.help.snippets.chorusTags"],
  ["sov / eov", "misc.help.snippets.verseTags"],
  ["sob / eob", "misc.help.snippets.bridgeTags"],
  ["sot / eot", "misc.help.snippets.tabTags"],
  ["d / define", "misc.help.snippets.define"],
  ["album", "misc.help.snippets.album"],
  ["arranger", "misc.help.snippets.arranger"],
  ["composer", "misc.help.snippets.composer"],
  ["copyright", "misc.help.snippets.copyright"],
  ["lyricist", "misc.help.snippets.lyricist"],
  ["year", "misc.help.snippets.year"],
  ["meta", "misc.help.snippets.meta"],
] as const;

const SHORTCUT_KEYS = [
  ["CTRL + S", "misc.help.shortcuts.save"],
  ["ALT + V", "misc.help.shortcuts.wrapVerse"],
  ["ALT + R", "misc.help.shortcuts.wrapChorus"],
  ["ALT + P", "misc.help.shortcuts.wrapBridge"],
  ["CTRL + SPACE", "misc.help.shortcuts.autocompleteChords"],
  ["CTRL + F", "misc.help.shortcuts.find"],
  ["CTRL + H", "misc.help.shortcuts.replace"],
  ["CTRL + D", "misc.help.shortcuts.deleteLine"],
  ["CTRL + SHIFT + D", "misc.help.shortcuts.duplicate"],
  ["ALT + SHIFT + ↑", "misc.help.shortcuts.copyUp"],
  ["ALT + SHIFT + ↓", "misc.help.shortcuts.copyDown"],
  ["ALT + 0", "misc.help.shortcuts.collapseAll"],
  ["ALT + SHIFT + 0", "misc.help.shortcuts.expandAll"],
  ["ESC", "misc.help.shortcuts.close"],
] as const;

const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="inline-flex items-center justify-center min-w-6 px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-m3-card border border-m3-border shadow-[0_1px_0_0_var(--m3-border)] text-[10px] sm:text-xs font-mono font-semibold text-m3-text">
    {children}
  </kbd>
);

const renderShortcut = (shortcut: string) =>
  shortcut.split(" + ").map((key, index, array) => (
    <React.Fragment key={key}>
      <Key>{key}</Key>
      {index < array.length - 1 && <span className="text-m3-secondary text-xs">+</span>}
    </React.Fragment>
  ));

const renderWithTabKey = (text: string) => {
  const parts = text.split("<key>TAB</key>");
  if (parts.length === 1) return text;
  return parts.map((part, i) => (
    <React.Fragment key={i}>
      {part}
      {i < parts.length - 1 && <Key>TAB</Key>}
    </React.Fragment>
  ));
};

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const { t } = useI18n();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("misc.help.title")} maxWidth="4xl">
      <div className="grid md:grid-cols-2 gap-8 md:gap-10">
        <div>
          <div className="flex items-center gap-2 mb-2 text-m3-primary">
            <Lightbulb className="w-4 h-4" />
            <h3 className="text-title text-m3-text">{t("misc.help.smartSnippets")}</h3>
          </div>
          <p className="text-muted mb-5 leading-relaxed">
            {renderWithTabKey(t("misc.help.smartSnippetsDesc"))}
          </p>

          <div className="space-y-1">
            {SNIPPET_KEYS.map(([trigger, key]) => (
              <div
                key={trigger}
                className="flex items-center justify-between py-2 border-b border-m3-border/60 hover:bg-m3-hover px-2 -mx-2 rounded-[var(--radius-sm)] transition-colors gap-3"
              >
                <code className="text-[11px] sm:text-xs font-mono font-semibold text-m3-primary bg-m3-primary/10 px-2 py-1 rounded-[var(--radius-sm)] shrink-0">
                  {trigger}
                </code>
                <span className="text-[11px] sm:text-xs text-m3-secondary text-right">
                  {t(key)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-m3-primary/10 rounded-[var(--radius-lg)] border border-m3-primary/20 flex gap-3">
            <Lightbulb className="w-5 h-5 text-m3-primary shrink-0 mt-0.5" />
            <p className="text-[11px] sm:text-xs text-m3-secondary leading-relaxed">
              <strong className="text-m3-primary">{t("misc.help.tipTitle")} </strong>
              {renderWithTabKey(t("misc.help.tipDesc"))}
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-2 text-m3-primary">
            <Keyboard className="w-5 h-5" />
            <h3 className="text-title text-m3-text">{t("misc.help.shortcutsTitle")}</h3>
          </div>
          <p className="text-muted mb-5 leading-relaxed">
            {t("misc.help.shortcutsDesc")}
          </p>

          <div className="space-y-1">
            {SHORTCUT_KEYS.map(([key, labelKey]) => (
              <div
                key={key}
                className="flex items-center justify-between py-2.5 border-b border-m3-border/60 hover:bg-m3-hover px-2 -mx-2 rounded-[var(--radius-sm)] transition-colors gap-4"
              >
                <div className="flex items-center gap-1.5 shrink-0">{renderShortcut(key)}</div>
                <span className="text-[11px] sm:text-xs text-m3-secondary text-right leading-snug">
                  {t(labelKey)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
};
