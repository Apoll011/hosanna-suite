/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCommandPalette, type CommandAction } from "@hosanna/ui";
import { MessageSquarePlus, Sparkles } from "lucide-react";
import { useEffect } from "react";
import { useAiChatOptional } from "./context";

type PaletteKey =
  | "commandPalette.askAi"
  | "commandPalette.askAiSubtitle"
  | "commandPalette.closeAi"
  | "commandPalette.focusAi"
  | "commandPalette.newAiChat"
  | "commandPalette.openAi"
  | "commandPalette.sections.ai";

export type PaletteTranslate = (key: PaletteKey, vars?: { query?: string }) => string;

const GROUP_ID = "ai-palette";

export function useLogosCommandPaletteActions(t: PaletteTranslate) {
  const chat = useAiChatOptional();
  const visible = chat?.visible ?? false;
  const open = chat?.open ?? false;
  const send = chat?.send;
  const setOpen = chat?.setOpen;
  const newChat = chat?.newChat;
  const { searchQuery, registerDynamicActions, unregisterDynamicActions } = useCommandPalette();

  useEffect(() => {
    if (!visible || !send || !setOpen || !newChat) {
      unregisterDynamicActions(GROUP_ID);
      return;
    }

    const trimmed = searchQuery.trim();
    const actions: CommandAction[] = [];

    if (trimmed) {
      const prompt = trimmed;
      actions.push({
        id: "ai-ask",
        name: t("commandPalette.askAi", { query: prompt }),
        subtitle: t("commandPalette.askAiSubtitle"),
        keywords: `${prompt} logos ai chat ask assistant prompt`,
        section: t("commandPalette.sections.ai"),
        icon: <Sparkles className="h-4 w-4 text-m3-primary" />,
        perform: () => {
          void send(prompt);
        },
      });
    }

    actions.push(
      {
        id: "ai-open",
        name: open ? t("commandPalette.focusAi") : t("commandPalette.openAi"),
        shortcut: open ? undefined : ["g", "l"],
        keywords: "logos ai chat assistant open",
        section: t("commandPalette.sections.ai"),
        icon: <Sparkles className="h-4 w-4 text-m3-primary" />,
        perform: () => setOpen(true),
      },
      {
        id: "ai-new-chat",
        name: t("commandPalette.newAiChat"),
        keywords: "logos ai chat new conversation clear",
        section: t("commandPalette.sections.ai"),
        icon: <MessageSquarePlus className="h-4 w-4 text-m3-secondary" />,
        perform: () => {
          newChat();
          setOpen(true);
        },
      },
    );

    if (open) {
      actions.push({
        id: "ai-close",
        name: t("commandPalette.closeAi"),
        keywords: "logos ai chat close hide",
        section: t("commandPalette.sections.ai"),
        icon: <Sparkles className="h-4 w-4 text-m3-secondary" />,
        perform: () => setOpen(false),
      });
    }

    registerDynamicActions(GROUP_ID, actions);
    return () => unregisterDynamicActions(GROUP_ID);
  }, [
    newChat,
    open,
    registerDynamicActions,
    searchQuery,
    send,
    setOpen,
    t,
    unregisterDynamicActions,
    visible,
  ]);
}
