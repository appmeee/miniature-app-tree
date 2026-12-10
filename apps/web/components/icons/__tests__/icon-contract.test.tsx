import { readFileSync } from "node:fs";
import path from "node:path";
import type { ComponentType } from "react";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as channelIcons from "../channel-icons";
import * as customIcons from "../custom-icons";
import * as featureIcons from "../feature-icons";
import * as landingIcons from "../landing-icons";
import * as sadWaveIcon from "../sad-wave-icon";
import * as cuteCore from "../cute-icons-core";
import * as cuteContent from "../cute-icons-content";
import * as cuteStatus from "../cute-icons-status";
import type { IconProps } from "../types";

type IconComponent = ComponentType<IconProps>;

const isIconComponent = (value: unknown): value is IconComponent =>
  typeof value === "function" ||
  (typeof value === "object" && value !== null && "$$typeof" in value);

const sourceFiles = [
  "cute-icons-core",
  "cute-icons-status",
  "cute-icons-content",
  "channel-icons",
  "feature-icons",
  "landing-icons",
  "custom-icons",
  "sad-wave-icon",
];

const modules = [
  cuteCore,
  cuteStatus,
  cuteContent,
  channelIcons,
  featureIcons,
  landingIcons,
  customIcons,
  sadWaveIcon,
];

const exportedIcons: [string, IconComponent][] = modules.flatMap((mod) =>
  Object.entries(mod).filter((entry): entry is [string, IconComponent] =>
    isIconComponent(entry[1]),
  ),
);

const RASTER_ICONS = ["AppMeeeIcon"];

const OWN_COLOUR_ICONS = [
  "GmailIcon",
  "SlackIcon",
  "WhatsAppIcon",
  "DiscordIcon",
  "SignalIcon",
  "OutlookIcon",
  "TeamsIcon",
  "IMessageIcon",
  "GoogleMessagesIcon",
  "GoogleVoiceIcon",
  "TelegramIcon",
  "FacebookMessengerIcon",
  "InstagramIcon",
  "LinkedInIcon",
  "OpenClawIcon",
  "GoogleCalendarIcon",
  "AgentIcon",
  "CalendarIcon",
  "ContactsIcon",
  "NotificationIcon",
];

const NAMED_BY_DEFAULT_ICONS = [
  "GmailIcon",
  "SlackIcon",
  "WhatsAppIcon",
  "DiscordIcon",
  "SignalIcon",
  "OutlookIcon",
  "TeamsIcon",
  "IMessageIcon",
  "GoogleMessagesIcon",
  "GoogleVoiceIcon",
  "TelegramIcon",
  "FacebookMessengerIcon",
  "InstagramIcon",
  "LinkedInIcon",
  "OpenClawIcon",
  "GoogleCalendarIcon",
  "CalComIcon",
];

const vectorIcons = exportedIcons.filter(
  ([name]) => !RASTER_ICONS.includes(name),
);
const monochromeIcons = vectorIcons.filter(
  ([name]) => !OWN_COLOUR_ICONS.includes(name),
);
const hiddenByDefaultIcons = vectorIcons.filter(
  ([name]) => !NAMED_BY_DEFAULT_ICONS.includes(name),
);
const namedByDefaultIcons = vectorIcons.filter(([name]) =>
  NAMED_BY_DEFAULT_ICONS.includes(name),
);

const renderSvg = (Icon: IconComponent, props: IconProps = {}) => {
  const { container } = render(<Icon {...props} />);
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("no svg rendered");
  return { container, svg };
};

const fixedPaint = (value: string) =>
  value !== "none" &&
  value !== "currentColor" &&
  value !== "inherit" &&
  value !== "transparent" &&
  !value.startsWith("url(#");

const fixedColours = (root: Element) =>
  [root, ...Array.from(root.querySelectorAll("*"))].flatMap((element) =>
    ["fill", "stroke", "stop-color", "color"]
      .map((attribute) => element.getAttribute(attribute))
      .filter((value): value is string => value !== null && fixedPaint(value)),
  );

afterEach(() => {
  vi.restoreAllMocks();
});

