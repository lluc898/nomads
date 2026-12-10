import { describe, expect, it } from "vitest";

import { wikimediaThumbUrl } from "./wikimedia";

describe("wikimediaThumbUrl", () => {
  it.each([1280, 1920])("reduces a %i px thumbnail to 960 px", (width) => {
    const url = `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/${width}px-Example.jpg`;

    expect(wikimediaThumbUrl(url)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/960px-Example.jpg",
    );
  });

  it("leaves thumbnails at or below the requested width unchanged", () => {
    const url =
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/500px-Example.jpg?version=2";

    expect(wikimediaThumbUrl(url)).toBe(url);
  });

  it("creates a thumbnail for an original supported image and preserves query strings", () => {
    const url =
      "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example%20Photo.jpg?width=1280";

    expect(wikimediaThumbUrl(url)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example%20Photo.jpg/960px-Example%20Photo.jpg?width=1280",
    );
  });

  it.each(["Example.jpeg", "Example.png", "Example.webp"])(
    "creates a thumbnail for supported original format %s",
    (filename) => {
      expect(
        wikimediaThumbUrl(
          `https://upload.wikimedia.org/wikipedia/commons/a/ab/${filename}`,
        ),
      ).toBe(
        `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${filename}/960px-${filename}`,
      );
    },
  );

  it("supports curated images on thumb.wikimedia.org", () => {
    const url =
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/1920px-Example.jpg";

    expect(wikimediaThumbUrl(url)).toBe(
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/960px-Example.jpg",
    );
  });

  it.each([
    "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.svg",
    "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.tiff",
    "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.gif",
  ])("leaves unsupported original formats unchanged: %s", (url) => {
    expect(wikimediaThumbUrl(url)).toBe(url);
  });

  it("leaves non-Wikimedia and malformed URLs unchanged", () => {
    const url = "https://images.example.com/photo.jpg";

    expect(wikimediaThumbUrl(url)).toBe(url);
    expect(wikimediaThumbUrl("not a url")).toBe("not a url");
  });

  it("preserves null and empty inputs", () => {
    expect(wikimediaThumbUrl(null)).toBeNull();
    expect(wikimediaThumbUrl(undefined)).toBeUndefined();
    expect(wikimediaThumbUrl("")).toBe("");
  });
});
