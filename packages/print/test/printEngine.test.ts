import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { triggerPrint } from "../src/printEngine";
import { DEFAULT_PRINT_OPTIONS } from "../src/options";

type FakeElement = {
  id: string;
  style: Record<string, string>;
  innerHTML: string;
  removed: boolean;
  setAttribute: (name: string, value: string) => void;
  remove: () => void;
};

function fakeElement(tag = ""): FakeElement {
  const element: FakeElement = {
    id: "",
    style: {},
    innerHTML: "",
    removed: false,
    setAttribute: () => {},
    remove: () => {
      element.removed = true;
    },
  };
  void tag;
  return element;
}

const asElement = (element: FakeElement): HTMLElement => element as unknown as HTMLElement;

const cleanup: Array<() => void> = [];

afterEach(() => {
  while (cleanup.length > 0) cleanup.pop()!();
  mock.restoreAll();
});

function installDom(options: {
  existing?: FakeElement | null;
  withWindow?: boolean;
  images?: Array<{
    complete: boolean;
    addEventListener?: (type: string, handler: () => void) => void;
  }>;
  fonts?: boolean;
  throwOnPrint?: boolean;
}) {
  const appended: FakeElement[] = [];
  const written: string[] = [];
  let printed = 0;

  const doc = {
    images: options.images ?? [{ complete: true }],
    fonts: options.fonts === false ? undefined : { ready: Promise.resolve() },
    open: () => {},
    write: (html: string) => written.push(html),
    close: () => {},
  };
  const iframe = fakeElement("iframe") as FakeElement & {
    contentWindow: unknown;
  };
  const frameWindow = {
    document: doc,
    addEventListener: (type: string, handler: () => void) => {
      if (type === "afterprint") handler();
    },
    focus: () => {},
    print: () => {
      printed += 1;
      if (options.throwOnPrint) throw new Error("blocked");
    },
  };
  iframe.contentWindow = options.withWindow === false ? null : frameWindow;

  const body = {
    appendChild: (node: FakeElement) => {
      appended.push(node);
    },
  };
  const documentStub = {
    documentElement: { lang: "pt-BR" },
    body,
    getElementById: () => options.existing ?? null,
    createElement: () => iframe,
  };
  const windowStub = {
    print: () => {
      printed += 1;
    },
  };

  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
  Object.defineProperty(globalThis, "window", { configurable: true, value: windowStub });
  cleanup.push(() => {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else delete (globalThis as { document?: unknown }).document;
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else delete (globalThis as { window?: unknown }).window;
  });

  const originalSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = ((handler: () => void) =>
    originalSetTimeout(handler, 0)) as typeof setTimeout;
  cleanup.push(() => {
    globalThis.setTimeout = originalSetTimeout;
  });

  return {
    written,
    appended,
    printed: () => printed,
    iframe,
    body,
  };
}

const printOptions = {
  paperSize: "a4" as const,
  margins: "normal" as const,
  showPageNumbers: true,
};

describe("triggerPrint", () => {
  it("writes the isolated document and prints it", async () => {
    const dom = installDom({});
    const element = fakeElement();
    element.innerHTML = "<p>Hello</p>";

    await triggerPrint(asElement(element), 'My "Song"', printOptions, "Grace Church");

    assert.equal(dom.appended.length, 1);
    const html = dom.written[0]!;
    assert.match(html, /<!DOCTYPE html>/);
    assert.match(html, /lang="pt-BR"/);
    assert.match(html, /My &quot;Song&quot;/);
    assert.match(html, /<p>Hello<\/p>/);
    assert.match(html, /@page \{ size: 210mm 297mm/);
    assert.match(html, /Grace Church/);
    assert.equal(dom.printed(), 1);
    await new Promise((resolve) => setTimeout(resolve, 1));
    assert.equal(dom.iframe.removed, true);
  });

  it("removes a stale iframe before printing", async () => {
    const existing = fakeElement();
    const dom = installDom({ existing });
    await triggerPrint(asElement(fakeElement()), "Title", printOptions);
    assert.equal(existing.removed, true);
    assert.equal(dom.printed(), 1);
  });

  it("falls back to window.print when the iframe has no document", async () => {
    const dom = installDom({ withWindow: false });
    await triggerPrint(asElement(fakeElement()), "Title", printOptions);
    assert.equal(dom.printed(), 1);
    assert.equal(dom.iframe.removed, true);
    assert.equal(dom.written.length, 0);
  });

  it("falls back when the browser blocks printing", async () => {
    const dom = installDom({ throwOnPrint: true });
    await triggerPrint(asElement(fakeElement()), "Title", printOptions);
    assert.equal(dom.printed(), 2);
    assert.equal(dom.iframe.removed, true);
  });

  it("waits for pending images and missing font APIs", async () => {
    let loadHandler: (() => void) | undefined;
    const image = {
      complete: false,
      addEventListener: (type: string, handler: () => void) => {
        if (type === "load") loadHandler = handler;
      },
    };
    installDom({ images: [image], fonts: false });
    await triggerPrint(asElement(fakeElement()), "Title", printOptions);
    assert.equal(typeof loadHandler, "function");
    assert.doesNotThrow(() => loadHandler!());
  });

  it("escapes the document title and uses the default language", async () => {
    const dom = installDom({});
    Object.defineProperty(globalThis.document, "documentElement", {
      configurable: true,
      value: {},
    });
    await triggerPrint(asElement(fakeElement()), "<Unsafe & Title>", DEFAULT_PRINT_OPTIONS);
    assert.match(dom.written[0]!, /lang="pt"/);
    assert.match(dom.written[0]!, /&lt;Unsafe &amp; Title&gt;/);
  });
});