describe("icon contract", () => {
  it("finds the icons", () => {
    expect(exportedIcons.length).toBeGreaterThan(180);
    expect(exportedIcons.map(([name]) => name)).toEqual(
      expect.arrayContaining([...RASTER_ICONS, ...OWN_COLOUR_ICONS]),
    );
  });

  it("names only exports that exist in the exemption lists", () => {
    const names = exportedIcons.map(([name]) => name);
    for (const name of [...NAMED_BY_DEFAULT_ICONS, ...OWN_COLOUR_ICONS]) {
      expect(names).toContain(name);
    }
  });

  describe.each(vectorIcons)("%s", (_name, Icon) => {
    it("renders one svg with a viewBox", () => {
      const { container, svg } = renderSvg(Icon);
      expect(container.querySelectorAll("svg")).toHaveLength(1);
      expect(svg.getAttribute("viewBox")).toBeTruthy();
    });

    it("passes className to the svg", () => {
      const { svg } = renderSvg(Icon, { className: "probe-class" });
      expect(svg).toHaveClass("probe-class");
    });

    it("lets size win over built-in dimensions", () => {
      const { svg } = renderSvg(Icon, { size: 40 });
      expect(svg).toHaveAttribute("width", "40");
      expect(svg).toHaveAttribute("height", "40");
      expect(svg.getAttribute("class") ?? "").not.toMatch(
        /(^|\s)(w|h|size)-\d+(\s|$)/,
      );
    });

    it("exposes an aria-label when given one", () => {
      const { svg } = renderSvg(Icon, { "aria-label": "Probe label" });
      expect(svg).toHaveAttribute("role", "img");
      expect(svg).toHaveAttribute("aria-label", "Probe label");
      expect(svg).not.toHaveAttribute("aria-hidden");
    });

    it("exposes a title when given one", () => {
      const { svg } = renderSvg(Icon, { title: "Probe title" });
      expect(svg).toHaveAttribute("role", "img");
      expect(svg).toHaveAttribute("aria-label", "Probe title");
      expect(svg).not.toHaveAttribute("aria-hidden");
    });

    it("keeps ids unique when rendered twice", () => {
      const { container } = render(
        <>
          <Icon />
          <Icon />
        </>,
      );
      const ids = Array.from(container.querySelectorAll("[id]")).map(
        (element) => element.id,
      );
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("renders without React warnings", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      render(<Icon />);
      expect(error).not.toHaveBeenCalled();
    });
  });

  describe.each(hiddenByDefaultIcons)("%s accessibility default", (_name, Icon) => {
    it("is hidden from assistive technology", () => {
      const { svg } = renderSvg(Icon);
      expect(svg).toHaveAttribute("aria-hidden", "true");
      expect(svg).not.toHaveAttribute("role");
      expect(svg).not.toHaveAttribute("aria-label");
    });
  });

  describe.each(namedByDefaultIcons)("%s accessibility default", (_name, Icon) => {
    it("is exposed with its platform name", () => {
      const { svg } = renderSvg(Icon);
      expect(svg).toHaveAttribute("role", "img");
      expect(svg.getAttribute("aria-label")).toBeTruthy();
      expect(svg).not.toHaveAttribute("aria-hidden");
    });
  });

  describe.each(monochromeIcons)("%s colour", (_name, Icon) => {
    it("takes its colour from currentColor", () => {
      const { svg } = renderSvg(Icon);
      expect(fixedColours(svg)).toEqual([]);
    });
  });

  describe("raster icons", () => {
    it.each(RASTER_ICONS)("%s forwards className and size to its image", (name) => {
      const entry = exportedIcons.find(([exported]) => exported === name);
      if (!entry) throw new Error(`${name} is not exported`);
      const Icon = entry[1];
      const { container } = render(<Icon className="probe-class" size={40} />);
      const image = container.querySelector("img");
      expect(image).toHaveClass("probe-class");
      expect(image).toHaveAttribute("width", "40");
      expect(image).toHaveAttribute("height", "40");
    });
  });

  describe("source", () => {
    const kebabAttribute = /\s(?!aria-|data-)([a-z]+-[a-z-]+)=["{]/g;

    it.each(sourceFiles)("%s uses React attribute names", (file) => {
      const source = readFileSync(
        path.resolve(__dirname, "..", `${file}.tsx`),
        "utf8",
      );
      const code = source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      const hits = Array.from(code.matchAll(kebabAttribute)).map(
        (match) => match[1],
      );
      expect(hits).toEqual([]);
    });
  });
});
