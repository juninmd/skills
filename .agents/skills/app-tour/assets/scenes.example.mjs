// The tour of this app. Copy to scripts/tour/scenes.mjs and replace every value.
// Each entry of `features` needs a scene, or a reason in `skipped`.
export const features = ["chat", "search", "mobile", "webhooks"];

export const skipped = { webhooks: "server to server, has no screen" };

export const config = {
  base: "http://localhost:3000",
  context: { locale: "en-US", timezoneId: "UTC" },
  caption: { accent: "#7c9cff", font: "Inter, sans-serif" },
  ready: (page) => page.getByRole("heading", { level: 1 }).waitFor(),
};

const phone = { viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true };

export const scenes = [
  {
    feature: "chat",
    title: "Chat",
    text: "ask a question and watch the answer arrive",
    async run(d, page) {
      await d.hold(1200);
      await d.click(page.getByRole("textbox", { name: "Message" }));
      await d.type("How is the build?");
      await page.keyboard.press("Enter");
      await d.until(page.getByText("Build is green").waitFor());
      await d.hold(1800);
    },
  },
  {
    feature: "search",
    title: "Search",
    text: "find any past conversation",
    async run(d, page) {
      await d.click(page.getByRole("link", { name: "Search" }), { hold: 800 });
      await d.click(page.getByRole("searchbox"));
      await d.type("deploy", 2);
      await page.locator("mark").first().waitFor();
      await d.hold(1400);
    },
  },
  {
    feature: "mobile",
    title: "Mobile",
    text: "the same app on a phone",
    async run(d, _page, { open }) {
      await d.hold(1600, await open(phone));
    },
  },
];
