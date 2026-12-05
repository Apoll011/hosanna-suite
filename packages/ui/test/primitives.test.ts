// SPDX-License-Identifier: AGPL-3.0-only
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { FC, MemoExoticComponent, ReactElement } from "react";
import { Badge, type BadgeProps } from "../src/primitives/Badge.js";
import { Button, type ButtonProps } from "../src/primitives/Button.js";
import { EmptyState } from "../src/primitives/EmptyState.js";
import { SuiteAppIcon } from "../src/suite/SuiteAppIcon.js";
import { Spinner, type SpinnerProps } from "../src/primitives/Spinner.js";

function renderComponent<P>(component: FC<P> | MemoExoticComponent<FC<P>>, props: P): ReactElement {
  const render = "type" in component ? (component as MemoExoticComponent<FC<P>>).type : component;
  return render(props) as ReactElement;
}

function propsOf(element: ReactElement): Record<string, unknown> {
  return element.props as Record<string, unknown>;
}

describe("Badge render contract", () => {
  it("applies default accent/small classes and preserves content", () => {
    const element = renderComponent<BadgeProps>(Badge, { children: "Active" });
    const props = propsOf(element);
    assert.equal(element.type, "span");
    assert.equal(props.children, "Active");
    assert.match(String(props.className), /bg-m3-primary\/10/);
    assert.match(String(props.className), /text-\[11px\]/);
  });

  it("maps legacy variants and supports size and custom classes", () => {
    const element = renderComponent<BadgeProps>(Badge, {
      children: "Warning",
      variant: "amber",
      size: "md",
      className: "custom",
    });
    const props = propsOf(element);
    assert.match(String(props.className), /bg-m3-warning\/10/);
    assert.match(String(props.className), /text-xs/);
    assert.match(String(props.className), /custom/);
  });
});

describe("Button render contract", () => {
  it("combines variant, size, disabled state, and forwarded button props", () => {
    const onClick = () => {};
    const element = renderComponent<ButtonProps>(Button, {
      children: "Save",
      variant: "secondary",
      size: "lg",
      disabled: true,
      className: "custom",
      onClick,
      "aria-label": "Save changes",
    });
    assert.equal(element.type, "button");
    const props = propsOf(element);
    assert.equal(props.disabled, true);
    assert.equal(props.onClick, onClick);
    assert.equal(props["aria-label"], "Save changes");
    assert.equal(props["data-action"], undefined);
    assert.deepEqual(props.children, [null, "Save"]);
    assert.match(String(props.className), /bg-m3-sidebar/);
    assert.match(String(props.className), /min-h-14/);
    assert.match(String(props.className), /custom/);
  });

  it("shows a loading indicator, disables the button, and hides a regular icon", () => {
    const element = renderComponent<ButtonProps>(Button, {
      children: "Saving",
      isLoading: true,
      icon: "icon",
    });
    const props = propsOf(element);
    assert.equal(props.disabled, true);
    const children = props.children as ReactElement[];
    assert.equal(children.length, 2);
    assert.equal(propsOf(children[0]!)["aria-hidden"], "true");
    assert.equal(children[1], "Saving");
  });

  it("sets the primary action data attribute and renders an icon when not loading", () => {
    const icon = { type: "svg", props: { children: "icon" } } as ReactElement;
    const element = renderComponent<ButtonProps>(Button, {
      children: "Create",
      variant: "primary",
      icon,
    });
    const props = propsOf(element);
    assert.equal(props["data-action"], "primary");
    const children = props.children as ReactElement[];
    assert.equal(propsOf(children[0]!)["aria-hidden"], "true");
    assert.equal(propsOf(children[0]!).children, icon);
  });
});

describe("EmptyState render contract", () => {
  it("renders an optional icon, action, custom children, and caller classes", () => {
    const onAction = () => {};
    const element = EmptyState({
      icon: "folder",
      title: "No songs",
      description: "Create one to begin.",
      actionLabel: "Create song",
      onAction,
      children: "extra",
      className: "workspace-empty",
    }) as ReactElement;
    const props = propsOf(element);
    const children = props.children as ReactElement[];
    assert.match(String(props.className), /workspace-empty/);
    assert.equal(propsOf(children[0]!)["aria-hidden"], "true");
    assert.equal(propsOf(children[1]!).children, "No songs");
    assert.equal(propsOf(children[2]!).children, "Create one to begin.");
    assert.equal(propsOf(children[3]!).children, "Create song");
    assert.equal(propsOf(children[3]!).onClick, onAction);
    assert.equal(children[4], "extra");
  });

  it("omits icon and action markup when optional props are absent", () => {
    const element = EmptyState({ title: "Empty", description: "Nothing here." }) as ReactElement;
    const children = propsOf(element).children as ReactElement[];
    assert.equal(children[0], undefined);
    assert.equal(children[3], undefined);
    assert.equal(children[4], undefined);
  });
});

describe("SuiteAppIcon render contract", () => {
  it("renders a logo when the URL contains non-whitespace text", () => {
    const element = SuiteAppIcon({
      logoUrl: " https://cdn.example/icon.png ",
      accent: "#123456",
      size: "lg",
    }) as ReactElement;
    const props = propsOf(element);
    const image = props.children as ReactElement;
    assert.equal(image.type, "img");
    const imageProps = propsOf(image);
    assert.equal(imageProps.src, " https://cdn.example/icon.png ");
    assert.equal(imageProps.alt, "");
    assert.equal(imageProps.draggable, false);
    assert.match(String(props.className), /h-14 w-14/);
    assert.equal((props.style as Record<string, unknown>).backgroundColor, "#12345622");
  });

  it("renders the neutral fallback for missing or whitespace-only logos", () => {
    for (const logoUrl of [undefined, null, "  "]) {
      const element = SuiteAppIcon({ logoUrl }) as ReactElement;
      const icon = propsOf(element).children as ReactElement;
      assert.notEqual(icon.type, "img");
      assert.equal(propsOf(icon)["aria-hidden"], true);
    }
  });
});

describe("Spinner render contract", () => {
  it("exposes status semantics and accessible label treatment", () => {
    const labelled = renderComponent<SpinnerProps>(Spinner, {
      size: "lg",
      label: "Loading songs",
    });
    const labelledProps = propsOf(labelled);
    assert.equal(labelledProps.role, "status");
    assert.equal(labelledProps["aria-live"], "polite");
    assert.equal(labelledProps["aria-busy"], "true");
    const children = labelledProps.children as ReactElement[];
    assert.match(String(propsOf(children[0]!).className), /w-12 h-12/);
    assert.equal(propsOf(children[1]!).children, "Loading songs");
    assert.equal(propsOf(children[1]!).className, "text-caption");

    const unlabeled = renderComponent<SpinnerProps>(Spinner, {});
    const unlabeledChildren = propsOf(unlabeled).children as ReactElement[];
    assert.equal(propsOf(unlabeledChildren[1]!).className, "sr-only");
    assert.equal(propsOf(unlabeledChildren[1]!).children, "Loading…");
  });
});
